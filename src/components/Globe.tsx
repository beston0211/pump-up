import { useEffect, useRef, type ReactNode } from "react";
import { geoDistance, geoGraticule10, geoOrthographic, geoPath, type GeoPermissibleObjects } from "d3-geo";
import landData from "../data/land.json";
import Icon from "./Icon";

/**
 * A globe you can drag, zoom and tap. Drawn on a canvas from bundled coastlines, so it works offline.
 * Points are coloured by where a clinic is in the call cycle, never by its numbers.
 */
export interface GlobePoint { id: string; label: string; lat: number; lon: number; tone: "blue" | "amber" | "grey" | "green" | "ink" | "hollow"; n?: number; /** Dot radius in CSS px. Leave out for the usual size. */ r?: number }
const TONE = { blue: "#2a75f3", amber: "#f5a50c", grey: "#9aa5b1", green: "#22a55b", ink: "#9aa5b1", hollow: "#ffffff" };
const land = landData as unknown as GeoPermissibleObjects;
const HOME = { lon: 133, lat: -22, zoom: 0.46 };
const STATES: [string, number, number][] = [["WA", 121.5, -26], ["NT", 133.4, -19.8], ["QLD", 144.2, -22.8], ["SA", 135, -29.8], ["NSW", 146.5, -32.3]];
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export default function Globe({ points, selected, onSelect, children, label: ariaLabel, hideKey }: { points: GlobePoint[]; selected: string | null; onSelect: (id: string) => void; children?: ReactNode; label?: string; hideKey?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const live = useRef({ points, selected, onSelect });
  live.current = { points, selected, onSelect };
  const api = useRef<{ fly: (lon: number, lat: number, zoom: number, ms?: number) => void; zoomBy: (k: number) => void; zoom: () => number }>({ fly: () => {}, zoomBy: () => {}, zoom: () => 1 });

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const view = calm ? { ...HOME } : { lon: 10, lat: 18, zoom: 0.3 };
    let w = 0, h = 0, dpr = 1, raf = 0, hover: string | null = null;
    let flight: { from: typeof view; dl: number; lat: number; zoom: number; t0: number; ms: number } | null = null;
    let hits: { id: string; x: number; y: number }[] = [];
    const projection = geoOrthographic().clipAngle(90).precision(0.4);
    const path = geoPath(projection, ctx);
    const graticule = geoGraticule10();
    const sphere = { type: "Sphere" } as GeoPermissibleObjects;

    const fly = (lon: number, lat: number, zoom: number, ms = 900) => {
      if (calm) return void Object.assign(view, { lon, lat, zoom });
      flight = { from: { ...view }, dl: ((lon - view.lon + 540) % 360) - 180, lat, zoom, t0: performance.now(), ms };
    };
    api.current = { fly, zoomBy: (k) => fly(view.lon, view.lat, clamp(view.zoom * k, 0.44, 7), 350), zoom: () => view.zoom };

    function label(text: string, x: number, y: number) {
      ctx.font = "700 13px 'Archivo Variable', system-ui, sans-serif";
      const tw = ctx.measureText(text).width + 18;
      const bx = clamp(x - tw / 2, 6, w - tw - 6), by = y - 30;
      ctx.beginPath();
      ctx.roundRect(bx, by, tw, 24, 9);
      ctx.fillStyle = "#fff";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#d5dde6";
      ctx.stroke();
      ctx.fillStyle = "#25303d";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(text, bx + 9, by + 12.5);
    }

    function draw(now: number) {
      raf = requestAnimationFrame(draw);
      if (!w) return;
      if (flight) {
        const t = Math.min(1, (now - flight.t0) / flight.ms), e = ease(t);
        view.lon = flight.from.lon + flight.dl * e;
        view.lat = flight.from.lat + (flight.lat - flight.from.lat) * e;
        view.zoom = flight.from.zoom * Math.pow(flight.zoom / flight.from.zoom, e);
        if (t === 1) flight = null;
      }
      const R = Math.min(w, h) * view.zoom, cx = w / 2, cy = h / 2;
      projection.translate([cx, cy]).scale(R).rotate([-view.lon, -view.lat]);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // A soft shadow under the ball, then the sea with a highlight so it reads as a sphere.
      if (view.zoom < 0.6) {
        ctx.beginPath(); ctx.ellipse(cx, cy + R * 1.06, R * 0.62, R * 0.07, 0, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(40,80,130,0.13)"; ctx.fill();
      }
      const sea = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.05, cx, cy, R);
      sea.addColorStop(0, "#eaf5ff");
      sea.addColorStop(1, "#b9daff");
      ctx.beginPath(); path(sphere); ctx.fillStyle = sea; ctx.fill();
      ctx.beginPath(); path(graticule); ctx.strokeStyle = "rgba(255,255,255,0.65)"; ctx.lineWidth = 1; ctx.stroke();
      ctx.beginPath(); path(land); ctx.fillStyle = "#d6f3de"; ctx.fill();
      ctx.strokeStyle = "#8fd3a6"; ctx.lineWidth = 1.5; ctx.lineJoin = "round"; ctx.stroke();
      // Darken towards the edge, so the ball has depth.
      const limb = ctx.createRadialGradient(cx - R * 0.25, cy - R * 0.3, R * 0.55, cx, cy, R);
      limb.addColorStop(0, "rgba(30,70,130,0)");
      limb.addColorStop(1, "rgba(30,70,130,0.22)");
      ctx.beginPath(); path(sphere); ctx.fillStyle = limb; ctx.fill();
      ctx.strokeStyle = "#8db9f5"; ctx.lineWidth = 2.5; ctx.stroke();

      const centre: [number, number] = [view.lon, view.lat];
      const seen = (lon: number, lat: number) => geoDistance([lon, lat], centre) < Math.PI / 2 - 0.08;
      if (view.zoom > 0.9) {
        ctx.font = `800 ${clamp(11 * view.zoom, 12, 22)}px 'Archivo Variable', system-ui, sans-serif`;
        ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "rgba(34,120,70,0.28)";
        for (const [name, lon, lat] of STATES) {
          if (!seen(lon, lat)) continue;
          const xy = projection([lon, lat]);
          if (xy) ctx.fillText(name, xy[0], xy[1]);
        }
      }

      // Clinics. Plain dots first, today's numbered calls next, the selected one on top.
      const { points, selected } = live.current;
      const rank = (p: GlobePoint) => (p.id === selected ? 2 : p.n ? 1 : 0);
      const pulse = calm ? 0.5 : (Math.sin(now / 320) + 1) / 2;
      hits = [];
      let tip: { text: string; x: number; y: number } | null = null;
      // Sized dots: bigger ones first, so small ones sit on top and stay tappable.
      for (const p of [...points].sort((a, b) => rank(a) - rank(b) || (b.r ?? 0) - (a.r ?? 0))) {
        if (!seen(p.lon, p.lat)) continue;
        const xy = projection([p.lon, p.lat]);
        if (!xy) continue;
        const [x, y] = xy, sel = p.id === selected, near = view.zoom > 0.9;
        const sized = p.r != null;
        const r = sized ? p.r! * (near ? 1 : 0.6) + (p.id === hover ? 1.5 : 0) : !near ? (sel ? 8 : p.n ? 5.5 : p.id === hover ? 5.5 : 4) : sel ? 14 : p.n ? 11 : p.id === hover ? 9 : 7;
        const halo = p.tone === "hollow" || p.tone === "ink" ? "#677381" : TONE[p.tone];
        if (sel) {
          ctx.beginPath(); ctx.arc(x, y, r + 6 + pulse * 8, 0, Math.PI * 2);
          ctx.fillStyle = halo + "33"; ctx.fill();
        }
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = sized && p.tone !== "hollow" ? TONE[p.tone] + "d9" : TONE[p.tone]; ctx.fill();
        if (p.tone === "hollow") { ctx.lineWidth = 2; ctx.strokeStyle = "#9aa5b1"; }
        else if (sized) { ctx.lineWidth = sel ? 3.5 : 2; ctx.strokeStyle = sel ? "#25303d" : "#fff"; }
        else { ctx.lineWidth = near ? (sel ? 3.5 : 2.5) : 1.5; ctx.strokeStyle = "#fff"; }
        ctx.stroke();
        if (p.n && near && !sized) {
          ctx.font = `800 ${sel ? 14 : 12}px 'Archivo Variable', system-ui, sans-serif`;
          ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#fff";
          ctx.fillText(String(p.n), x, y + 0.5);
        }
        hits.push({ id: p.id, x, y });
        if (sel && !tip) tip = { text: p.label, x, y: y - r + 4 };
        if (p.id === hover) tip = { text: p.label, x, y: y - r + 4 };
      }
      if (tip) label(tip.text, tip.x, tip.y);
    }

    const size = () => {
      const b = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = b.width; h = b.height;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    };
    const ro = new ResizeObserver(size);
    ro.observe(canvas);
    size();

    const at = (e: PointerEvent | WheelEvent) => {
      const b = canvas.getBoundingClientRect();
      return { x: e.clientX - b.left, y: e.clientY - b.top };
    };
    const hit = (x: number, y: number) => {
      let best: string | null = null, d = 22 * 22;
      for (const p of hits) {
        const q = (p.x - x) ** 2 + (p.y - y) ** 2;
        if (q < d) { d = q; best = p.id; }
      }
      return best;
    };
    const down = new Map<number, { x: number; y: number }>();
    let moved = 0, pinch = 0;
    const onDown = (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId);
      down.set(e.pointerId, at(e));
      moved = 0; flight = null;
      if (down.size === 2) { const [a, b] = [...down.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
    };
    const onMove = (e: PointerEvent) => {
      const p = at(e), last = down.get(e.pointerId);
      if (!last) {
        hover = hit(p.x, p.y);
        canvas.style.cursor = hover ? "pointer" : "grab";
        return;
      }
      down.set(e.pointerId, p);
      if (down.size === 2) {
        const [a, b] = [...down.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) view.zoom = clamp((view.zoom * d) / pinch, 0.44, 7);
        pinch = d; moved = 99;
        return;
      }
      const k = 180 / Math.PI / (Math.min(w, h) * view.zoom);
      view.lon -= (p.x - last.x) * k;
      view.lat = clamp(view.lat + (p.y - last.y) * k, -85, 85);
      moved += Math.abs(p.x - last.x) + Math.abs(p.y - last.y);
      canvas.style.cursor = "grabbing";
    };
    const onUp = (e: PointerEvent) => {
      const p = at(e), was = down.delete(e.pointerId);
      pinch = 0;
      canvas.style.cursor = "grab";
      if (was && moved < 6) { const id = hit(p.x, p.y); if (id) live.current.onSelect(id); }
    };
    const onLeave = () => { hover = null; };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      flight = null;
      view.zoom = clamp(view.zoom * Math.exp(-e.deltaY * 0.0016), 0.44, 7);
    };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("wheel", onWheel, { passive: false });

    // Arrive: spin in from the far side of the world and settle over Australia.
    if (!calm) fly(HOME.lon, HOME.lat, HOME.zoom, 1900);
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("wheel", onWheel);
    };
  }, []);

  // When the selection changes (not on first load), fly to that clinic.
  const prev = useRef(selected);
  useEffect(() => {
    if (prev.current === selected) return;
    prev.current = selected;
    const p = points.find((x) => x.id === selected);
    if (p) api.current.fly(p.lon, p.lat, Math.max(api.current.zoom(), 1.5));
  }, [selected]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="globe">
      <canvas ref={ref} aria-label={ariaLabel ?? "Globe of clinics. Drag to turn, scroll or pinch to zoom, tap a clinic to select it."} />
      <div className="globe-key" hidden={hideKey}>
        <span><i style={{ background: TONE.blue }} />To call</span>
        <span><i style={{ background: TONE.amber }} />Call back</span>
        <span><i style={{ background: TONE.green }} />Called</span>
      </div>
      <div className="globe-zoom">
        <button onClick={() => api.current.zoomBy(1.6)} aria-label="Zoom in"><Icon name="plus" size={18} /></button>
        <button onClick={() => api.current.zoomBy(1 / 1.6)} aria-label="Zoom out"><Icon name="minus" size={18} /></button>
        <button onClick={() => api.current.fly(HOME.lon, HOME.lat, HOME.zoom)} aria-label="Show all clinics"><Icon name="pin" size={18} /></button>
      </div>
      {children}
    </div>
  );
}
