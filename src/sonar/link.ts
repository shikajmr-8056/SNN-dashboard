/**
 * Transport-agnostic data link. The app only needs parsed JSON messages (see types.ts), so the
 * physical route (WebSocket, Web Serial, HTTP stream, ...) is an adapter chosen at integration time.
 * To add one: implement DataSource and register it in TRANSPORTS.
 */
export type LinkPhase = "connecting" | "open" | "closed";

export interface LinkHandlers {
  onMessage: (raw: unknown) => void;
  onPhase: (phase: LinkPhase, detail?: string) => void;
}

export interface DataSource {
  start(handlers: LinkHandlers): void;
  stop(): void;
}

export interface Transport {
  id: string;
  label: string;
  addressHint: string;
  create(address: string): DataSource;
}

/** Newline-free JSON text frames over a WebSocket, with automatic reconnect. */
class WebSocketSource implements DataSource {
  private ws: WebSocket | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private stopped = false;
  constructor(private url: string) {}

  start(h: LinkHandlers): void {
    this.stopped = false;
    const open = () => {
      if (this.stopped) return;
      h.onPhase("connecting");
      let ws: WebSocket;
      try {
        ws = new WebSocket(this.url);
      } catch {
        h.onPhase("closed", "INVALID ADDRESS");
        return;
      }
      this.ws = ws;
      ws.onopen = () => h.onPhase("open");
      ws.onmessage = (e) => {
        if (typeof e.data !== "string") return;
        try {
          h.onMessage(JSON.parse(e.data));
        } catch {
          /* malformed frame: ignored, never invented */
        }
      };
      ws.onclose = () => {
        if (this.stopped) return;
        h.onPhase("closed", "RETRYING");
        this.timer = setTimeout(open, 2000);
      };
    };
    open();
  }

  stop(): void {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
    }
    this.ws = null;
  }
}

export const TRANSPORTS: Transport[] = [
  {
    id: "websocket",
    label: "WEBSOCKET",
    addressHint: "ws://localhost:8765",
    create: (address) => new WebSocketSource(address),
  },
];
