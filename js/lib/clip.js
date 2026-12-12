// A passage of our own video: plays only [start, end] (+1 s margin), "Plus lent" at 0.75×.
// time: "0:07–0:20" (or "0:07-0:20"). Used by gaps, order and compare ("Revoir ce passage").
import { el, esc } from "./util.js";

const secs = t => { const [m, s] = String(t).trim().split(":").map(Number); return (m || 0) * 60 + (s || 0); };
export const range = time => { const [a, b] = String(time).split(/[–-]/).map(secs); return [a, b || Infinity]; };

export function clipBox(api, src, time, { label = "▶ Écouter ce passage", slow = false } = {}) {
  const [a, b] = range(time);
  const box = el("div", "replay clip");
  box.innerHTML = `<span class="tc">⏱ ${esc(time)}</span>`;
  let vid = null;
  const play = rate => {
    if (!vid) {
      const v = el("div", "video");
      vid = el("video");
      Object.assign(vid, { src: api.asset(src), controls: true, playsInline: true, preload: "auto", title: "Extrait de la vidéo" });
      vid.addEventListener("timeupdate", () => { if (vid.currentTime >= b + 1) vid.pause(); });
      v.appendChild(vid); box.appendChild(v);
    }
    const go = () => { vid.currentTime = Math.max(0, a - 0.5); vid.playbackRate = rate; vid.play().catch(() => {}); };
    if (vid.readyState >= 1) go(); else vid.addEventListener("loadedmetadata", go, { once: true });
  };
  const btn = (text, rate) => { const x = el("button", "btn ghost", text); x.type = "button"; x.onclick = () => play(rate); return x; };
  box.appendChild(btn(label, 1));
  if (slow) box.appendChild(btn("🐢 Plus lent", 0.75));
  return box;
}

/** The whole video, always available above a task. */
export function videoPanel(api, act) {
  const d = el("details", "reread vid");
  d.open = true;
  d.innerHTML = `<summary>${esc(act.videoLabel || "La vidéo")}</summary><div class="video"><video src="${esc(api.asset(act.src))}" ${act.poster ? `poster="${esc(api.asset(act.poster))}"` : ""} controls playsinline preload="metadata" title="${esc(act.videoTitle || "Vidéo")}"></video></div>`;
  return d;
}
