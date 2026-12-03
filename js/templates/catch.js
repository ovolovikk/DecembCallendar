// Catch: words fall like snowflakes from the clouds; tap the ones you heard in the video, let the others fall.
// Every word is one graded item: a heard word caught on its first fall, or a foreign word left alone, is right.
// A heard word that falls uncaught comes back later. Moves with JS so it also works with reduced motion.
import { el, esc, shuffle } from "../lib/util.js";

// Christmas market drawn at the bottom of the sky: wooden chalets with lit stalls, garlands, snowy firs.
// One 440×140 tile repeated along the bottom, so it is never cropped on wide screens.
const MARKET_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="440" height="140" viewBox="0 0 440 140">
  <defs>
    <filter id="bloom" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2"/></filter>
    <linearGradient id="stall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2c2"/><stop offset="1" stop-color="#f3a441"/></linearGradient>
    <radialGradient id="pool"><stop offset="0" stop-color="#ffd77a" stop-opacity=".75"/><stop offset="1" stop-color="#ffd77a" stop-opacity="0"/></radialGradient>
    <pattern id="awn" width="10" height="8" patternUnits="userSpaceOnUse"><rect width="5" height="8" fill="#c8323c"/><rect x="5" width="5" height="8" fill="#fff6e6"/></pattern>
    <symbol id="fir" viewBox="0 0 40 70" overflow="visible">
  <rect x="17" y="58" width="6" height="12" fill="#4a2c1a"/>
  <path d="M20 0 L36 26 H27 L40 46 H29 L42 62 H-2 L11 46 H0 L13 26 H4 Z" fill="#1d5a3c"/>
  <path d="M20 0 L36 26 H27 L40 46 H29 L42 62 H20 Z" fill="#174b32"/>
  <path d="M20 0 L28 13 L24 12 L20 15 L16 12 L12 13 Z M13 26 L20 22 L27 26 L22 27 L18 27 Z M11 46 L20 41 L29 46 L22 47 L17 47 Z" fill="#f4f8ff"/>
