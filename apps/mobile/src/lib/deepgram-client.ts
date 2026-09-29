/**
 * Lightweight Deepgram Nova-3 streaming WebSocket client.
 * Sends raw PCM audio, receives real-time transcripts.
 *
 * Features:
 * - Keepalive pings every 8s to prevent idle disconnect
 * - Auto-reconnect on unexpected close (up to 5 retries with backoff)
 * - Graceful close vs unexpected close detection
 */

const DEEPGRAM_WS_URL = 'wss://api.deepgram.com/v1/listen';

/** Interval between keepalive pings (ms). */
const KEEPALIVE_INTERVAL = 8000;

/** Max auto-reconnect attempts before giving up. */
const MAX_RECONNECT_ATTEMPTS = 5;

/** Base delay for exponential backoff (ms). */
const RECONNECT_BASE_DELAY = 500;

export interface DeepgramCallbacks {
  onTranscript: (text: string, isFinal: boolean) => void;
  onError: (err: string) => void;
  onOpen: () => void;
  onClose: () => void;
}

export class DeepgramStreamingClient {
  private ws: WebSocket | null = null;
  private callbacks: DeepgramCallbacks;
  private apiKey: string;
  private keywords: string[] | undefined;
  private keepaliveTimer: ReturnType<typeof setInterval> | null = null;
  private reconnectAttempts = 0;
  private intentionallyClosed = false;

  constructor(apiKey: string, callbacks: DeepgramCallbacks) {
    this.apiKey = apiKey;
    this.callbacks = callbacks;
  }

  /** Open the WebSocket connection. Returns a promise that resolves when connected. */
  open(keywords?: string[]): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) return Promise.resolve();

    this.keywords = keywords;
    this.intentionallyClosed = false;

    return this._connect();
  }

  private _connect(): Promise<void> {
    // Clean up any stale socket
    if (this.ws) {
      try { this.ws.close(); } catch {}
      this.ws = null;
    }
    this.stopKeepalive();

    return new Promise((resolve, reject) => {
      const params = new URLSearchParams({
        model: 'nova-3',
        language: 'en-GB',
        punctuate: 'true',
        interim_results: 'true',
        smart_format: 'true',
        endpointing: '300',
        encoding: 'linear16',
        sample_rate: '16000',
        channels: '1',
      });

      if (this.keywords && this.keywords.length > 0) {
        for (const kw of this.keywords) {
          const term = kw.includes(':') ? kw.split(':')[0] : kw;
          params.append('keyterm', term);
        }
      }

      const url = `${DEEPGRAM_WS_URL}?${params.toString()}`;
      console.log('[Deepgram] Connecting...', `key=${this.apiKey.slice(0, 6)}..., attempt=${this.reconnectAttempts}`);

      this.ws = new WebSocket(url, ['token', this.apiKey]);
      this.ws.binaryType = 'arraybuffer';

      // Timeout: if connection doesn't open within 10s, reject
      const timeout = setTimeout(() => {
        if (this.ws && this.ws.readyState !== WebSocket.OPEN) {
          console.warn('[Deepgram] Connection timed out after 10s');
          this.ws.close();
          this.ws = null;
          reject(new Error('Connection timed out — check internet and API key'));
        }
      }, 10000);

      this.ws.onopen = () => {
        clearTimeout(timeout);
        this.reconnectAttempts = 0;
        console.log('[Deepgram] WebSocket connected');
        this.startKeepalive();
        this.callbacks.onOpen();
        resolve();
      };

      this.ws.onmessage = (event: MessageEvent) => {
        try {
          const data = JSON.parse(event.data as string);
          if (data.type === 'Results') {
            const isFinal = data.is_final === true;
            const transcript =
              data.channel?.alternatives?.[0]?.transcript ?? '';
            if (transcript) {
              this.callbacks.onTranscript(transcript, isFinal);
            }
          } else if (data.type === 'Error' || data.error) {
            const errMsg = data.message || data.error || 'Deepgram error';
            console.warn('[Deepgram] Server error:', errMsg);
            this.callbacks.onError(errMsg);
          }
        } catch {
          // Ignore non-JSON messages (keepalive pongs, etc.)
        }
      };

      this.ws.onerror = (event: Event) => {
        clearTimeout(timeout);
        const msg = (event as any).message ?? 'WebSocket error';
        console.warn('[Deepgram] WebSocket error:', msg);
        // Don't fire user-facing error for transient issues if we'll auto-reconnect
        if (this.reconnectAttempts === 0) {
          this.callbacks.onError(msg);
        }
        reject(new Error(msg));
      };

      this.ws.onclose = (event: any) => {
        clearTimeout(timeout);
        this.stopKeepalive();
        const code = event?.code ?? 'unknown';
        const reason = event?.reason ?? '';
        console.log(`[Deepgram] WebSocket closed (code: ${code}, reason: ${reason})`);
        this.ws = null;

        // Auto-reconnect if not intentionally closed
        if (!this.intentionallyClosed && this.reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
          this.reconnectAttempts++;
          const delay = RECONNECT_BASE_DELAY * Math.pow(2, this.reconnectAttempts - 1);
          console.log(`[Deepgram] Auto-reconnecting in ${delay}ms (attempt ${this.reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS})`);
          setTimeout(() => {
            if (!this.intentionallyClosed) {
              this._connect().then(() => {
                console.log('[Deepgram] Auto-reconnect successful');
              }).catch((err) => {
                console.warn('[Deepgram] Auto-reconnect failed:', err.message);
                if (this.reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
                  this.callbacks.onError('Speech service disconnected. Please try again.');
                  this.callbacks.onClose();
                }
              });
            }
          }, delay);
        } else {
          this.callbacks.onClose();
        }
      };
    });
  }

  /** Send raw PCM audio (base64-encoded) to Deepgram. */
  send(base64Audio: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

    // Decode base64 to binary and send as ArrayBuffer
    const binary = atob(base64Audio);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    this.ws.send(bytes.buffer);
  }

  /** Close the connection intentionally. Sends empty buffer as finalize signal first. */
  close() {
    this.intentionallyClosed = true;
    this.stopKeepalive();
    if (!this.ws) return;
    try {
      if (this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(new ArrayBuffer(0));
      }
      this.ws.close();
    } catch {
      // Ignore close errors
    }
    this.ws = null;
  }

  get isOpen() {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  // ── Keepalive ──────────────────────────────────────────────────────

  private startKeepalive() {
    this.stopKeepalive();
    this.keepaliveTimer = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        try {
          // Deepgram expects a JSON keepalive message
          this.ws.send(JSON.stringify({ type: 'KeepAlive' }));
        } catch {
          // Connection probably dropped — onclose will handle reconnect
        }
      }
    }, KEEPALIVE_INTERVAL);
  }

  private stopKeepalive() {
    if (this.keepaliveTimer) {
      clearInterval(this.keepaliveTimer);
      this.keepaliveTimer = null;
    }
  }
}
