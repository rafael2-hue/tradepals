import {
  Content,
  GoogleGenAI,
  LiveCallbacks,
  LiveClientToolResponse,
  LiveConnectConfig,
  LiveServerContent,
  LiveServerMessage,
  LiveServerToolCall,
  LiveServerToolCallCancellation,
  Part,
  Session,
} from '@google/genai';

import { EventEmitter } from 'eventemitter3';


export interface LiveClientEventTypes {
  audio: (base64: string) => void;
  close: (event: CloseEvent) => void;
  content: (data: LiveServerContent) => void;
  error: (error: ErrorEvent) => void;
  interrupted: () => void;
  log: (log: { date: Date; type: string; message: unknown }) => void;
  open: () => void;
  setupcomplete: () => void;
  toolcall: (toolCall: LiveServerToolCall) => void;
  toolcallcancellation: (
    toolcallCancellation: LiveServerToolCallCancellation,
  ) => void;
  turncomplete: () => void;
}

export class GenAILiveClient extends EventEmitter<LiveClientEventTypes> {
  protected client: GoogleGenAI;

  private _status: 'connected' | 'disconnected' | 'connecting' = 'disconnected';
  public get status() {
    return this._status;
  }

  private _session: Session | null = null;
  public get session() {
    return this._session;
  }

  private _model: string | null = null;
  public get model() {
    return this._model;
  }

  protected config: LiveConnectConfig | null = null;

  public getConfig() {
    return { ...this.config };
  }

  constructor(apiKey: string) {
    super();
    this.client = new GoogleGenAI({ apiKey });
    this.send = this.send.bind(this);
    this.onopen = this.onopen.bind(this);
    this.onerror = this.onerror.bind(this);
    this.onclose = this.onclose.bind(this);
    this.onmessage = this.onmessage.bind(this);
  }

  protected log(type: string, message: unknown) {
    this.emit('log', { date: new Date(), type, message });
  }

  async connect(model: string, config: LiveConnectConfig): Promise<boolean> {
    if (this._status === 'connected' || this._status === 'connecting') {
      return false;
    }

    this._status = 'connecting';
    this.config = config;
    this._model = model;

    const callbacks: LiveCallbacks = {
      onopen: this.onopen,
      onmessage: this.onmessage,
      onerror: this.onerror,
      onclose: this.onclose,
    };

    try {
      this._session = await this.client.live.connect({
        model,
        config,
        callbacks,
      });
    } catch (e: any) {
      const msg = e?.message || e?.toString?.() || String(e);
      console.error('[GenAI Live] Connection error:', msg);
      this._status = 'disconnected';
      throw new Error(msg);
    }

    this._status = 'connected';
    return true;
  }

  public disconnect() {
    if (!this.session) {
      return false;
    }
    this.session?.close();
    this._session = null;
    this._status = 'disconnected';
    this.log('client.close', 'Disconnected');
    return true;
  }

  protected onopen() {
    this.log('client.open', 'Connected');
    this.emit('open');
  }

  protected onerror(e: ErrorEvent) {
    this.log('server.error', e.message);
    this.emit('error', e);
  }

  protected onclose(e: CloseEvent) {
    this._status = 'disconnected';
    this._session = null;
    this.log(
      'server.close',
      `disconnected ${e.reason ? `with reason: ${e.reason}` : ''}`,
    );
    this.emit('close', e);
  }

  protected async onmessage(message: LiveServerMessage) {
    if (message.setupComplete) {
      this.log('server.send', 'setupComplete');
      this.emit('setupcomplete');
      return;
    }
    if (message.toolCall) {
      this.log('server.toolCall', message);
      this.emit('toolcall', message.toolCall);
      return;
    }
    if (message.toolCallCancellation) {
      this.log('server.toolCallCancellation', message);
      this.emit('toolcallcancellation', message.toolCallCancellation);
      return;
    }

    if (message.serverContent) {
      const { serverContent } = message;
      if ('interrupted' in serverContent) {
        this.log('server.content', 'interrupted');
        this.emit('interrupted');
        return;
      }
      if ('turnComplete' in serverContent) {
        this.log('server.content', 'turnComplete');
        this.emit('turncomplete');
      }

      if ('modelTurn' in serverContent) {
        let parts: Part[] = serverContent.modelTurn?.parts || [];

        // Extract audio parts
        const audioParts = parts.filter(
          (p) =>
            p.inlineData && p.inlineData.mimeType?.startsWith('audio/pcm'),
        );
        const base64s = audioParts.map((p) => p.inlineData?.data);

        // Filter out audio parts from the rest
        const otherParts = parts.filter((p) => !audioParts.includes(p));

        base64s.forEach((b64) => {
          if (b64) {
            this.emit('audio', b64);
            this.log('server.audio', `base64 (${b64.length})`);
          }
        });
        if (!otherParts.length) {
          return;
        }

        parts = otherParts;
        const content: { modelTurn: Content } = { modelTurn: { parts } };
        this.emit('content', content);
        this.log('server.content', message);
      }
    } else {
      console.log('received unmatched message', message);
    }
  }

  /**
   * Send realtime input - base64 chunks of audio/pcm and/or image/jpeg
   */
  sendRealtimeInput(chunks: Array<{ mimeType: string; data: string }>) {
    let hasAudio = false;
    let hasVideo = false;
    for (const ch of chunks) {
      this.session?.sendRealtimeInput({ media: ch });
      if (ch.mimeType.includes('audio')) {
        hasAudio = true;
      }
      if (ch.mimeType.includes('image')) {
        hasVideo = true;
      }
      if (hasAudio && hasVideo) {
        break;
      }
    }
    const message =
      hasAudio && hasVideo
        ? 'audio + video'
        : hasAudio
          ? 'audio'
          : hasVideo
            ? 'video'
            : 'unknown';
    this.log('client.realtimeInput', message);
  }

  /**
   * Send a response to a function call
   */
  sendToolResponse(toolResponse: LiveClientToolResponse) {
    if (
      toolResponse.functionResponses &&
      toolResponse.functionResponses.length
    ) {
      this.session?.sendToolResponse({
        functionResponses: toolResponse.functionResponses,
      });
      this.log('client.toolResponse', toolResponse);
    }
  }

  /**
   * Send normal content parts such as { text }
   */
  send(parts: Part | Part[], turnComplete: boolean = true) {
    const partsArray = Array.isArray(parts) ? parts : [parts];
    const content: Content = { parts: partsArray, role: 'user' };
    this.session?.sendClientContent({ turns: content, turnComplete });
    this.log('client.send', { turns: [content], turnComplete });
  }
}
