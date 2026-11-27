import { reduced } from "./util.js";

// Background snow. Drawn at 1× resolution (soft dots don't need retina) and paused
// while a task is open or the tab is hidden, to save battery on phones.
let paused = false;
export const pauseSnow = v => { paused = v; };

export function startSnow(canvas) {
  if (reduced) return;
  const ctx = canvas.getContext("2d");
  let flakes = [], running = false;
  const init = () => {
    canvas.width = innerWidth; canvas.height = innerHeight;
    flakes = Array.from({ length: Math.min(90, innerWidth / 12 | 0) }, () => ({
      x: Math.random() * canvas.width, y: Math.random() * canvas.height,
      r: Math.random() * 1.8 + 0.6, v: Math.random() * 0.5 + 0.25, w: Math.random() * 6,
    }));
  };
  const tick = () => {
    if (paused || document.hidden) { running = false; return; }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "rgba(238,242,251,.75)";
    for (const f of flakes) {
      f.y += f.v; f.w += 0.01; f.x += Math.sin(f.w) * 0.3;
      if (f.y > canvas.height) { f.y = -5; f.x = Math.random() * canvas.width; }
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill();
    }
    requestAnimationFrame(tick);
  };
  const run = () => { if (!running && !paused && !document.hidden) { running = true; requestAnimationFrame(tick); } };
  init(); run();
  addEventListener("resize", init);
  document.addEventListener("visibilitychange", run);
  setInterval(run, 500); // resumes after pauseSnow(false)
}