</symbol>
    <symbol id="chalet" viewBox="0 0 100 90" overflow="visible">
  <polygon points="10,34 50,9 90,34" fill="#a26838"/>
  <path d="M26 24 V34 M38 17 V34 M62 17 V34 M74 24 V34" stroke="#82502a" stroke-width="1.4"/>
  <circle cx="50" cy="23" r="6.5" fill="#2f6b3c"/><circle cx="50" cy="23" r="4" fill="#a26838"/>
  <path d="M47 28 l3 -2.5 l3 2.5 l-1 3 l-2 -2 l-2 2 Z" fill="#d8323f"/>
  <circle cx="46" cy="19" r="1" fill="#d8323f"/><circle cx="54" cy="20" r="1" fill="#ffd66b"/><circle cx="53" cy="27" r="1" fill="#d8323f"/>
  <rect x="10" y="34" width="80" height="56" fill="#8a5530"/>
  <path d="M10 82 H90 M10 86 H90" stroke="#6b3f21" stroke-width="1.2"/>
  <rect x="17" y="46" width="66" height="30" rx="2" fill="url(#stall)"/>
  <path d="M19 64 H81" stroke="#7a4524" stroke-width="1.6"/>
  <g fill="#9b4f22"><path d="M24 61 c-3 -3 -1 -6 1.5 -4 c2.5 -2 4.5 1 1.5 4 l-1.5 1.5 Z"/><path d="M33 61 c-3 -3 -1 -6 1.5 -4 c2.5 -2 4.5 1 1.5 4 l-1.5 1.5 Z"/></g>
  <rect x="44" y="55" width="3" height="8" rx="1" fill="#5b1f2a"/><rect x="49" y="53" width="3" height="10" rx="1" fill="#2d4f2a"/><rect x="54" y="56" width="3" height="7" rx="1" fill="#5b1f2a"/>
  <circle cx="66" cy="60" r="3" fill="#d8323f"/><circle cx="73" cy="59" r="3.4" fill="#e9b949"/><circle cx="79" cy="61" r="2.4" fill="#4aa3d8"/>
  <path d="M22 76 v-5 h6 v5 M30 76 v-7 h7 v7 M62 76 v-6 h8 v6 M72 76 v-4 h6 v4" fill="#c0743a"/>
  <rect x="13" y="76" width="74" height="5" rx="1" fill="#5e3419"/>
  <rect x="14" y="42" width="72" height="7" fill="url(#awn)"/>
  <path d="M14 49 q3 3.6 6 0 q3 3.6 6 0 q3 3.6 6 0 q3 3.6 6 0 q3 3.6 6 0 q3 3.6 6 0 q3 3.6 6 0 q3 3.6 6 0 q3 3.6 6 0 q3 3.6 6 0 q3 3.6 6 0 q3 3.6 6 0" fill="#c8323c"/>
  <polygon points="0,38 50,6 100,38 94,40 50,12.5 6,40" fill="#4a2615"/>
  <path d="M1 38 L50 6.5 L99 38" fill="none" stroke="#6b3a1f" stroke-width="1" stroke-dasharray="3 3"/>
  <path d="M-1 37 L50 3 L101 37 L97 38 q-1.5 4 -3 0 L74 23 q-1 3.5 -2.5 0 L50 8.5 L29 22 q-1 3.5 -2.5 0 L6 38 q-1.5 4 -3 0 Z" fill="#f4f8ff"/>
  <path d="M8 37 Q29.0 26.7 50 10" fill="none" stroke="#2a1a10" stroke-width=".8"/><path d="M50 10 Q71.0 26.7 92 37" fill="none" stroke="#2a1a10" stroke-width=".8"/><path d="M14 49 Q50.0 54.0 86 49" fill="none" stroke="#2a1a10" stroke-width=".8"/>
  <g filter="url(#bloom)"><circle cx="12.2" cy="34.9" r="5.5" fill="#ffd66b" opacity=".55"></circle><circle cx="20.6" cy="30.2" r="5.5" fill="#ff6b5e" opacity=".55"><animate attributeName="opacity" values="1;.25;1" dur="1.7s" begin="-0.3s" repeatCount="indefinite"/></circle><circle cx="29.0" cy="25.1" r="5.5" fill="#7fdcff" opacity=".55"></circle><circle cx="37.4" cy="19.4" r="5.5" fill="#9dff8a" opacity=".55"></circle><circle cx="45.8" cy="13.3" r="5.5" fill="#ffb4e6" opacity=".55"><animate attributeName="opacity" values="1;.25;1" dur="2.1s" begin="-0.1s" repeatCount="indefinite"/></circle><circle cx="54.2" cy="13.3" r="5.5" fill="#ffd66b" opacity=".55"></circle><circle cx="62.6" cy="19.4" r="5.5" fill="#ff6b5e" opacity=".55"></circle><circle cx="71.0" cy="25.1" r="5.5" fill="#7fdcff" opacity=".55"><animate attributeName="opacity" values="1;.25;1" dur="2.0s" begin="-0.7s" repeatCount="indefinite"/></circle><circle cx="79.4" cy="30.2" r="5.5" fill="#9dff8a" opacity=".55"></circle><circle cx="87.8" cy="34.9" r="5.5" fill="#ffb4e6" opacity=".55"></circle></g><circle cx="12.2" cy="34.9" r="2.1" fill="#ffd66b"/><circle cx="11.6" cy="34.3" r="0.7" fill="#fff"/><circle cx="20.6" cy="30.2" r="2.1" fill="#ff6b5e"/><circle cx="20.0" cy="29.6" r="0.7" fill="#fff"/><circle cx="29.0" cy="25.1" r="2.1" fill="#7fdcff"/><circle cx="28.4" cy="24.5" r="0.7" fill="#fff"/><circle cx="37.4" cy="19.4" r="2.1" fill="#9dff8a"/><circle cx="36.8" cy="18.8" r="0.7" fill="#fff"/><circle cx="45.8" cy="13.3" r="2.1" fill="#ffb4e6"/><circle cx="45.2" cy="12.7" r="0.7" fill="#fff"/><circle cx="54.2" cy="13.3" r="2.1" fill="#ffd66b"/><circle cx="53.6" cy="12.7" r="0.7" fill="#fff"/><circle cx="62.6" cy="19.4" r="2.1" fill="#ff6b5e"/><circle cx="62.0" cy="18.8" r="0.7" fill="#fff"/><circle cx="71.0" cy="25.1" r="2.1" fill="#7fdcff"/><circle cx="70.4" cy="24.5" r="0.7" fill="#fff"/><circle cx="79.4" cy="30.2" r="2.1" fill="#9dff8a"/><circle cx="78.8" cy="29.6" r="0.7" fill="#fff"/><circle cx="87.8" cy="34.9" r="2.1" fill="#ffb4e6"/><circle cx="87.2" cy="34.3" r="0.7" fill="#fff"/>
  <g filter="url(#bloom)"><circle cx="19.1" cy="49.7" r="4.4" fill="#ffd66b" opacity=".55"></circle><circle cx="29.4" cy="50.7" r="4.4" fill="#ff6b5e" opacity=".55"><animate attributeName="opacity" values="1;.25;1" dur="1.3s" begin="-1.0s" repeatCount="indefinite"/></circle><circle cx="39.7" cy="51.3" r="4.4" fill="#7fdcff" opacity=".55"></circle><circle cx="50.0" cy="51.5" r="4.4" fill="#9dff8a" opacity=".55"></circle><circle cx="60.3" cy="51.3" r="4.4" fill="#ffb4e6" opacity=".55"><animate attributeName="opacity" values="1;.25;1" dur="1.3s" begin="-0.9s" repeatCount="indefinite"/></circle><circle cx="70.6" cy="50.7" r="4.4" fill="#ffd66b" opacity=".55"></circle><circle cx="80.9" cy="49.7" r="4.4" fill="#ff6b5e" opacity=".55"></circle></g><circle cx="19.1" cy="49.7" r="1.7" fill="#ffd66b"/><circle cx="18.5" cy="49.1" r="0.6" fill="#fff"/><circle cx="29.4" cy="50.7" r="1.7" fill="#ff6b5e"/><circle cx="28.8" cy="50.1" r="0.6" fill="#fff"/><circle cx="39.7" cy="51.3" r="1.7" fill="#7fdcff"/><circle cx="39.1" cy="50.7" r="0.6" fill="#fff"/><circle cx="50.0" cy="51.5" r="1.7" fill="#9dff8a"/><circle cx="49.4" cy="50.9" r="0.6" fill="#fff"/><circle cx="60.3" cy="51.3" r="1.7" fill="#ffb4e6"/><circle cx="59.7" cy="50.7" r="0.6" fill="#fff"/><circle cx="70.6" cy="50.7" r="1.7" fill="#ffd66b"/><circle cx="70.0" cy="50.1" r="0.6" fill="#fff"/><circle cx="80.9" cy="49.7" r="1.7" fill="#ff6b5e"/><circle cx="80.3" cy="49.1" r="0.6" fill="#fff"/>
