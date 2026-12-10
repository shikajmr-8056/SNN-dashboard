import { useEffect, useRef, useState } from "react";
import { CATEGORY_META } from "@/sonar/categories";
import { DEFAULT_HARDWARE } from "@/sonar/hardware";
import { SonarScene, type ViewName } from "@/sonar/scene/SonarScene";
import { initStore, setPanelsHidden, shutdownStore, updateSettings, useSonar } from "@/sonar/store";
import { AlertNotice, AlertsPanel, EventLabelContent, EventPanel, HardwarePanel, MetricsPanel, SpectrumPanel, Terminal } from "./Panels";

const VIEW_BUTTONS: { id: ViewName; label: string }[] = [
  { id: "perspective", label: "PERSPECTIVE" },
  { id: "top", label: "TOP" },
  { id: "iso", label: "ISOMETRIC" },
];
const SIDE_INSET_PX = 320;

export default function SonarApp() {
  const canvasHost = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLDivElement>(null);
  const scene = useRef<SonarScene | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [view, setView] = useState<ViewName>("perspective");
  const link = useSonar((s) => s.link);
  const hasData = useSonar((s) => s.hasTelemetry || s.detection !== null);
  const hidden = useSonar((s) => s.panelsHidden);
  const idleMotion = useSonar((s) => s.settings.idleMotion);
  const showHistory = useSonar((s) => s.settings.showHistory);
  const category = useSonar((s) => s.detection?.category ?? null);

  useEffect(() => {
    if (!canvasHost.current) return;
    initStore();
    const s = new SonarScene(canvasHost.current, label.current, DEFAULT_HARDWARE);
    scene.current = s;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(tick);
      s.dispose();
      scene.current = null;
      shutdownStore();
    };
  }, []);

  useEffect(() => scene.current?.setIdleMotion(idleMotion), [idleMotion]);
  useEffect(() => scene.current?.setShowHistory(showHistory), [showHistory]);
  useEffect(() => scene.current?.setLabelInset(hidden ? 0 : SIDE_INSET_PX), [hidden]);

  const goTo = (v: ViewName) => {
    setView(v);
    scene.current?.setView(v);
  };
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen().catch(() => undefined);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === "h") setPanelsHidden(!hidden);
      if (k === "f") toggleFullscreen();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hidden]);

  const status =
    link === "sim" ? { dot: "dot-sim", text: "SIMULATION — SYNTHETIC DATA, NOT HARDWARE" }
    : link === "live" ? (hasData ? { dot: "dot-live", text: "LIVE MONITORING" } : { dot: "dot-off", text: "LINK OPEN — AWAITING DATA" })
    : link === "connecting" ? { dot: "dot-off", text: "CONNECTING TO BACKEND" }
    : { dot: "dot-off", text: "OFFLINE — NO DATA LINK" };
  const stateLine = category === null ? "CLASSIFICATION UNAVAILABLE" : category === "silence" ? "MONITORING — NO SIGNIFICANT ACOUSTIC EVENT" : CATEGORY_META[category].headline;

  return (
    <main className="sonar-root">
      <div className="sonar-bg" />
      <div className="sonar-grid" />
      <div ref={canvasHost} className="sonar-canvas" aria-label="3D view of the microphone array and acoustic field" />

      <div className="sonar-ui">
        <header className="hdr">
          <h1 className="hdr-name">SONAR</h1>
          <div>NEUROMORPHIC ACOUSTIC INTELLIGENCE</div>
          <div className="hdr-status">
            <span className={`dot ${status.dot}`} />
            {status.text} · TIME: {new Date(now).toLocaleTimeString("en-GB")}
          </div>
        </header>

        <div className="scanner-frame" aria-hidden>
          <i className="tl" /><i className="tr" /><i className="bl" /><i className="br" />
          {link !== "offline" && <div className="scanner-line" />}
          <div className="scanner-id">ARRAY: {DEFAULT_HARDWARE.mics.length}× INMP441 / PICO 2 W</div>
          <div className="scanner-id-right">{DEFAULT_HARDWARE.illustrative ? "GEOMETRY: ILLUSTRATIVE" : "GEOMETRY: MEASURED"}</div>
        </div>

        <div ref={label} className="event-label"><EventLabelContent /></div>
        <AlertNotice now={now} />

        <div className={`col col-left ${hidden ? "hidden-col" : ""}`} inert={hidden}>
          <EventPanel />
          <HardwarePanel />
          <Terminal />
        </div>
        <div className={`col col-right ${hidden ? "hidden-col" : ""}`} inert={hidden}>
          <MetricsPanel />
          <SpectrumPanel />
          <AlertsPanel />
        </div>

        <nav className="dock" aria-label="View controls">
          {VIEW_BUTTONS.map((b) => (
            <button type="button" key={b.id} className={`btn ${view === b.id ? "on" : ""}`} aria-pressed={view === b.id} onClick={() => goTo(b.id)}>{b.label}</button>
          ))}
          <button type="button" className="btn" onClick={() => goTo("perspective")}>RESET</button>
          <span className="sep" />
          <button type="button" className={`btn ${idleMotion ? "on" : ""}`} aria-pressed={idleMotion} onClick={() => updateSettings({ idleMotion: !idleMotion })}>IDLE MOTION</button>
          <button type="button" className={`btn ${showHistory ? "on" : ""}`} aria-pressed={showHistory} onClick={() => updateSettings({ showHistory: !showHistory })}>DIR. HISTORY</button>
          <span className="sep" />
          <button type="button" className={`btn ${hidden ? "on" : ""}`} aria-pressed={hidden} onClick={() => setPanelsHidden(!hidden)}>{hidden ? "SHOW PANELS" : "HIDE PANELS"}</button>
          <button type="button" className="btn" onClick={toggleFullscreen}>FULLSCREEN</button>
        </nav>
        <div className="sr-only" role="status">{stateLine}</div>
      </div>

      <div className="boot" aria-hidden><span />INITIALIZING SCANNER</div>
    </main>
  );
}
