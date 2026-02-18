import AVFoundation
import ExpoModulesCore

/// Thread-safe ring buffer for PCM audio samples (Int16).
/// Written from the JS thread, read from CoreAudio's real-time render thread.
private class RingBuffer {
    private var buffer: [Int16]
    private let capacity: Int
    private var readIndex: Int = 0
    private var writeIndex: Int = 0
    private var count: Int = 0
    private let lock = NSLock()

    init(capacity: Int) {
        self.capacity = capacity
        self.buffer = [Int16](repeating: 0, count: capacity)
    }

    func write(_ samples: UnsafeBufferPointer<Int16>) -> Int {
        lock.lock()
        defer { lock.unlock() }
        let toWrite = min(samples.count, capacity - count)
        for i in 0..<toWrite {
            buffer[writeIndex] = samples[i]
            writeIndex = (writeIndex + 1) % capacity
        }
        count += toWrite
        return toWrite
    }

    func read(into dest: UnsafeMutablePointer<Float>, frameCount: Int) -> Int {
        lock.lock()
        defer { lock.unlock() }
        let toRead = min(frameCount, count)
        for i in 0..<toRead {
            dest[i] = Float(buffer[readIndex]) / 32768.0
            readIndex = (readIndex + 1) % capacity
        }
        count -= toRead
        return toRead
    }

    func clear() {
        lock.lock()
        defer { lock.unlock() }
        readIndex = 0
        writeIndex = 0
        count = 0
    }

    var availableSamples: Int {
        lock.lock()
        defer { lock.unlock() }
        return count
    }
}

public class PCMPlayerModule: Module {
    private var engine: AVAudioEngine?
    private var sourceNode: AVAudioSourceNode?
    private var audioFormat: AVAudioFormat?
    private var bufferCount: Int = 0
    private var sampleRate: Double = 24000
    // 60 seconds of audio at 24kHz — Gemini sends audio in bursts faster
    // than real-time, so we need a large buffer to avoid dropping data.
    private var ringBuffer = RingBuffer(capacity: 24000 * 60)
    private var interruptionObserver: NSObjectProtocol?
    private var routeChangeObserver: NSObjectProtocol?

    public func definition() -> ModuleDefinition {
        Name("PCMPlayer")

        Function("startPlayer") { (sampleRate: Double) in
            self.cleanup()
            self.ringBuffer.clear()
            self.sampleRate = sampleRate

            // Configure audio session for speaker output
            self.configureAudioSession()

            // Listen for audio session interruptions and route changes
            self.observeAudioSession()

            self.buildAndStartEngine(sampleRate: sampleRate)

            print("[PCMPlayer] Started with AVAudioSourceNode: \(sampleRate)Hz, engine running: \(self.engine?.isRunning ?? false)")
            self.logAudioRoute()
        }

        Function("addPCMData") { (base64: String) in
            guard let data = Data(base64Encoded: base64, options: .ignoreUnknownCharacters) else {
                return
            }
            guard self.engine != nil else {
                return
            }

            // If the engine has stopped (e.g. audio session was reconfigured by mic),
            // reconfigure and restart it immediately.
            if let engine = self.engine, !engine.isRunning {
                self.configureAudioSession()
                do {
                    try engine.start()
                    print("[PCMPlayer] Engine restarted (was stopped), chunk #\(self.bufferCount + 1)")
                } catch {
                    print("[PCMPlayer] ERROR restarting engine: \(error)")
                    // Engine may be in a bad state — rebuild it entirely
                    self.buildAndStartEngine(sampleRate: self.sampleRate)
                    print("[PCMPlayer] Engine rebuilt from scratch")
                }
            }

            let sampleCount = data.count / 2  // 16-bit = 2 bytes per sample
            guard sampleCount > 0 else { return }

            // Write Int16 samples into the ring buffer
            let written = data.withUnsafeBytes { rawPtr -> Int in
                let int16Ptr = rawPtr.bindMemory(to: Int16.self)
                return self.ringBuffer.write(int16Ptr)
            }

            self.bufferCount += 1
            if self.bufferCount <= 3 || self.bufferCount % 100 == 0 {
                let engineOk = self.engine?.isRunning ?? false
                print("[PCMPlayer] Chunk #\(self.bufferCount): \(data.count)B, \(sampleCount) samples, wrote \(written), engine: \(engineOk), queued: \(self.ringBuffer.availableSamples)")
                if self.bufferCount <= 3 {
                    self.logAudioRoute()
                }
            }
        }

        Function("getQueuedSampleCount") { () -> Int in
            return self.ringBuffer.availableSamples
        }

        Function("stopPlayer") {
            print("[PCMPlayer] Stopping (received \(self.bufferCount) chunks)")
            self.cleanup()
        }
    }

