import { useState, useRef, useCallback, useEffect } from 'react';
import { LiveServerContent, LiveServerToolCall } from '@google/genai';
import { GenAILiveClient } from '../lib/gemini-live-client';
import {
  MODEL_NAME,
  buildLiveConfig,
  generateQuoteDeclaration,
  highlightEquipmentDeclaration,
  ElectricianTraining,
  AILearningData,
} from '../lib/gemini-config';
import { Quote, LineItem, Material } from '../types/quote';
import { generateSupplierLinks } from '../lib/suppliers';
import { EquipmentHighlight } from '../types/detection';
import { ConversationMessage } from '../types/job';
import { getGeminiApiKey } from '../lib/api-keys';

let highlightIdCounter = 0;

export function useGeminiLive() {
  const clientRef = useRef<GenAILiveClient | null>(null);
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [highlights, setHighlights] = useState<EquipmentHighlight[]>([]);
  const [lastAiText, setLastAiText] = useState<string>('');
  const transcriptRef = useRef<ConversationMessage[]>([]);
  const confirmedEquipmentRef = useRef<EquipmentHighlight[]>([]);
  const msgIdCounter = useRef(0);
  const aiTextBufferRef = useRef<string>('');
  const aiTextFlushTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttempts = useRef(0);
  const lastTrainingRef = useRef<ElectricianTraining | undefined>(undefined);
  const lastLearningRef = useRef<AILearningData | undefined>(undefined);
  const lastVoiceRef = useRef<string | undefined>(undefined);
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

  const addTranscriptMessage = useCallback((role: ConversationMessage['role'], text: string) => {
    appendTranscript(role, text);
  }, [appendTranscript]);

  const getTranscript = useCallback(() => {
    return [...transcriptRef.current];
  }, []);

  const getConfirmedEquipment = useCallback(() => {
    return [...confirmedEquipmentRef.current];
  }, []);

  const getClient = useCallback(async () => {
    if (!clientRef.current) {
      const apiKey = await getGeminiApiKey();
      if (!apiKey) throw new Error('No Gemini API key available');
      clientRef.current = new GenAILiveClient(apiKey);
    }
    return clientRef.current;
  }, []);

  const connect = useCallback(async (training?: ElectricianTraining, learning?: AILearningData, voiceName?: string) => {
    intentionalDisconnect.current = false;
    reconnectAttempts.current = 0;
    hasGreeted.current = false;
    lastTrainingRef.current = training;
    lastLearningRef.current = learning;
    lastVoiceRef.current = voiceName;
    setConnecting(true);
    setError(null);
    setQuote(null);
    setHighlights([]);
    transcriptRef.current = [];
    confirmedEquipmentRef.current = [];
    msgIdCounter.current = 0;

    let client: GenAILiveClient;
    try {
      client = await getClient();
    } catch (e: any) {
      console.error('[Gemini] Failed to get API key:', e.message);
      setError('No API key configured');
      setConnecting(false);
      return false;
    }

    console.log('[Gemini] Connecting to', MODEL_NAME, 'voice:', voiceName || 'default');
    const config = buildLiveConfig(training, learning, voiceName);
    try {
      const success = await client.connect(MODEL_NAME, config);
      console.log('[Gemini] Connection result:', success ? 'CONNECTED' : 'FAILED');
      setConnecting(false);
      if (success) {
        setConnected(true);
      } else {
        setError('Connection failed');
      }
      return success;
    } catch (e: any) {
      const msg = e?.message || e?.toString?.() || 'Connection failed';
      console.error('[Gemini] Connection error:', msg);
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

  // Customer confirms a highlighted item
  const confirmHighlight = useCallback(
    (id: string) => {
      setHighlights((prev) => {
        const item = prev.find((h) => h.id === id);
        if (item) {
          console.log(`[Recognition] CONFIRMED: ${item.equipment_name} (${item.region})`);
          appendTranscript('system', `Customer confirmed: ${item.equipment_name}`);
          confirmedEquipmentRef.current.push({ ...item, confirmed: true });
          const client = clientRef.current;
          if (client) {
            client.send([
              { text: `[SYSTEM: Customer confirmed the highlighted "${item.equipment_name}" is correct]` },
            ]);
          }
        }
        return prev.map((h) =>
          h.id === id ? { ...h, confirmed: true } : h,
        );
      });
      // Remove after brief confirmation display
      setTimeout(() => {
        setHighlights((prev) => prev.filter((h) => h.id !== id));
      }, 2000);
    },
    [],
  );

  // Customer dismisses a highlighted item
  const dismissHighlight = useCallback(
    (id: string) => {
      setHighlights((prev) => {
        const item = prev.find((h) => h.id === id);
        if (item) {
          console.log(`[Recognition] DISMISSED: ${item.equipment_name} (${item.region})`);
          appendTranscript('system', `Customer dismissed: ${item.equipment_name}`);
          const client = clientRef.current;
          if (client) {
            client.send([
              { text: `[SYSTEM: Customer dismissed the highlighted "${item.equipment_name}" — it was not what they were looking at]` },
            ]);
          }
        }
        return prev.filter((h) => h.id !== id);
      });
    },
    [],
  );

  // Clear unconfirmed highlights when camera moves (new frame captured)
  const clearStaleHighlights = useCallback(() => {
    setHighlights((prev) => prev.filter((h) => h.confirmed));
  }, []);

  // Wire up event listeners
  useEffect(() => {
    const client = clientRef.current;
    if (!client) return;

    const onSetupComplete = () => {
      console.log('[Gemini] Setup complete — session is live');
      // Only greet on the first connection, not on auto-reconnects
      if (!hasGreeted.current) {
        hasGreeted.current = true;
        // Trigger the AI to greet the customer.
        // Camera frames are delayed by 2s so this won't conflict with realtime input.
        setTimeout(() => {
          try {
            client.send(
              [{ text: 'Hi' }],
              true,
            );
            console.log('[Gemini] Greeting trigger sent');
          } catch (e) {
            console.log('[Gemini] Greeting trigger failed:', e);
          }
        }, 600);
      } else {
        console.log('[Gemini] Skipping greeting (reconnect)');
        // Tell the AI this is a resumed session so it doesn't re-introduce itself
        setTimeout(() => {
          try {
            client.send(
              [{ text: '[SYSTEM: Session reconnected. Do NOT re-introduce yourself. Continue the conversation naturally from where you left off.]' }],
              true,
            );
            console.log('[Gemini] Resume context sent');
          } catch (e) {
            console.log('[Gemini] Resume context failed:', e);
          }
        }, 600);
      }
    };

    const onOpen = () => {
      console.log('[Gemini] WebSocket opened');
    };

    const onToolCall = (toolCall: LiveServerToolCall) => {
      if (!toolCall.functionCalls) return;

      // Handle quote generation
      const fc = toolCall.functionCalls.find(
        (f) => f.name === generateQuoteDeclaration.name,
      );
      if (fc) {
        const args = fc.args as Record<string, unknown>;
        let lineItems: LineItem[] = [];
        try {
          lineItems =
            typeof args.line_items === 'string'
              ? JSON.parse(args.line_items)
              : (args.line_items as LineItem[]) ?? [];
        } catch {
          lineItems = [];
        }

        let materials: Material[] | undefined;
        try {
          const rawMaterials =
            typeof args.materials === 'string'
              ? JSON.parse(args.materials)
              : (args.materials as any[]) ?? [];
          if (Array.isArray(rawMaterials) && rawMaterials.length > 0) {
            materials = rawMaterials.map((m: any) => ({
              name: m.name || 'Unknown part',
              quantity: m.quantity || 1,
              estimated_cost: m.estimated_cost || 0,
              supplier_suggestions: generateSupplierLinks(m.name || ''),
            }));
          }
        } catch {
          // materials parsing failed — not critical
        }

        const newQuote: Quote = {
          customer_name: (args.customer_name as string) || 'Customer',
          customer_address: (args.customer_address as string) || undefined,
          job_summary: args.job_summary as string,
          service_category: (args.service_category as string) || undefined,
          line_items: lineItems,
          total_estimate_low: args.total_estimate_low as number,
          total_estimate_high: args.total_estimate_high as number,
          notes: args.notes as string,
          urgency: (args.urgency as string) || 'routine',
          timestamp: new Date().toLocaleString(),
          materials,
        };
        setQuote(newQuote);
        console.log('[Quote] Generated:', newQuote.job_summary);
      }

      // Handle equipment highlight
      const hfc = toolCall.functionCalls.find(
        (f) => f.name === highlightEquipmentDeclaration.name,
      );
      if (hfc) {
        const args = hfc.args as Record<string, unknown>;
        highlightIdCounter += 1;
        const highlight: EquipmentHighlight = {
          id: `hl-${highlightIdCounter}`,
          equipment_name: (args.equipment_name as string) || 'Equipment',
          description: args.description as string | undefined,
          region: (args.region as string) || 'centre',
          concern_level: (args.concern_level as EquipmentHighlight['concern_level']) || 'none',
          timestamp: Date.now(),
        };

        console.log(
          `[Recognition] DETECTED: ${highlight.equipment_name} @ ${highlight.region}` +
            (highlight.description ? ` — ${highlight.description}` : '') +
            (highlight.concern_level === 'serious' ? ' ⚠️ SAFETY CONCERN' : ''),
        );

        setHighlights((prev) => {
          // Replace if same region already has an unconfirmed highlight
          const filtered = prev.filter(
            (h) => h.region !== highlight.region || h.confirmed,
          );
          return [...filtered, highlight];
        });

        // Auto-remove unconfirmed highlights after 10s
        setTimeout(() => {
          setHighlights((prev) =>
            prev.filter((h) => h.id !== highlight.id || h.confirmed),
          );
        }, 10000);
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
            // Buffer AI text and flush as subtitle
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
      // Clear subtitle after AI finishes speaking (with delay)
      setTimeout(() => setLastAiText(''), 5000);
    };

    const onError = (e: ErrorEvent) => {
      console.error('[Gemini] Error event:', e.message || e);
      setError(e.message || 'Connection error');
    };

    const onClose = (e: any) => {
      const code = e?.code;
      console.log('[Gemini] Connection closed:', e?.reason || 'no reason', 'code:', code);
      setConnected(false);

      // Auto-reconnect on server errors (1008, 1011, 1006) unless user disconnected intentionally
      if (!intentionalDisconnect.current && (code === 1011 || code === 1008 || code === 1006)) {
        if (reconnectAttempts.current < 5) {
          reconnectAttempts.current += 1;
          const delay = Math.min(1000 * reconnectAttempts.current, 5000);
          console.log(`[Gemini] Auto-reconnecting in ${delay}ms (attempt ${reconnectAttempts.current}/5)`);
          setTimeout(async () => {
            if (intentionalDisconnect.current) return;
            // Reuse the same client so all event listeners stay attached
            const existingClient = clientRef.current;
            if (!existingClient) return;
            setConnecting(true);
            try {
              const config = buildLiveConfig(lastTrainingRef.current, lastLearningRef.current, lastVoiceRef.current);
              const success = await existingClient.connect(MODEL_NAME, config);
              setConnecting(false);
              if (success) {
                setConnected(true);
                reconnectAttempts.current = 0;
                console.log('[Gemini] Reconnected successfully');
              }
            } catch (err: any) {
              console.error('[Gemini] Reconnect failed:', err?.message);
              setConnecting(false);
            }
          }, delay);
        } else {
          console.log('[Gemini] Max reconnect attempts reached');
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
  }, [connected]);

  return {
    client: clientRef.current,
    connected,
    connecting,
    error,
    connect,
    disconnect,
    quote,
    highlights,
    confirmHighlight,
    dismissHighlight,
    clearStaleHighlights,
    lastAiText,
    getTranscript,
    addTranscriptMessage,
    getConfirmedEquipment,
  };
}
