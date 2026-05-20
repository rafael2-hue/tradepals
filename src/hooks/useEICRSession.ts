import { useState, useRef, useCallback, useEffect } from 'react';
import { LiveServerContent, LiveServerToolCall } from '@google/genai';
import { GenAILiveClient } from '../lib/gemini-live-client';
import {
  MODEL_NAME,
  buildEICRLiveConfig,
  buildMEIWCLiveConfig,
  buildEICLiveConfig,
  updateEICRSectionDeclaration,
  completeEICRCertificateDeclaration,
} from '../lib/gemini-config';
import { CertificateType } from '../types/eicr';
import { EICRCertificate, EICRCircuit, EICRObservation, EICRInspectionOutcome } from '../types/eicr';
import { ConversationMessage } from '../types/job';
import { EICRSection, SECTION_ORDER } from '../constants/eicr-fields';
import { getGeminiApiKey } from '../lib/api-keys';

export function useEICRSession() {
  const clientRef = useRef<GenAILiveClient | null>(null);
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isComplete, setIsComplete] = useState(false);
  const [certificate, setCertificate] = useState<Partial<EICRCertificate>>({
    circuits: [],
    observations: [],
    inspectionOutcomes: {},
  });
  const [lastAiText, setLastAiText] = useState<string>('');
  const [currentSection, setCurrentSection] = useState<EICRSection>('installation');
  const [completedSections, setCompletedSections] = useState<Set<EICRSection>>(new Set());

  const transcriptRef = useRef<ConversationMessage[]>([]);
  const msgIdCounter = useRef(0);
  const aiTextBufferRef = useRef<string>('');
  const aiTextFlushTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttempts = useRef(0);
  const lastElectricianRef = useRef<{ businessName: string; contactName: string; registration?: string } | undefined>(undefined);
  const lastVoiceRef = useRef<string | undefined>(undefined);
  const cameraModeRef = useRef(false);
  const targetSectionRef = useRef<string | undefined>(undefined);
  const intentionalDisconnect = useRef(false);
  const hasGreeted = useRef(false);

  const appendTranscript = useCallback((role: ConversationMessage['role'], text: string) => {
    msgIdCounter.current += 1;
    transcriptRef.current.push({
      id: `msg-${msgIdCounter.current}`,
      role,
      text,
      timestamp: Date.now(),
    });
  }, []);

  const getTranscript = useCallback(() => {
    return [...transcriptRef.current];
  }, []);

  const getClient = useCallback(async () => {
    if (!clientRef.current) {
      const apiKey = await getGeminiApiKey();
      if (!apiKey) throw new Error('No Gemini API key available');
      clientRef.current = new GenAILiveClient(apiKey);
    }
    return clientRef.current;
  }, []);

  const connect = useCallback(async (
    electrician?: { businessName: string; contactName: string; registration?: string },
    voiceName?: string,
    options?: {
      cameraMode?: boolean;
      targetSection?: string;
      initialCertificate?: Partial<EICRCertificate>;
      certificateType?: CertificateType;
    },
  ) => {
    intentionalDisconnect.current = false;
    reconnectAttempts.current = 0;
    hasGreeted.current = false;
    lastElectricianRef.current = electrician;
    lastVoiceRef.current = voiceName;
    cameraModeRef.current = options?.cameraMode ?? false;
    targetSectionRef.current = options?.targetSection;
    setConnecting(true);
    setError(null);
    setIsComplete(false);

    // Use initial certificate if provided (camera scan building on existing data), otherwise blank
    if (options?.initialCertificate) {
      setCertificate({
        ...options.initialCertificate,
        circuits: options.initialCertificate.circuits ?? [],
        observations: options.initialCertificate.observations ?? [],
        inspectionOutcomes: options.initialCertificate.inspectionOutcomes ?? {},
      });
    } else {
      setCertificate({ circuits: [], observations: [], inspectionOutcomes: {} });
    }

    setCompletedSections(new Set());
    setCurrentSection('installation');
    transcriptRef.current = [];
    msgIdCounter.current = 0;

    let client: GenAILiveClient;
    try {
      client = await getClient();
    } catch (e: any) {
      console.error('[EICR] Failed to get API key:', e.message);
      setError('No API key configured');
      setConnecting(false);
      return false;
    }

    const isCameraMode = options?.cameraMode ?? false;
    const certType = options?.certificateType ?? 'eicr';
    // Dispatch to the correct live config based on certificate type
    const config = certType === 'meiwc'
      ? buildMEIWCLiveConfig(electrician, voiceName)
      : certType === 'eic'
        ? buildEICLiveConfig(electrician, voiceName)
        : buildEICRLiveConfig(electrician, voiceName);
    console.log('[EICR] Connecting to', MODEL_NAME, 'voice:', voiceName || 'default', isCameraMode ? '(camera mode)' : '');
    try {
      const success = await client.connect(MODEL_NAME, config);
      console.log('[EICR] Connection result:', success ? 'CONNECTED' : 'FAILED');
      setConnecting(false);
      if (success) {
        setConnected(true);
      } else {
        setError('Connection failed');
      }
      return success;
    } catch (e: any) {
      const msg = e?.message || e?.toString?.() || 'Connection failed';
      console.error('[EICR] Connection error:', msg);
      setError(msg);
      setConnecting(false);
      return false;
    }
  }, [getClient]);

  const disconnect = useCallback(() => {
    intentionalDisconnect.current = true;
    const client = clientRef.current;
    if (client) {
      client.disconnect();
      setConnected(false);
    }
  }, []);

  // Process update_eicr_section tool call
  const handleSectionUpdate = useCallback((section: EICRSection, dataStr: string) => {
    try {
      const data = JSON.parse(dataStr);
      // SPT-271 — was dumping the entire `data` payload (could include
      // client name, address, cert number). Logging just the section
      // key now; the data still hits state, just not the console.
      if (__DEV__) console.log(`[EICR] Section update: ${section}`);

      setCertificate((prev) => {
        const updated = { ...prev };

        if (section === 'circuit') {
          // Add a new circuit
          const circuit: EICRCircuit = {
            circuitNumber: data.circuitNumber ?? (prev.circuits?.length ?? 0) + 1,
            circuitDesignation: data.circuitDesignation ?? '',
            typeOfWiring: data.typeOfWiring ?? '',
            referenceMethod: data.referenceMethod ?? '',
            overcurrentDevice: data.overcurrentDevice ?? '',
            overcurrentRating: data.overcurrentRating ?? 0,
            rcdPresent: data.rcdPresent ?? false,
            rcdRating: data.rcdRating,
            rcdTripTime: data.rcdTripTime,
            conductorSizeLive: data.conductorSizeLive,
            conductorSizeCpc: data.conductorSizeCpc,
            maxDisconnectionTime: data.maxDisconnectionTime,
            insulationResistanceLN: data.insulationResistanceLN,
            insulationResistanceLPE: data.insulationResistanceLPE,
            insulationResistanceNPE: data.insulationResistanceNPE,
            continuityR1R2: data.continuityR1R2,
            continuityR2: data.continuityR2,
            zs: data.zs,
            ipf: data.ipf,
            polarity: data.polarity ?? false,
            observations: data.observations,
            observationCode: data.observationCode,
          };
          updated.circuits = [...(prev.circuits ?? []), circuit];
        } else if (section === 'observation') {
          // Add a new observation
          const obs: EICRObservation = {
            id: `obs-${(prev.observations?.length ?? 0) + 1}`,
            itemNumber: data.itemNumber ?? `${(prev.observations?.length ?? 0) + 1}`,
            observation: data.observation ?? '',
            code: data.code ?? 'N/A',
            location: data.location,
            recommendation: data.recommendation,
          };
          updated.observations = [...(prev.observations ?? []), obs];
        } else if (section === 'inspection_schedule') {
          // Merge sparse outcomes into existing map
          const outcomes = data.outcomes as Record<string, EICRInspectionOutcome> | undefined;
          if (outcomes) {
            updated.inspectionOutcomes = {
              ...(prev.inspectionOutcomes ?? {}),
              ...outcomes,
            };
          }
        } else {
          // Merge section data into the certificate (main_switch, declaration, and all others)
          Object.assign(updated, data);
        }

        return updated;
      });

      // Track section completion & auto-advance to next uncompleted section
      setCompletedSections((prev) => {
        const next = new Set(prev);
        next.add(section);

        // Auto-advance: find the next uncompleted section after this one
        const currentIdx = SECTION_ORDER.indexOf(section);
        const nextSection = SECTION_ORDER.slice(currentIdx + 1).find(s => !next.has(s));
        if (nextSection) {
          setCurrentSection(nextSection);
        } else {
          setCurrentSection(section);
        }

        return next;
      });
    } catch (e) {
      console.error('[EICR] Failed to parse section data:', e);
    }
  }, []);

  // Process complete_eicr_certificate tool call
  const handleComplete = useCallback((args: Record<string, unknown>) => {
    console.log('[EICR] Certificate completed');
    setCertificate((prev) => ({
      ...prev,
      overallCondition: (args.overallCondition as string) === 'unsatisfactory' ? 'unsatisfactory' : 'satisfactory',
      overallComments: (args.overallComments as string) ?? '',
      dateOfNextInspection: (args.dateOfNextInspection as string) ?? undefined,
      status: 'completed',
      completedAt: Date.now(),
    }));
    setCompletedSections((prev) => {
      const next = new Set(prev);
      next.add('overall');
      return next;
    });
    setIsComplete(true);
  }, []);

  // Wire up event listeners
  useEffect(() => {
    const client = clientRef.current;
    if (!client) return;

    const onSetupComplete = () => {
      console.log('[EICR] Setup complete — session is live');
      if (!hasGreeted.current) {
        hasGreeted.current = true;
        setTimeout(() => {
          try {
            let greeting: string;
            if (cameraModeRef.current) {
              greeting = targetSectionRef.current
                ? `I am pointing my camera at the installation. Focus on the ${targetSectionRef.current.replace(/_/g, ' ')} section. You will receive camera frames every few seconds. Be proactive, describe what you see, read any labels or test instrument displays, and call update_eicr_section immediately when you identify data.`
                : 'I am pointing my camera at the installation. You will receive camera frames every few seconds. Be proactive, describe what you see, read any labels, MCB ratings, test instrument displays, and call update_eicr_section immediately when you identify EICR data. Combine what you see with what I tell you.';
            } else {
              greeting = 'Hi, ready to start the EICR.';
            }
            client.send([{ text: greeting }], true);
            console.log('[EICR] Greeting trigger sent');
          } catch (e) {
            console.log('[EICR] Greeting trigger failed:', e);
          }
        }, 600);
      } else {
        setTimeout(() => {
          try {
            client.send(
              [{ text: '[SYSTEM: Session reconnected. Continue from where you left off.]' }],
              true,
            );
          } catch (e) {
            console.log('[EICR] Resume context failed:', e);
          }
        }, 600);
      }
    };

    const onOpen = () => {
      console.log('[EICR] WebSocket opened');
    };

    const onToolCall = (toolCall: LiveServerToolCall) => {
      if (!toolCall.functionCalls) return;

      // Handle section update
      const sectionCall = toolCall.functionCalls.find(
        (f) => f.name === updateEICRSectionDeclaration.name,
      );
      if (sectionCall) {
        const args = sectionCall.args as Record<string, unknown>;
        const section = args.section as EICRSection;
        const data = args.data as string;
        handleSectionUpdate(section, data);
      }

      // Handle completion
      const completeCall = toolCall.functionCalls.find(
        (f) => f.name === completeEICRCertificateDeclaration.name,
      );
      if (completeCall) {
        const args = completeCall.args as Record<string, unknown>;
        handleComplete(args);
      }

      // Send tool response back to Gemini
      if (toolCall.functionCalls.length) {
        setTimeout(() => {
          client.sendToolResponse({
            functionResponses: toolCall.functionCalls?.map((f) => ({
              response: { output: { success: true } },
              id: f.id,
              name: f.name,
            })),
          });
        }, 100);
      }
    };

    const onContent = (data: LiveServerContent) => {
      if ('modelTurn' in data && data.modelTurn?.parts) {
        for (const part of data.modelTurn.parts) {
          if (part.text) {
            appendTranscript('ai', part.text);
            aiTextBufferRef.current += part.text;
            if (aiTextFlushTimer.current) clearTimeout(aiTextFlushTimer.current);
            aiTextFlushTimer.current = setTimeout(() => {
              setLastAiText(aiTextBufferRef.current);
              aiTextBufferRef.current = '';
            }, 150);
          }
        }
      }
    };

    const onTurnComplete = () => {
      setTimeout(() => setLastAiText(''), 5000);
    };

    const onError = (e: ErrorEvent) => {
      console.error('[EICR] Error event:', e.message || e);
      setError(e.message || 'Connection error');
    };

    const onClose = (e: any) => {
      const code = e?.code;
      console.log('[EICR] Connection closed:', e?.reason || 'no reason', 'code:', code);
      setConnected(false);

      if (!intentionalDisconnect.current && (code === 1011 || code === 1008 || code === 1006 || code === 1007)) {
        if (reconnectAttempts.current < 5) {
          reconnectAttempts.current += 1;
          const delay = Math.min(1000 * reconnectAttempts.current, 5000);
          console.log(`[EICR] Auto-reconnecting in ${delay}ms (attempt ${reconnectAttempts.current}/5)`);
          setTimeout(async () => {
            if (intentionalDisconnect.current) return;
            const existingClient = clientRef.current;
            if (!existingClient) return;
            setConnecting(true);
            try {
              const config = buildEICRLiveConfig(lastElectricianRef.current, lastVoiceRef.current);
              const success = await existingClient.connect(MODEL_NAME, config);
              setConnecting(false);
              if (success) {
                setConnected(true);
                reconnectAttempts.current = 0;
              }
            } catch (err: any) {
              console.error('[EICR] Reconnect failed:', err?.message);
              setConnecting(false);
            }
          }, delay);
        } else {
          setError('Connection lost. Please try again.');
        }
      }
    };

    client.on('open', onOpen);
    client.on('setupcomplete', onSetupComplete);
    client.on('toolcall', onToolCall);
    client.on('content', onContent);
    client.on('turncomplete', onTurnComplete);
    client.on('error', onError);
    client.on('close', onClose);

    return () => {
      client.off('open', onOpen);
      client.off('setupcomplete', onSetupComplete);
      client.off('toolcall', onToolCall);
      client.off('content', onContent);
      client.off('turncomplete', onTurnComplete);
      client.off('error', onError);
      client.off('close', onClose);
    };
  }, [connected, handleSectionUpdate, handleComplete]);

  return {
    client: clientRef.current,
    connected,
    connecting,
    error,
    connect,
    disconnect,
    certificate,
    isComplete,
    lastAiText,
    currentSection,
    completedSections,
    sectionOrder: SECTION_ORDER,
    getTranscript,
    appendTranscript,
  };
}