</symbol>
  </defs>
  <g opacity=".45"><use href="#fir" x="6" y="62" width="28" height="50"/><use href="#fir" x="128" y="52" width="32" height="58"/><use href="#fir" x="286" y="56" width="30" height="54"/><use href="#fir" x="400" y="60" width="28" height="52"/></g>
  <path d="M0 126 Q70 119 150 125 T300 123 T440 126 V140 H0 Z" fill="#eef3fb"/>
  <ellipse cx="56" cy="131" rx="46" ry="7" fill="url(#pool)"/><ellipse cx="208" cy="131" rx="56" ry="7" fill="url(#pool)"/><ellipse cx="346" cy="131" rx="44" ry="7" fill="url(#pool)"/>
  <use href="#chalet" x="10" y="50" width="92" height="83"/>
  <use href="#fir" x="102" y="70" width="32" height="62"/>
  <use href="#fir" x="266" y="56" width="38" height="74"/><g filter="url(#bloom)"><circle cx="279.3" cy="75.0" r="4.2" fill="#ffd66b" opacity=".55"></circle><circle cx="291.6" cy="78.8" r="4.2" fill="#ff6b5e" opacity=".55"><animate attributeName="opacity" values="1;.25;1" dur="1.3s" begin="-0.2s" repeatCount="indefinite"/></circle><circle cx="275.5" cy="90.2" r="4.2" fill="#7fdcff" opacity=".55"></circle><circle cx="293.6" cy="94.0" r="4.2" fill="#9dff8a" opacity=".55"></circle><circle cx="271.7" cy="107.3" r="4.2" fill="#ffb4e6" opacity=".55"><animate attributeName="opacity" values="1;.25;1" dur="1.8s" begin="-1.7s" repeatCount="indefinite"/></circle><circle cx="286.9" cy="103.5" r="4.2" fill="#ffd66b" opacity=".55"></circle><circle cx="298.3" cy="110.2" r="4.2" fill="#ff6b5e" opacity=".55"></circle></g><circle cx="279.3" cy="75.0" r="1.6" fill="#ffd66b"/><circle cx="278.7" cy="74.4" r="0.6" fill="#fff"/><circle cx="291.6" cy="78.8" r="1.6" fill="#ff6b5e"/><circle cx="291.0" cy="78.2" r="0.6" fill="#fff"/><circle cx="275.5" cy="90.2" r="1.6" fill="#7fdcff"/><circle cx="274.9" cy="89.6" r="0.6" fill="#fff"/><circle cx="293.6" cy="94.0" r="1.6" fill="#9dff8a"/><circle cx="292.9" cy="93.4" r="0.6" fill="#fff"/><circle cx="271.7" cy="107.3" r="1.6" fill="#ffb4e6"/><circle cx="271.1" cy="106.7" r="0.6" fill="#fff"/><circle cx="286.9" cy="103.5" r="1.6" fill="#ffd66b"/><circle cx="286.3" cy="102.9" r="0.6" fill="#fff"/><circle cx="298.3" cy="110.2" r="1.6" fill="#ff6b5e"/><circle cx="297.7" cy="109.6" r="0.6" fill="#fff"/><g filter="url(#bloom)"><circle cx="285.0" cy="54.0" r="7" fill="#ffd66b" opacity=".6"/></g><path transform="translate(285.0 54.0) scale(1.04)" d="M0 -6 L1.8 -1.8 L6 -1.8 L2.6 1 L3.8 5.4 L0 2.8 L-3.8 5.4 L-2.6 1 L-6 -1.8 L-1.8 -1.8 Z" fill="#ffd66b"/>
  <use href="#chalet" x="150" y="31" width="114" height="102"/>
  <use href="#chalet" x="302" y="52" width="90" height="81"/>
  <use href="#fir" x="394" y="66" width="36" height="66"/>
  <path d="M0 132 Q90 128 200 133 T440 132 V140 H0 Z" fill="#f7faff"/>
