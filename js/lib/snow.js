import { reduced } from "./util.js";

export function startSnow(canvas) {
  if (reduced) return;
  const ctx = canvas.getContext("2d");
  let flakes = [];
  const init = () => {
    const dpr = devicePixelRatio || 1;
    canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
    flakes = Array.from({ length: Math.min(90, innerWidth / 12 | 0) }, () => ({
      x: Math.random() * canvas.width, y: Math.random() * canvas.height,
      r: (Math.random() * 1.8 + 0.6) * dpr, v: (Math.random() * 0.5 + 0.25) * dpr, w: Math.random() * 6,
    }));
  };
  const tick = () => {
    const dpr = devicePixelRatio || 1;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "rgba(238,242,251,.75)";
    for (const f of flakes) {
      f.y += f.v; f.w += 0.01; f.x += Math.sin(f.w) * 0.3 * dpr;
      if (f.y > canvas.height) { f.y = -5; f.x = Math.random() * canvas.width; }
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill();
    }
    requestAnimationFrame(tick);
  };
  init(); tick();
  addEventListener("resize", init);
}
