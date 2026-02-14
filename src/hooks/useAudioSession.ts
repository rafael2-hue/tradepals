import { useEffect, useRef, useState, useCallback } from 'react';
import { Platform } from 'react-native';
import { Audio } from 'expo-av';
import { File, Paths } from 'expo-file-system';
import { GenAILiveClient } from '../lib/gemini-live-client';

const SAMPLE_RATE = 16000;
const PLAYBACK_SAMPLE_RATE = 24000;

// Buffer ~3 seconds of audio before playing (24kHz × 2 bytes × 3s)
const BUFFER_THRESHOLD = 144000;
// Flush remaining buffered audio after this many ms of no new data
const FLUSH_DELAY_MS = 400;

// Try to import react-native-live-audio-stream (unavailable in Expo Go)
let LiveAudioStream: any = null;
try {
  LiveAudioStream = require('react-native-live-audio-stream').default;
} catch {
  console.log('[Audio] react-native-live-audio-stream not available (Expo Go mode - mic disabled)');
}

export function useAudioSession(
  client: GenAILiveClient,
  connected: boolean,
) {
  const [muted, setMuted] = useState(false);
  const [aiSpeaking, setAiSpeaking] = useState(false);
  const [micAvailable] = useState(LiveAudioStream !== null);
  const recordingStarted = useRef(false);
  const aiSpeakingRef = useRef(false);

  // Audio playback state
  const pcmBuffer = useRef<Uint8Array[]>([]);
  const pcmBufferSize = useRef(0);
  const flushTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const playQueue = useRef<Uint8Array[]>([]);
  const isPlaying = useRef(false);
  const soundRef = useRef<Audio.Sound | null>(null);
  const fileCounter = useRef(0);

  const toggleMute = useCallback(() => {
    setMuted((prev) => !prev);
  }, []);

  // Configure audio session for playback
  useEffect(() => {
    Audio.setAudioModeAsync({
      allowsRecordingIOS: true,
      playsInSilentModeIOS: true,
      staysActiveInBackground: false,
      shouldDuckAndroid: true,
    });
  }, []);

  // Start/stop microphone recording (skipped if native module unavailable)
  useEffect(() => {
    if (!LiveAudioStream) return;

    if (!connected) {
      if (recordingStarted.current) {
        LiveAudioStream.stop();
        recordingStarted.current = false;
      }
      return;
    }

    if (muted) {
      if (recordingStarted.current) {
        LiveAudioStream.stop();
        recordingStarted.current = false;
      }
      return;
    }

    LiveAudioStream.init({
      sampleRate: SAMPLE_RATE,
      channels: 1,
      bitsPerSample: 16,
      audioSource: Platform.OS === 'android' ? 6 : undefined,
      bufferSize: 4096,
      wavFile: '',
    } as any);

    LiveAudioStream.start();
    recordingStarted.current = true;

    LiveAudioStream.on('data', (base64Data: string) => {
      // Suppress mic input while AI is speaking to prevent echo/interruption
      if (!muted && connected && !aiSpeakingRef.current) {
        client.sendRealtimeInput([
          { mimeType: 'audio/pcm;rate=16000', data: base64Data },
        ]);
      }
    });

    return () => {
      if (recordingStarted.current) {
        LiveAudioStream.stop();
        recordingStarted.current = false;
      }
    };
  }, [connected, muted, client]);

  // Flush buffered PCM data into a single WAV and enqueue for playback
  const flushBuffer = useCallback(() => {
    if (flushTimer.current) {
      clearTimeout(flushTimer.current);
      flushTimer.current = null;
    }

    if (pcmBuffer.current.length === 0) return;

    // Merge all buffered chunks into one Uint8Array
    const merged = new Uint8Array(pcmBufferSize.current);
    let offset = 0;
    for (const chunk of pcmBuffer.current) {
      merged.set(chunk, offset);
      offset += chunk.length;
    }
    pcmBuffer.current = [];
    pcmBufferSize.current = 0;

    // Add to play queue
    playQueue.current.push(merged);
    processPlayQueue();
  }, []);

  // Process the play queue sequentially
  const processPlayQueue = useCallback(async () => {
    if (isPlaying.current) return;
    isPlaying.current = true;

    while (playQueue.current.length > 0) {
      const pcmData = playQueue.current.shift();
      if (pcmData) {
        await playWav(pcmData);
      }
    }

    isPlaying.current = false;
  }, []);

  // Play a single merged PCM buffer as WAV
  const playWav = useCallback(async (pcmData: Uint8Array) => {
    try {
      const wavBuffer = createWavBuffer(pcmData, PLAYBACK_SAMPLE_RATE);
      const wavBytes = new Uint8Array(wavBuffer);

      fileCounter.current += 1;
      const fileName = `gemini_audio_${fileCounter.current}.wav`;
      const file = new File(Paths.cache, fileName);
      file.write(wavBytes);

      // Unload previous sound
      if (soundRef.current) {
        try { await soundRef.current.unloadAsync(); } catch {}
      }

      const { sound } = await Audio.Sound.createAsync(
        { uri: file.uri },
        { shouldPlay: true },
      );
      soundRef.current = sound;

      // Wait for playback to finish before playing next segment
      await new Promise<void>((resolve) => {
        sound.setOnPlaybackStatusUpdate((status) => {
          if (status.isLoaded && status.didJustFinish) {
            sound.unloadAsync();
            try { file.delete(); } catch {}
            resolve();
          }
        });
      });
    } catch (e) {
      console.error('[Audio] Playback error:', e);
    }
  }, []);

  // Listen for audio events from the Gemini client
  useEffect(() => {
    const onAudio = (data: ArrayBuffer) => {
      aiSpeakingRef.current = true;
      setAiSpeaking(true);

      const chunk = new Uint8Array(data);
      pcmBuffer.current.push(chunk);
      pcmBufferSize.current += chunk.length;

      // If buffer is large enough, flush immediately
      if (pcmBufferSize.current >= BUFFER_THRESHOLD) {
        flushBuffer();
      } else {
        // Otherwise reset the flush timer
        if (flushTimer.current) clearTimeout(flushTimer.current);
        flushTimer.current = setTimeout(flushBuffer, FLUSH_DELAY_MS);
      }
    };

    const onTurnComplete = () => {
      // Flush any remaining buffered audio
      flushBuffer();
      aiSpeakingRef.current = false;
      setAiSpeaking(false);
    };

    const onInterrupted = () => {
      aiSpeakingRef.current = false;
      setAiSpeaking(false);
      // Clear everything
      pcmBuffer.current = [];
      pcmBufferSize.current = 0;
      playQueue.current = [];
      if (flushTimer.current) {
        clearTimeout(flushTimer.current);
        flushTimer.current = null;
      }
    };

    client.on('audio', onAudio);
    client.on('turncomplete', onTurnComplete);
    client.on('interrupted', onInterrupted);

    return () => {
      client.off('audio', onAudio);
      client.off('turncomplete', onTurnComplete);
      client.off('interrupted', onInterrupted);
    };
  }, [client, flushBuffer]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (soundRef.current) {
        soundRef.current.unloadAsync();
      }
      if (flushTimer.current) {
        clearTimeout(flushTimer.current);
      }
    };
  }, []);

  return { muted, toggleMute, aiSpeaking, micAvailable };
}

/** Create a minimal WAV file buffer from raw PCM data */
function createWavBuffer(pcmData: Uint8Array, sampleRate: number): ArrayBuffer {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmData.length;
  const headerSize = 44;
  const buffer = new ArrayBuffer(headerSize + dataSize);
  const view = new DataView(buffer);

  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(view, 8, 'WAVE');

  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);

  writeString(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  const dataView = new Uint8Array(buffer, headerSize);
  dataView.set(pcmData);

  return buffer;
}

function writeString(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}
