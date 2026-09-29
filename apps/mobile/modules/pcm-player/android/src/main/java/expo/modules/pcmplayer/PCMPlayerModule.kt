package expo.modules.pcmplayer

import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.util.Base64
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit

class PCMPlayerModule : Module() {
    private var audioTrack: AudioTrack? = null
    private var playbackThread: Thread? = null
    private val buffer = LinkedBlockingQueue<ByteArray>()
    @Volatile private var isRunning = false

    override fun definition() = ModuleDefinition {
        Name("PCMPlayer")

        Function("startPlayer") { sampleRate: Int ->
            stopPlayback()

            val minBuf = AudioTrack.getMinBufferSize(
                sampleRate,
                AudioFormat.CHANNEL_OUT_MONO,
                AudioFormat.ENCODING_PCM_16BIT
            )

            val track = AudioTrack.Builder()
                .setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build()
                )
                .setAudioFormat(
                    AudioFormat.Builder()
                        .setSampleRate(sampleRate)
                        .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                        .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                        .build()
                )
                .setBufferSizeInBytes(minBuf * 4)
                .setTransferMode(AudioTrack.MODE_STREAM)
                .build()

            track.play()
            audioTrack = track
            isRunning = true

            // Dedicated playback thread — writes PCM data to AudioTrack continuously
            playbackThread = Thread {
                while (isRunning) {
                    try {
                        val chunk = buffer.poll(100, TimeUnit.MILLISECONDS)
                        if (chunk != null) {
                            track.write(chunk, 0, chunk.size)
                        }
                    } catch (e: InterruptedException) {
                        break
                    }
                }
            }.apply {
                name = "PCMPlayer-Playback"
                priority = Thread.MAX_PRIORITY
                start()
            }
        }

        Function("addPCMData") { base64: String ->
            val data = Base64.decode(base64, Base64.DEFAULT)
            buffer.offer(data)
        }

        Function("stopPlayer") {
            stopPlayback()
        }
    }

    private fun stopPlayback() {
        isRunning = false
        playbackThread?.interrupt()
        playbackThread?.join(500)
        playbackThread = null
        audioTrack?.stop()
        audioTrack?.release()
        audioTrack = null
        buffer.clear()
    }
}
