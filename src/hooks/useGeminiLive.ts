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
import { Quote, LineItem } from '../types/quote';
import { EquipmentHighlight } from '../types/detection';
import { ConversationMessage } from '../types/job';

const API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY ?? '';

let highlightIdCounter = 0;

export function useGeminiLive() {
  const clientRef = useRef<GenAILiveClient | null>(null);
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [highlights, setHighlights] = useState<EquipmentHighlight[]>([]);
  const transcriptRef = useRef<ConversationMessage[]>([]);
  const confirmedEquipmentRef = useRef<EquipmentHighlight[]>([]);
  let msgIdCounter = useRef(0);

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

  const getClient = useCallback(() => {
    if (!clientRef.current) {
      clientRef.current = new GenAILiveClient(API_KEY);
    }
    return clientRef.current;
  }, []);

  const connect = useCallback(async (training?: ElectricianTraining, learning?: AILearningData) => {
    const client = getClient();
    setConnecting(true);
    setError(null);
    setQuote(null);
    setHighlights([]);
    transcriptRef.current = [];
    confirmedEquipmentRef.current = [];
    msgIdCounter.current = 0;

    if (!API_KEY) {
      console.error('[Gemini] No API key found in EXPO_PUBLIC_GEMINI_API_KEY');
      setError('No API key configured');
      setConnecting(false);
      return false;
    }

    console.log('[Gemini] Connecting to', MODEL_NAME);
    const config = buildLiveConfig(training, learning);
    try {
      const success = await client.connect(MODEL_NAME, config);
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
    const client = getClient();

    const onSetupComplete = () => {
      console.log('[Gemini] Setup complete');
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

        const newQuote: Quote = {
          customer_name: (args.customer_name as string) || 'Customer',
          job_summary: args.job_summary as string,
          line_items: lineItems,
          total_estimate_low: args.total_estimate_low as number,
          total_estimate_high: args.total_estimate_high as number,
          notes: args.notes as string,
          urgency: args.urgency as string,
          timestamp: new Date().toLocaleString(),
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
          }
        }
      }
    };

    const onError = (e: ErrorEvent) => {
      console.error('[Gemini] Error:', e.message);
      setError(e.message || 'Connection error');
    };

    const onClose = () => {
      setConnected(false);
    };

    client.on('setupcomplete', onSetupComplete);
    client.on('toolcall', onToolCall);
    client.on('content', onContent);
    client.on('error', onError);
    client.on('close', onClose);

    return () => {
      client.off('setupcomplete', onSetupComplete);
      client.off('toolcall', onToolCall);
      client.off('content', onContent);
      client.off('error', onError);
      client.off('close', onClose);
    };
  }, [getClient]);

  return {
    client: getClient(),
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
    getTranscript,
    addTranscriptMessage,
    getConfirmedEquipment,
  };
}