</svg>`;
const MARKET = `<div class="market" aria-hidden="true" style="background-image:url('data:image/svg+xml,${encodeURIComponent(MARKET_SVG).replace(/'/g, "%27")}')"></div>`;
// Background snow: decorative flakes drifting down behind the words.
const SNOW = () => `<div class="snow" aria-hidden="true">${Array.from({ length: 34 }, () => {
  const size = 3 + Math.random() * 5;
  return `<i style="left:${(Math.random() * 100).toFixed(1)}%;width:${size.toFixed(1)}px;height:${size.toFixed(1)}px;` +
    `animation-duration:${(6 + Math.random() * 8).toFixed(1)}s,${(2.5 + Math.random() * 3).toFixed(1)}s;animation-delay:-${(Math.random() * 14).toFixed(1)}s,-${(Math.random() * 3).toFixed(1)}s;opacity:${(.45 + Math.random() * .5).toFixed(2)}"></i>`;
}).join("")}</div>`;

export default function catchWords(body, act, api) {
  return new Promise(done => {
    const words = act.words.map(t => ({ t, good: true, tries: 0 }));
    const others = act.distractors.map(t => ({ t, good: false, tries: 0 }));
    let queue = shuffle([...words, ...others]);
    const left = new Set(words);
    const speed = act.speed || 55; // px per second
    let caught = 0;

    body.innerHTML = api.intro(act.intro);
    const sky = el("div", "sky");
    sky.innerHTML = `<div class="clouds" aria-hidden="true"><span>☁️</span><span>☁️</span><span>☁️</span><span>☁️</span></div>${MARKET}${SNOW()}`;
    const start = el("button", "btn gold sky-start", act.startLabel || "C'est parti !"); start.type = "button";
    sky.appendChild(start);
    const count = el("p", "small sky-count", `Mots attrapés : 0 / ${words.length}`);
    const bag = el("div", "sky-bag"); bag.setAttribute("aria-live", "polite");
    const ck = api.checker(body, { hint: act.hint });
    body.insertBefore(sky, ck.fb); body.insertBefore(count, ck.fb); body.insertBefore(bag, ck.fb);
    const nx = el("button", "btn gold", "Continuer"); nx.type = "button"; nx.hidden = true;
    ck.row.append(el("span", "spacer"), nx);
    nx.onclick = () => done();
    if (api.teacher) {
      const skip = el("button", "btn ghost", "Voir les mots"); skip.type = "button";
      skip.onclick = () => { stop(); [...left].forEach(w => { left.delete(w); add(w, false); }); end(); };
      ck.row.insertBefore(skip, nx.previousSibling);
    }

    const live = new Set();
    let raf = 0, last = 0, nextAt = 0, running = false;
    const lanes = [8, 30, 52, 74];
    let lane = 0;

    function add(w, first) {
      caught++;
      bag.appendChild(el("span", "chip", "❄ " + esc(w.t)));
      count.textContent = `Mots attrapés : ${caught} / ${words.length}`;
      api.item(first);
    }
    function spawn(now) {
      const w = queue.shift(); if (!w) return;
      const b = el("button", "flake", `<span>❄</span> ${esc(w.t)}`); b.type = "button";
      const x = lanes[lane++ % lanes.length] + Math.random() * 8;
      b.style.left = `min(${x}%, calc(100% - 10px - var(--w, 0px)))`;
      sky.appendChild(b);
      b.style.setProperty("--w", b.offsetWidth + "px");
      const f = { w, b, y: -10, phase: Math.random() * 6, born: now };
      live.add(f);
      b.onclick = () => tap(f);
    }
    function remove(f) { live.delete(f); f.b.remove(); }
    function tap(f) {
      if (!live.has(f)) return;
      if (f.w.good) {
        left.delete(f.w); api.say(f.w.t);
        f.b.classList.add("got"); live.delete(f);
        setTimeout(() => f.b.remove(), 350);
        add(f.w, f.w.tries === 0);
        ck.good(`✓ « ${f.w.t} » est dans la vidéo !`);
      } else {
        f.b.classList.add("nope"); live.delete(f);
        setTimeout(() => f.b.remove(), 450);
        api.item(false); api.error();
        ck.info(`✗ « ${f.w.t} » : on ne l'entend pas dans la vidéo.`);
      }
      check();
    }
    function frame(now) {
      if (api.signal.aborted || !body.isConnected) { stop(); return; }
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      const h = sky.clientHeight;
      for (const f of [...live]) {
        f.y += speed * dt;
        const sway = Math.sin((now - f.born) / 700 + f.phase) * 10;
        f.b.style.transform = `translate(${sway}px, ${f.y}px)`;
        if (f.y > h) {
          remove(f);
          if (f.w.good) { f.w.tries++; queue.push(f.w); }
          else api.item(true);
          check();
        }
      }
      if (now >= nextAt && live.size < 3 && queue.length) { spawn(now); nextAt = now + (act.every || 1700); }
      if (running) raf = requestAnimationFrame(frame);
    }
    function stop() { running = false; cancelAnimationFrame(raf); live.forEach(f => f.b.remove()); live.clear(); }
    // All heard words caught: foreign words still falling or waiting count as correctly left alone.
    function check() {
      if (left.size) return;
      [...live].filter(f => !f.w.good).forEach(() => api.item(true));
      queue.filter(w => !w.good).forEach(() => api.item(true));
      queue = [];
      end();
    }
    function end() {
      if (nx.hidden === false) return;
      stop();
      ck.good(act.doneText || "✓ Bravo, tu as attrapé tous les mots de la vidéo !");
      ck.lock();
      // The words that were not in the video, in red, so the student sees them apart.
      const no = el("div", "sky-no", `<p class="small">Pas dans la vidéo :</p>` +
        shuffle(others).map(w => `<span class="chip">✗ ${esc(w.t)}</span>`).join(""));
      body.insertBefore(no, ck.fb);
      nx.hidden = false; nx.focus();
    }
    start.onclick = () => {
      start.remove(); running = true;
      last = nextAt = performance.now();
      raf = requestAnimationFrame(frame);
    };
  });
}
