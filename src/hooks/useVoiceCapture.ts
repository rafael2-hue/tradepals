import { useState, useRef, useCallback, useEffect } from 'react';
import { Platform } from 'react-native';
import {
  SECTION_ORDER,
  SECTION_FIELDS,
  SECTION_LABELS,
  DYNAMIC_SECTIONS,
  BOOLEAN_FIELDS,
  NUMERIC_FIELDS,
  FieldDef,
  EICRSection,
} from '../constants/eicr-fields';
import { EICRCertificate } from '../types/eicr';
import { DeepgramStreamingClient } from '../lib/deepgram-client';
import { routeTranscript, FieldInfo } from '../lib/voice-cleaner';
import { getDeepgramApiKey } from '../lib/api-keys';

// Try to import react-native-live-audio-stream (unavailable in Expo Go)
let LiveAudioStream: any = null;
try {
  LiveAudioStream = require('react-native-live-audio-stream').default;
} catch {
  console.log('[useVoiceCapture] react-native-live-audio-stream not available');
}

/** Deepgram Nova-3 keyterm prompting for UK electrical terms. */
const EICR_KEYWORDS = [
  'MCB', 'RCBO', 'RCD', 'RCCB', 'HRC',
  'TN-C-S', 'TN-S', 'TT', 'TN-C', 'PME',
  'BS7671', 'BS 7671',
  'C1', 'C2', 'C3', 'FI', 'LIM',
  'ohms', 'milliohms', 'megaohms',
  'consumer unit', 'distribution board',
  'ring final', 'radial', 'spur',
  'PVC', 'XLPE', 'SWA', 'MICC', 'LSF',
  'satisfactory', 'unsatisfactory',
];

type FlatField = {
  sectionKey: EICRSection;
  sectionIndex: number;
  field: FieldDef;
};

/** Build a flat list of all fields from non-dynamic sections in order. */
function buildFieldList(): FlatField[] {
  const list: FlatField[] = [];
  SECTION_ORDER.forEach((sectionKey, sectionIndex) => {
    if (DYNAMIC_SECTIONS.has(sectionKey)) return;
    const fields = SECTION_FIELDS[sectionKey];
    if (!fields) return;
    fields.forEach((field) => {
      list.push({ sectionKey, sectionIndex, field });
    });
  });
  return list;
}

/** Build the FieldInfo catalogue for the routing prompt (computed once). */
function buildFieldInfoList(fieldList: FlatField[]): FieldInfo[] {
  return fieldList.map((f) => ({
    field: f.field.field,
    label: f.field.label,
    section: SECTION_LABELS[f.sectionKey] ?? f.sectionKey,
    fieldType: BOOLEAN_FIELDS.has(f.field.field)
      ? 'boolean'
      : NUMERIC_FIELDS.has(f.field.field)
        ? 'numeric'
        : 'text',
  }));
}

/** Amplitude smoothing factor: 0.5 new + 0.5 previous (fast response). */
const AMPLITUDE_SMOOTHING = 0.5;
/** Max RMS value for normalisation (~2000 for normal conversational speech). */
const AMPLITUDE_MAX = 2000;

type UseVoiceCaptureOptions = {
  certificate?: Partial<EICRCertificate>;  // EICR mode
  onProcess?: (transcript: string) => Promise<any>;  // Custom processing (customer quote mode)
};

