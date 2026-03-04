import { useEffect, useRef, useState, useCallback } from 'react';
import { Platform } from 'react-native';
import { Audio } from 'expo-av';
import { GenAILiveClient } from '../lib/gemini-live-client';
import PCMPlayer from '../../modules/pcm-player';

const SAMPLE_RATE = 16000;
const PLAYBACK_SAMPLE_RATE = 24000;

// Cooldown after AI finishes speaking before mic resumes (prevents echo)
const MIC_COOLDOWN_MS = 600;

// Try to import react-native-live-audio-stream (unavailable in Expo Go)
let LiveAudioStream: any = null;
try {
  LiveAudioStream = require('react-native-live-audio-stream').default;
} catch {
  console.log('[Audio] react-native-live-audio-stream not available (Expo Go mode - mic disabled)');
}

export function useAudioSession(
  client: GenAILiveClient | null,
  connected: boolean,
) {
  const [muted, setMuted] = useState(false);
  const [aiSpeaking, setAiSpeaking] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [holdListening, setHoldListening] = useState(false);
  const recordingStarted = useRef(false);
  const aiSpeakingRef = useRef(false);
  const audioPlayingRef = useRef(false);
  const micCooldownRef = useRef(false);
  const holdListeningRef = useRef(false);
  const expoRecordingRef = useRef<Audio.Recording | null>(null);
  const playerStarted = useRef(false);

  // Track whether we received any audio this turn (for audioPlaying state)
  const turnHasAudio = useRef(false);
  const playingTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const toggleMute = useCallback(() => {
    setMuted((prev) => !prev);
  }, []);

  // Hold-to-listen: AI stays silent while button is held
  const startHoldListening = useCallback(() => {
    holdListeningRef.current = true;
    setHoldListening(true);
    client?.send([
      { text: '[HOLD_START: Stay silent, just listen.]' },
    ], true);
  }, [client]);

  const endHoldListening = useCallback(() => {
    holdListeningRef.current = false;
    setHoldListening(false);
    client?.send([
      { text: '[HOLD_END: Respond now.]' },
    ], true);
  }, [client]);

  // Check if mic should be blocked (AI speaking, audio playing, or cooldown active)
  const isMicBlocked = useCallback(() => {
    return aiSpeakingRef.current || audioPlayingRef.current || micCooldownRef.current;
  }, []);

  // Configure audio session for playback + recording
  useEffect(() => {
    Audio.setAudioModeAsync({
      allowsRecordingIOS: true,
      playsInSilentModeIOS: true,
      staysActiveInBackground: false,
      shouldDuckAndroid: true,
    });
  }, []);

  // Start mic and PCM player when connected.
  // IMPORTANT: The mic (RNLiveAudioStream) must init BEFORE the PCM player,
  // because its init() reconfigures AVAudioSession which kills AVAudioEngine.
  // Sequence: mic init → mic start → short delay → PCM player start.
  useEffect(() => {
    if (!connected) {
      // Cleanup mic
      if (LiveAudioStream && recordingStarted.current) {
        LiveAudioStream.stop();
        recordingStarted.current = false;
      }
      if (expoRecordingRef.current) {
        expoRecordingRef.current.stopAndUnloadAsync().catch(() => {});
        expoRecordingRef.current = null;
      }
      // Cleanup PCM player
      if (playerStarted.current && PCMPlayer) {
        try { PCMPlayer.stopPlayer(); } catch {}
        playerStarted.current = false;
      }
      return;
    }

    // Muted: stop mic but keep player
    if (muted) {
      if (LiveAudioStream && recordingStarted.current) {
        LiveAudioStream.stop();
        recordingStarted.current = false;
      }
      return;
    }

    let playerTimer: ReturnType<typeof setTimeout> | null = null;

    if (LiveAudioStream) {
      // Step 1: Init and start mic first (this reconfigures AVAudioSession)
      LiveAudioStream.init({
        sampleRate: SAMPLE_RATE,
        channels: 1,
        bitsPerSample: 16,
        audioSource: Platform.OS === 'android' ? 7 : undefined,
        bufferSize: 4096,
        wavFile: '',
      } as any);

      LiveAudioStream.start();
      recordingStarted.current = true;

      LiveAudioStream.on('data', (base64Data: string) => {
        if (!muted && connected && !isMicBlocked()) {
          client?.sendRealtimeInput([
            { mimeType: 'audio/pcm;rate=16000', data: base64Data },
          ]);
        }
      });

      // Step 2: Start PCM player AFTER mic has settled (500ms delay)
      // This ensures the audio session is stable before the engine starts.
      playerTimer = setTimeout(() => {
        if (!playerStarted.current && PCMPlayer) {
          try {
            PCMPlayer.startPlayer(PLAYBACK_SAMPLE_RATE);
            playerStarted.current = true;
            console.log('[Audio] Native PCM player started at', PLAYBACK_SAMPLE_RATE, 'Hz (after mic init)');
          } catch (e: any) {
            console.error('[Audio] Failed to start native PCM player:', e?.message);
          }
        }
      }, 500);

      return () => {
        if (playerTimer) clearTimeout(playerTimer);
        if (recordingStarted.current) {
          LiveAudioStream.stop();
          recordingStarted.current = false;
        }
      };
    } else {
      // Expo Go fallback: use expo-av Recording with short chunks
      let cancelled = false;

      const startExpoRecording = async () => {
        try {
          const { granted } = await Audio.requestPermissionsAsync();
          if (!granted || cancelled) return;

          await Audio.setAudioModeAsync({
            allowsRecordingIOS: true,
            playsInSilentModeIOS: true,
            staysActiveInBackground: false,
            shouldDuckAndroid: true,
          });

          const recordChunk = async () => {
            if (cancelled || muted || isMicBlocked()) return;
            try {
              const recording = new Audio.Recording();
              await recording.prepareToRecordAsync({
                ...Audio.RecordingOptionsPresets.LOW_QUALITY,
                android: {
                  extension: '.wav',
                  outputFormat: 3,
                  audioEncoder: 1,
                  sampleRate: 16000,
                  numberOfChannels: 1,
                  bitRate: 128000,
                },
                ios: {
                  extension: '.caf',
                  outputFormat: 'lpcm',
                  audioQuality: 0x20,
                  sampleRate: 16000,
                  numberOfChannels: 1,
                  bitRate: 128000,
                  linearPCMBitDepth: 16,
                  linearPCMIsBigEndian: false,
                  linearPCMIsFloat: false,
                } as any,
                web: { mimeType: 'audio/wav', bitsPerSecond: 128000 },
              });
              expoRecordingRef.current = recording;
              await recording.startAsync();

              await new Promise(res => setTimeout(res, 1500));

              if (cancelled) return;

              await recording.stopAndUnloadAsync();
              const uri = recording.getURI();
              expoRecordingRef.current = null;

              if (uri && !cancelled && !isMicBlocked()) {
                const response = await fetch(uri);
                const blob = await response.blob();
                const reader = new FileReader();
                reader.onloadend = () => {
                  const result = reader.result as string;
                  const base64 = result.split(',')[1] || result;
                  if (base64 && !cancelled && !isMicBlocked()) {
                    client?.sendRealtimeInput([
                      { mimeType: 'audio/wav', data: base64 },
                    ]);
                  }
                };
                reader.readAsDataURL(blob);
              }
            } catch (e: any) {
              console.log('[Audio] Expo recording chunk error:', e?.message || e);
              // Backoff on error to prevent log spam
              await new Promise(res => setTimeout(res, 2000));
            }
          };

          const loop = async () => {
            while (!cancelled) {
              if (isMicBlocked()) {
                await new Promise(res => setTimeout(res, 300));
                continue;
              }
              await recordChunk();
            }
          };
          loop();
        } catch (e: any) {
          console.error('[Audio] Expo recording start error:', e?.message || e);
        }
      };

      startExpoRecording();

      return () => {
        cancelled = true;
        if (expoRecordingRef.current) {
          expoRecordingRef.current.stopAndUnloadAsync().catch(() => {});
          expoRecordingRef.current = null;
        }
      };
    }
  }, [connected, muted, client]);

  // Listen for audio events from the Gemini client
  useEffect(() => {
    const onAudio = (base64: string) => {
      // In hold mode, discard AI audio
      if (holdListeningRef.current) return;

      aiSpeakingRef.current = true;
      setAiSpeaking(true);
      turnHasAudio.current = true;

      if (!audioPlayingRef.current) {
        audioPlayingRef.current = true;
        setAudioPlaying(true);
      }

      // Feed PCM data directly to the native audio engine.
      if (PCMPlayer) {
        // Start the player on-demand if it hasn't been started yet
        // (e.g. audio arrived during the mic-init delay)
        if (!playerStarted.current) {
          try {
            PCMPlayer.startPlayer(PLAYBACK_SAMPLE_RATE);
            playerStarted.current = true;
            console.log('[Audio] PCM player started on-demand (audio arrived early)');
          } catch {}
        }
        PCMPlayer.addPCMData(base64);
      }

      // Reset the "playing" timeout — audio is still arriving
      if (playingTimeout.current) clearTimeout(playingTimeout.current);
    };

    const onTurnComplete = () => {
      aiSpeakingRef.current = false;

      if (turnHasAudio.current) {
        turnHasAudio.current = false;

        // Poll the native ring buffer to know when playback has truly finished.
        // The old 1.5s fixed timer was too short — with a large buffer, playback
        // can continue for 10-30s after turncomplete. Mic must stay blocked
        // the entire time to prevent the AI from hearing its own speaker output.
        if (playingTimeout.current) clearTimeout(playingTimeout.current);

        const pollPlaybackDone = () => {
          if (!PCMPlayer || !playerStarted.current) {
            finishPlayback();
            return;
          }
          const queued = PCMPlayer.getQueuedSampleCount();
          // Buffer has drained (< 100ms of audio remaining at 24kHz)
          if (queued < 2400) {
            finishPlayback();
          } else {
            // Still playing — check again in 250ms
            playingTimeout.current = setTimeout(pollPlaybackDone, 250);
          }
        };

        const finishPlayback = () => {
          audioPlayingRef.current = false;
          setAudioPlaying(false);
          setAiSpeaking(false);

          // Extra cooldown after playback to let any room echo dissipate
          micCooldownRef.current = true;
          setTimeout(() => {
            micCooldownRef.current = false;
          }, MIC_COOLDOWN_MS);
        };

        // Start polling after a brief initial delay (let last chunks reach the buffer)
        playingTimeout.current = setTimeout(pollPlaybackDone, 300);
      } else {
        setAiSpeaking(false);
      }
    };

    const onInterrupted = () => {
      aiSpeakingRef.current = false;
      setAiSpeaking(false);
      audioPlayingRef.current = false;
      setAudioPlaying(false);
      turnHasAudio.current = false;
      if (playingTimeout.current) {
        clearTimeout(playingTimeout.current);
        playingTimeout.current = null;
      }
      // Stop and restart the player to clear its buffer queue
      if (PCMPlayer && playerStarted.current) {
        try {
          PCMPlayer.stopPlayer();
          PCMPlayer.startPlayer(PLAYBACK_SAMPLE_RATE);
        } catch {}
      }
    };

    if (!client) return;

    client.on('audio', onAudio);
    client.on('turncomplete', onTurnComplete);
    client.on('interrupted', onInterrupted);

    return () => {
      client.off('audio', onAudio);
      client.off('turncomplete', onTurnComplete);
      client.off('interrupted', onInterrupted);
    };
  }, [client]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (PCMPlayer && playerStarted.current) {
        try { PCMPlayer.stopPlayer(); } catch {}
        playerStarted.current = false;
      }
      if (playingTimeout.current) {
        clearTimeout(playingTimeout.current);
      }
    };
  }, []);

  return { muted, toggleMute, aiSpeaking, audioPlaying, holdListening, startHoldListening, endHoldListening, micAvailable: true };
}
