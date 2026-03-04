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
import {
  cleanTranscript,
  routeTranscript,
  FieldContext,
  FieldInfo,
} from '../lib/voice-cleaner';
import { getDeepgramApiKey } from '../lib/api-keys';

// Try to import react-native-live-audio-stream (unavailable in Expo Go)
let LiveAudioStream: any = null;
try {
  LiveAudioStream = require('react-native-live-audio-stream').default;
} catch {
  console.log('[useVoiceFill] react-native-live-audio-stream not available');
}

/** Delay (ms) before cursor moves to the next field after a fill. */
const AUTO_ADVANCE_DELAY = 1500;

/** Word count threshold: short speech uses fast single-field path, longer uses routing. */
const ROUTE_WORD_THRESHOLD = 4;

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


export function useVoiceFill(certificate: Partial<EICRCertificate>) {
  const fieldList = useRef(buildFieldList()).current;
  const allFieldInfo = useRef(buildFieldInfoList(fieldList)).current;

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isListening, setIsListening] = useState(false);
  const [isCleaning, setIsCleaning] = useState(false);
  const [partialResult, setPartialResult] = useState('');
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [isComplete, setIsComplete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [micReady, setMicReady] = useState(false);
  const fieldValuesRef = useRef<Record<string, string>>({});

  const currentIndexRef = useRef(currentIndex);
  currentIndexRef.current = currentIndex;

  const deepgramRef = useRef<DeepgramStreamingClient | null>(null);
  const audioSubRef = useRef<any>(null);
  const micInitialised = useRef(false);
  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Check native module availability on mount.
  useEffect(() => {
    if (!LiveAudioStream) {
      setMicReady(false);
      setError('Native audio module not available. Rebuild the app.');
      console.warn('[useVoiceFill] LiveAudioStream not available — native module missing from build');
      return;
    }
    setMicReady(true);
    console.log('[useVoiceFill] Ready — native audio module loaded');
  }, []);

  // Pre-populate fieldValues from existing certificate data
  useEffect(() => {
    const initial: Record<string, string> = {};
    for (const item of fieldList) {
      const val = (certificate as any)[item.field.field];
      if (val != null && val !== '') {
        initial[item.field.field] = String(val);
      }
    }
    setFieldValues(initial);
  }, []);

  const currentField = fieldList[currentIndex] ?? null;
  const currentSection = currentField?.sectionKey ?? null;
  const currentSectionIndex = currentField?.sectionIndex ?? 0;

  const currentFieldIndex = (() => {
    if (!currentField) return 0;
    const sectionFields = SECTION_FIELDS[currentField.sectionKey];
    if (!sectionFields) return 0;
    return sectionFields.findIndex((f) => f.field === currentField.field.field);
  })();

  // Keep fieldValuesRef in sync for async cleaner callback
  useEffect(() => {
    fieldValuesRef.current = fieldValues;
  }, [fieldValues]);

  /** Determine the field type for the cleaner. */
  const getFieldType = useCallback((fieldName: string): 'text' | 'boolean' | 'numeric' => {
    if (BOOLEAN_FIELDS.has(fieldName)) return 'boolean';
    if (NUMERIC_FIELDS.has(fieldName)) return 'numeric';
    return 'text';
  }, []);

  // ── Advance / Navigate helpers ──────────────────────────────────────

  const clearAdvanceTimer = useCallback(() => {
    if (advanceTimerRef.current) {
      clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
  }, []);

  /** Advance sequentially to the next field (immediate, no delay). */
  const advanceToNext = useCallback(() => {
    setPartialResult('');
    setCurrentIndex((prev) => {
      const next = prev + 1;
      if (next >= fieldList.length) {
        setIsComplete(true);
        return prev;
      }
      return next;
    });
  }, [fieldList.length]);

  /** Schedule a delayed advance to the next sequential field. */
  const scheduleAdvance = useCallback(() => {
    clearAdvanceTimer();
    advanceTimerRef.current = setTimeout(() => {
      advanceToNext();
    }, AUTO_ADVANCE_DELAY);
  }, [clearAdvanceTimer, advanceToNext]);

  /** Navigate immediately to a specific field by name. */
  const navigateToField = useCallback((fieldName: string) => {
    const targetIndex = fieldList.findIndex((f) => f.field.field === fieldName);
    if (targetIndex >= 0) {
      setCurrentIndex(targetIndex);
      setPartialResult('');
    }
  }, [fieldList]);

  /** Schedule a delayed navigation to a specific field. */
  const scheduleNavigate = useCallback((fieldName: string) => {
    clearAdvanceTimer();
    advanceTimerRef.current = setTimeout(() => {
      navigateToField(fieldName);
    }, AUTO_ADVANCE_DELAY);
  }, [clearAdvanceTimer, navigateToField]);

  const skipSectionInternal = useCallback(() => {
    const field = fieldList[currentIndexRef.current];
    if (!field) return;
    const currentSec = field.sectionKey;
    const nextIndex = fieldList.findIndex(
      (f, i) => i > currentIndexRef.current && f.sectionKey !== currentSec,
    );
    if (nextIndex >= 0) {
      setCurrentIndex(nextIndex);
      setPartialResult('');
    } else {
      setIsComplete(true);
    }
  }, [fieldList]);

  // ── Core processing: route or clean a transcript ────────────────────

  /**
   * Process a final transcript: routes to the correct field(s) via AI,
   * or uses fast local cleaning for short boolean/numeric speech.
   */
  const processTranscript = useCallback((text: string) => {
    const field = fieldList[currentIndexRef.current];
    if (!field) return;

    setPartialResult(text);
    setIsCleaning(true);

    const fieldType = getFieldType(field.field.field);
    const wordCount = text.trim().split(/\s+/).length;

    // ── Fast path: short boolean/numeric on current field ──
    if (wordCount < ROUTE_WORD_THRESHOLD && (fieldType === 'boolean' || fieldType === 'numeric')) {
      const context: FieldContext = {
        label: field.field.label,
        fieldName: field.field.field,
        section: SECTION_LABELS[field.sectionKey] ?? field.sectionKey,
        fieldType,
        existingValue: fieldValuesRef.current[field.field.field] || undefined,
      };

      cleanTranscript(text, context).then((cleaned) => {
        if (cleaned) {
          setFieldValues((prev) => ({ ...prev, [field.field.field]: cleaned }));
          scheduleAdvance();
        }
        setPartialResult('');
        setIsCleaning(false);
      });
      return;
    }

    // ── Smart routing: send to Gemini with full field catalogue ──
    routeTranscript(text, allFieldInfo, field.field.field).then((result) => {
      const entries = Object.entries(result);

      if (entries.length === 0) {
        // Routing found nothing → fall back to single-field clean on current field
        const context: FieldContext = {
          label: field.field.label,
          fieldName: field.field.field,
          section: SECTION_LABELS[field.sectionKey] ?? field.sectionKey,
          fieldType,
          existingValue: fieldValuesRef.current[field.field.field] || undefined,
        };

        cleanTranscript(text, context).then((cleaned) => {
          if (cleaned) {
            setFieldValues((prev) => ({ ...prev, [field.field.field]: cleaned }));
            scheduleAdvance();
          }
          setPartialResult('');
          setIsCleaning(false);
        });
        return;
      }

      // Apply all routed field values at once
      setFieldValues((prev) => {
        const next = { ...prev };
        for (const [fn, val] of entries) {
          next[fn] = val;
        }
        return next;
      });

      setPartialResult('');
      setIsCleaning(false);

      // Determine navigation: if we only filled the current field → advance next.
      // If we filled other fields → navigate to the last filled one.
      const currentFieldName = field.field.field;
      const filledOnlyCurrent = entries.length === 1 && entries[0][0] === currentFieldName;

      if (filledOnlyCurrent) {
        scheduleAdvance();
      } else {
        // Navigate to the last routed field
        const lastFieldName = entries[entries.length - 1][0];
        scheduleNavigate(lastFieldName);
      }
    });
  }, [fieldList, getFieldType, allFieldInfo, scheduleAdvance, scheduleNavigate]);

  // ── Deepgram transcript handler ────────────────────────────────────

  /** Handle a transcript from Deepgram. */
  const handleTranscript = useCallback((text: string, isFinal: boolean) => {
    if (!isFinal) {
      setPartialResult(text);
      return;
    }

    if (!text) return;

    const field = fieldList[currentIndexRef.current];
    if (!field) return;

    // Check for voice commands first (before cleaning/routing)
    const lower = text.trim().toLowerCase().replace(/[.,!?]/g, '');
    if (lower === 'next' || lower === 'skip') {
      setPartialResult('');
      clearAdvanceTimer();
      advanceToNext();
      return;
    }
    if (lower === 'skip section') {
      setPartialResult('');
      clearAdvanceTimer();
      skipSectionInternal();
      return;
    }
    if (lower === 'done') {
      setPartialResult('');
      clearAdvanceTimer();
      setIsComplete(true);
      return;
    }
    if (lower === 'clear') {
      setPartialResult('');
      clearAdvanceTimer();
      setFieldValues((prev) => ({ ...prev, [field.field.field]: '' }));
      return;
    }

    processTranscript(text);
  }, [fieldList, advanceToNext, skipSectionInternal, clearAdvanceTimer, processTranscript]);

  // Stable ref for handleTranscript so the persistent connection always uses the latest
  const handleTranscriptRef = useRef(handleTranscript);
  useEffect(() => {
    handleTranscriptRef.current = handleTranscript;
  }, [handleTranscript]);

  // ── Deepgram persistent connection ─────────────────────────────────

  /** Connect to Deepgram once. Auto-reconnects on drop. */
  const connectDeepgram = useCallback(async () => {
    if (deepgramRef.current?.isOpen) return;

    // Close any stale connection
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
        console.warn('[useVoiceFill] Deepgram error:', err);
        setError('Speech recognition error. Try again.');
      },
      onOpen: () => console.log('[useVoiceFill] Deepgram connected'),
      onClose: () => {
        console.log('[useVoiceFill] Deepgram disconnected');
        deepgramRef.current = null;
      },
    });

    deepgramRef.current = client;

    try {
      await client.open(EICR_KEYWORDS);
    } catch (err: any) {
      const detail = err?.message || String(err);
      console.warn('[useVoiceFill] Failed to connect to Deepgram:', detail);
      setError(`Speech service connection failed: ${detail}`);
      deepgramRef.current = null;
    }
  }, []);

  // Open persistent Deepgram connection once mic is ready
  useEffect(() => {
    if (micReady && LiveAudioStream) {
      connectDeepgram();
    }
  }, [micReady, connectDeepgram]);

  // ── Mic control ────────────────────────────────────────────────────

  /** Start mic and pipe audio to existing Deepgram connection. */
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

    // Subscribe to audio data events and pipe to Deepgram
    const sub = LiveAudioStream.on('data', (base64Data: string) => {
      if (deepgramRef.current?.isOpen) {
        deepgramRef.current.send(base64Data);
      }
    });
    audioSubRef.current = sub;
  }, [connectDeepgram]);

  /** Stop mic but keep Deepgram connection alive. */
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
  }, []);

  /** Full teardown — mic + Deepgram. Only called on unmount / explicit stop. */
  const stopAll = useCallback(() => {
    stopMic();
    clearAdvanceTimer();
    if (deepgramRef.current) {
      deepgramRef.current.close();
      deepgramRef.current = null;
    }
  }, [stopMic, clearAdvanceTimer]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopAll();
    };
  }, [stopAll]);

  // Ref to track the latest partial for committing on release
  const partialResultRef = useRef('');
  useEffect(() => {
    partialResultRef.current = partialResult;
  }, [partialResult]);

  // ── Hold-to-talk ───────────────────────────────────────────────────

  /** Hold-to-talk: start mic when held (Deepgram already connected). */
  const startHold = useCallback(async () => {
    setError(null);
    setIsComplete(false);
    setPartialResult('');
    clearAdvanceTimer();
    setIsListening(true);
    await startMic();
  }, [startMic, clearAdvanceTimer]);

  /** Hold-to-talk: stop mic when released. Commits any pending partial text. */
  const endHold = useCallback(() => {
    stopMic();
    setIsListening(false);

    // Commit whatever partial transcript exists
    const pending = partialResultRef.current;
    if (pending) {
      processTranscript(pending);
      return;
    }

    setPartialResult('');
  }, [stopMic, processTranscript]);

  // ── Public actions ─────────────────────────────────────────────────

  const stop = useCallback(() => {
    stopAll();
    setIsListening(false);
  }, [stopAll]);

  const skipField = useCallback(() => {
    clearAdvanceTimer();
    advanceToNext();
  }, [advanceToNext, clearAdvanceTimer]);

  const skipSection = useCallback(() => {
    if (!currentField) return;
    clearAdvanceTimer();
    const currentSec = currentField.sectionKey;
    const nextIndex = fieldList.findIndex(
      (f, i) => i > currentIndex && f.sectionKey !== currentSec,
    );
    if (nextIndex >= 0) {
      setCurrentIndex(nextIndex);
      setPartialResult('');
    } else {
      setIsComplete(true);
    }
  }, [currentField, currentIndex, fieldList, clearAdvanceTimer]);

  const setFieldValue = useCallback((field: string, value: string) => {
    setFieldValues((prev) => ({ ...prev, [field]: value }));
  }, []);

  /** Advance to the next field (for UI button / voice command). */
  const nextField = useCallback(() => {
    clearAdvanceTimer();
    advanceToNext();
  }, [advanceToNext, clearAdvanceTimer]);

  /** Clear the current field value (for UI button / voice command). */
  const clearField = useCallback(() => {
    const field = fieldList[currentIndexRef.current];
    if (!field) return;
    clearAdvanceTimer();
    setFieldValues((prev) => ({ ...prev, [field.field.field]: '' }));
    setPartialResult('');
  }, [fieldList, clearAdvanceTimer]);

  return {
    isListening,
    isCleaning,
    partialResult,
    currentFieldIndex,
    currentSectionIndex,
    fieldValues,
    startHold,
    endHold,
    stop,
    skipField,
    skipSection,
    nextField,
    clearField,
    setFieldValue,
    isComplete,
    error,
    micReady,
    currentField: currentField?.field ?? null,
    currentSection,
    fieldList,
  };
}