export function useVoiceCapture(options: UseVoiceCaptureOptions) {
  const { certificate, onProcess } = options;

  // Only build EICR field lists when in certificate mode
  const fieldList = useRef(certificate ? buildFieldList() : []).current;
  const allFieldInfo = useRef(certificate ? buildFieldInfoList(fieldList) : []).current;

  const [isRecording, setIsRecording] = useState(false);
  const [amplitude, setAmplitude] = useState(0);
  const [transcript, setTranscript] = useState('');
  const [partialTranscript, setPartialTranscript] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [results, setResults] = useState<Record<string, string> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const [micReady, setMicReady] = useState(false);

  const deepgramRef = useRef<DeepgramStreamingClient | null>(null);
  const audioSubRef = useRef<any>(null);
  const micInitialised = useRef(false);
  const durationTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const transcriptRef = useRef('');
  const smoothedAmplitudeRef = useRef(0);

  // Keep transcript ref in sync
  useEffect(() => {
    transcriptRef.current = transcript;
  }, [transcript]);

  // Check native module availability on mount
  useEffect(() => {
    if (!LiveAudioStream) {
      setMicReady(false);
      setError('Native audio module not available. Rebuild the app.');
      return;
    }
    setMicReady(true);
    console.log('[useVoiceCapture] Ready');
  }, []);

  // ── Deepgram transcript handler ─────────────────────────────────────

  const handleTranscriptRef = useRef<(text: string, isFinal: boolean) => void>(
    (text, isFinal) => {
      if (!isFinal) {
        setPartialTranscript(text);
        return;
      }
      if (!text) return;
      // Append final transcript to accumulated buffer
      setTranscript((prev) => {
        const next = prev ? `${prev} ${text}` : text;
        return next;
      });
      setPartialTranscript('');
    },
  );

  // Update the ref callback (stable identity for Deepgram)
  useEffect(() => {
    handleTranscriptRef.current = (text: string, isFinal: boolean) => {
      if (!isFinal) {
        setPartialTranscript(text);
        return;
      }
      if (!text) return;
      setTranscript((prev) => {
        const next = prev ? `${prev} ${text}` : text;
        return next;
      });
      setPartialTranscript('');
    };
  }, []);

  // ── Deepgram persistent connection ──────────────────────────────────

  const connectDeepgram = useCallback(async () => {
    if (deepgramRef.current?.isOpen) return;

    if (deepgramRef.current) {
      deepgramRef.current.close();
      deepgramRef.current = null;
    }

    const deepgramKey = await getDeepgramApiKey();
    if (!deepgramKey) {
      setError('Speech service not configured.');
      return;
    }

    const client = new DeepgramStreamingClient(deepgramKey, {
      onTranscript: (text, isFinal) => handleTranscriptRef.current(text, isFinal),
      onError: (err) => {
        console.warn('[useVoiceCapture] Deepgram error:', err);
        setError('Speech recognition error. Try again.');
      },
      onOpen: () => console.log('[useVoiceCapture] Deepgram connected'),
      onClose: () => {
        console.log('[useVoiceCapture] Deepgram disconnected');
        deepgramRef.current = null;
      },
    });

    deepgramRef.current = client;

    try {
      await client.open(EICR_KEYWORDS);
    } catch (err: any) {
      const detail = err?.message || String(err);
      console.warn('[useVoiceCapture] Failed to connect:', detail);
      setError(`Speech service connection failed: ${detail}`);
      deepgramRef.current = null;
    }
  }, []);

  // Open Deepgram connection once mic is ready
  useEffect(() => {
    if (micReady && LiveAudioStream) {
      connectDeepgram();
    }
  }, [micReady, connectDeepgram]);

  // ── Amplitude extraction from PCM ───────────────────────────────────

  const extractAmplitude = useCallback((base64Data: string) => {
    try {
      const binary = atob(base64Data);
      const len = binary.length;
      // PCM 16-bit: each sample is 2 bytes, little-endian
      const sampleCount = Math.floor(len / 2);
      if (sampleCount === 0) return;

      let sumSquares = 0;
      for (let i = 0; i < len - 1; i += 2) {
        const lo = binary.charCodeAt(i);
        const hi = binary.charCodeAt(i + 1);
        let sample = lo | (hi << 8);
        // Sign-extend 16-bit
        if (sample >= 0x8000) sample -= 0x10000;
        sumSquares += sample * sample;
      }

      const rms = Math.sqrt(sumSquares / sampleCount);
      // Normalize to 0-1 with max ~8000
      const normalized = Math.min(rms / AMPLITUDE_MAX, 1);
      // Exponential smoothing
      const smoothed = AMPLITUDE_SMOOTHING * normalized + (1 - AMPLITUDE_SMOOTHING) * smoothedAmplitudeRef.current;
      smoothedAmplitudeRef.current = smoothed;
      setAmplitude(smoothed);
    } catch {
      // Ignore decode errors
    }
  }, []);

  // ── Mic control ─────────────────────────────────────────────────────

  const startMic = useCallback(async () => {
    if (!LiveAudioStream) return;

    // Reconnect Deepgram if it dropped
    if (!deepgramRef.current?.isOpen) {
      await connectDeepgram();
    }

    // Only init once per session
    if (!micInitialised.current) {
      LiveAudioStream.init({
        sampleRate: 16000,
        channels: 1,
        bitsPerSample: 16,
        audioSource: Platform.OS === 'android' ? 7 : undefined,
        bufferSize: 4096,
        wavFile: '',
      } as any);
      micInitialised.current = true;
    }

    LiveAudioStream.start();

    // Subscribe to audio data events: pipe to Deepgram + extract amplitude
    const sub = LiveAudioStream.on('data', (base64Data: string) => {
      if (deepgramRef.current?.isOpen) {
        deepgramRef.current.send(base64Data);
      }
      extractAmplitude(base64Data);
    });
    audioSubRef.current = sub;
  }, [connectDeepgram, extractAmplitude]);

  const stopMic = useCallback(() => {
    if (LiveAudioStream) {
      try { LiveAudioStream.stop(); } catch {}
    }
    if (audioSubRef.current) {
      try {
        if (typeof audioSubRef.current.remove === 'function') {
          audioSubRef.current.remove();
        } else if (typeof audioSubRef.current === 'function') {
          audioSubRef.current();
        }
      } catch {}
      audioSubRef.current = null;
    }
    setAmplitude(0);
    smoothedAmplitudeRef.current = 0;
  }, []);

  const stopAll = useCallback(() => {
    stopMic();
    if (durationTimerRef.current) {
      clearInterval(durationTimerRef.current);
      durationTimerRef.current = null;
    }
    if (deepgramRef.current) {
      deepgramRef.current.close();
      deepgramRef.current = null;
    }
  }, [stopMic]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopAll();
    };
  }, [stopAll]);

  // ── Public actions ──────────────────────────────────────────────────

  const startRecording = useCallback(async () => {
    setError(null);
    setTranscript('');
    setPartialTranscript('');
    setDuration(0);
    setResults(null);
    setIsRecording(true);

    // Start duration timer
    const start = Date.now();
    durationTimerRef.current = setInterval(() => {
      setDuration(Math.floor((Date.now() - start) / 1000));
    }, 1000);

    await startMic();
  }, [startMic]);

  const finish = useCallback(async (): Promise<Record<string, string> | any> => {
    stopMic();
    setIsRecording(false);

    if (durationTimerRef.current) {
      clearInterval(durationTimerRef.current);
      durationTimerRef.current = null;
    }

    const fullText = transcriptRef.current;
    if (!fullText.trim()) {
      setError('No speech detected. Try again.');
      return {};
    }

    setIsProcessing(true);

    try {
      // Custom processing mode (e.g. customer voice quote)
      if (onProcess) {
        const result = await onProcess(fullText);
        setIsProcessing(false);
        return result;
      }

      // EICR certificate mode — route transcript to field mapping
      if (certificate) {
        const mapped = await routeTranscript(fullText, allFieldInfo);
        setResults(mapped);
        setIsProcessing(false);
        return mapped;
      }

      // Fallback — just return the raw transcript
      setIsProcessing(false);
      return { transcript: fullText };
    } catch (e: any) {
      console.warn('[useVoiceCapture] Processing failed:', e?.message);
      setError('Failed to process dictation. Try again.');
      setIsProcessing(false);
      return {};
    }
  }, [stopMic, allFieldInfo, onProcess, certificate]);

  const cancel = useCallback(() => {
    stopAll();
    setIsRecording(false);
    setTranscript('');
    setPartialTranscript('');
    setDuration(0);
    setAmplitude(0);
    setResults(null);
    setIsProcessing(false);
  }, [stopAll]);

  return {
    isRecording,
    amplitude,
    transcript,
    partialTranscript,
    isProcessing,
    results,
    error,
    duration,
    micReady,
    startRecording,
    finish,
    cancel,
  };
}