    /// Build (or rebuild) the AVAudioEngine + AVAudioSourceNode from scratch.
    private func buildAndStartEngine(sampleRate: Double) {
        // Tear down any existing engine first
        if let oldEngine = self.engine {
            oldEngine.stop()
            if let src = self.sourceNode {
                oldEngine.detach(src)
            }
        }
        self.engine = nil
        self.sourceNode = nil
        self.audioFormat = nil

        guard let format = AVAudioFormat(
            standardFormatWithSampleRate: sampleRate,
            channels: 1
        ) else {
            print("[PCMPlayer] ERROR: Failed to create audio format for \(sampleRate)Hz")
            return
        }

        let engine = AVAudioEngine()
        let ringBuf = self.ringBuffer
        let sourceNode = AVAudioSourceNode(format: format) {
            (_, _, frameCount, bufferList) -> OSStatus in
            let abl = UnsafeMutableAudioBufferListPointer(bufferList)
            guard let dst = abl[0].mData?.assumingMemoryBound(to: Float.self) else {
                return noErr
            }
            let frames = Int(frameCount)
            let read = ringBuf.read(into: dst, frameCount: frames)
            // Fill remaining frames with silence
            if read < frames {
                for i in read..<frames {
                    dst[i] = 0
                }
            }
            abl[0].mDataByteSize = UInt32(frames * MemoryLayout<Float>.size)
            return noErr
        }

        engine.attach(sourceNode)
        engine.connect(sourceNode, to: engine.mainMixerNode, format: format)
        engine.mainMixerNode.outputVolume = 1.0

        do {
            try engine.start()
        } catch {
            print("[PCMPlayer] ERROR starting engine: \(error)")
        }

        self.engine = engine
        self.sourceNode = sourceNode
        self.audioFormat = format
    }

    /// Observe AVAudioSession interruptions and route changes so we can
    /// restart the engine when the mic (or anything else) steals the session.
    private func observeAudioSession() {
        removeObservers()

        interruptionObserver = NotificationCenter.default.addObserver(
            forName: AVAudioSession.interruptionNotification,
            object: nil,
            queue: .main
        ) { [weak self] notification in
            guard let self = self else { return }
            guard let info = notification.userInfo,
                  let typeValue = info[AVAudioSessionInterruptionTypeKey] as? UInt,
                  let type = AVAudioSession.InterruptionType(rawValue: typeValue) else { return }

            if type == .ended {
                print("[PCMPlayer] Audio session interruption ended — restarting engine")
                self.configureAudioSession()
                if let engine = self.engine, !engine.isRunning {
                    try? engine.start()
                }
            }
        }

        routeChangeObserver = NotificationCenter.default.addObserver(
            forName: AVAudioSession.routeChangeNotification,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            guard let self = self else { return }
            // Route changed (e.g. mic started) — make sure engine is still running
            if let engine = self.engine, !engine.isRunning {
                print("[PCMPlayer] Route changed and engine stopped — restarting")
                self.configureAudioSession()
                try? engine.start()
            }
        }
    }

    private func removeObservers() {
        if let obs = interruptionObserver {
            NotificationCenter.default.removeObserver(obs)
            interruptionObserver = nil
        }
        if let obs = routeChangeObserver {
            NotificationCenter.default.removeObserver(obs)
            routeChangeObserver = nil
        }
    }

    private func configureAudioSession() {
        let session = AVAudioSession.sharedInstance()
        do {
            try session.setCategory(
                .playAndRecord,
                options: [.defaultToSpeaker, .allowBluetooth, .allowBluetoothA2DP]
            )
            try session.setActive(true)
            // Force speaker unless headphones/bluetooth are connected
            let outputs = session.currentRoute.outputs
            let hasExternalOutput = outputs.contains { port in
                port.portType == .headphones ||
                port.portType == .bluetoothA2DP ||
                port.portType == .bluetoothHFP ||
                port.portType == .bluetoothLE
            }
            if !hasExternalOutput {
                try session.overrideOutputAudioPort(.speaker)
            }
        } catch {
            print("[PCMPlayer] ERROR configuring audio session: \(error)")
        }
    }

    private func logAudioRoute() {
        let session = AVAudioSession.sharedInstance()
        let outputs = session.currentRoute.outputs.map { "\($0.portName) (\($0.portType.rawValue))" }
        print("[PCMPlayer] Route — outputs: \(outputs), category: \(session.category.rawValue)")
    }

    private func cleanup() {
        removeObservers()
        engine?.stop()
        if let source = sourceNode {
            engine?.detach(source)
        }
        sourceNode = nil
        engine = nil
        audioFormat = nil
        bufferCount = 0
        ringBuffer.clear()
    }
}
