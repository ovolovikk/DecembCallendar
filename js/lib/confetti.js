import { reduced } from "./util.js";

export function confetti() {
  if (reduced) return;
  const cc = document.getElementById("confetti");
  const cx = cc.getContext("2d");
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  cc.width = innerWidth * dpr; cc.height = innerHeight * dpr;
  const cols = ["#e3b24d", "#f6dc98", "#b32f3a", "#eef2fb", "#2a6157"];
  const ps = Array.from({ length: 140 }, () => ({
    x: cc.width / 2, y: cc.height * 0.35,
    vx: (Math.random() - 0.5) * 16 * dpr, vy: (Math.random() * -14 - 4) * dpr,
    s: (Math.random() * 6 + 4) * dpr, c: cols[Math.random() * cols.length | 0], a: Math.random() * 6, va: (Math.random() - 0.5) * 0.3,
  }));
  let t = 0;
  const tick = () => {
    cx.clearRect(0, 0, cc.width, cc.height);
    for (const p of ps) {
      p.vy += 0.45 * dpr; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += p.va;
      cx.save(); cx.translate(p.x, p.y); cx.rotate(p.a); cx.fillStyle = p.c; cx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); cx.restore();
    }
    if (++t < 150) requestAnimationFrame(tick); else cx.clearRect(0, 0, cc.width, cc.height);
  };
  tick();
}
