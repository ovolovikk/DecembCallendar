// Voyage: a map of Europe with flags; Saint Nicolas flies from one stop to the next.
// Each stop opens a text whose **bold** words open a word card. Stops open in order (all open in teacher mode).
// Ungraded. JSON: { stops: [{ id, label, flag, lon, lat, heading, text, next }], words: [...], button, translate }
import { el, esc, wait, reduced } from "../lib/util.js";
import { europeSvg, pct, NICOLAS_SVG } from "../lib/europe.js";
import { wordText, findWord } from "../lib/wordcard.js";

export default function voyage(body, act, api) {
  return new Promise(done => {
    const stops = act.stops;
    const read = new Set();          // stop ids already read
    const seen = new Set();          // words already opened
    let at = null;                   // where Saint Nicolas stands (stop index), null = in the sky
    const unlocked = i => api.teacher || i === 0 || read.has(stops[i - 1].id);

    const mapView = el("div", "voyage");
    const textView = el("div", "voyage-text"); textView.hidden = true;
    body.append(mapView, textView);

    mapView.innerHTML = api.intro(act.intro) +
      `<div class="vmap">${europeSvg(act.mark || stops.map(s => s.flag))}<div class="vtrail"></div><div class="vnico">${NICOLAS_SVG}</div></div>
       <p class="vstatus" aria-live="polite"></p>`;
    const map = mapView.querySelector(".vmap"), nico = mapView.querySelector(".vnico"), status = mapView.querySelector(".vstatus");
    const pos = stops.map(s => pct(s.lon, s.lat));
    const pins = stops.map((s, i) => {
      const b = el("button", "vpin", `<span class="vflag flag-${esc(s.flag)}" aria-hidden="true"></span><span class="vlabel">${esc(s.label)}</span>`);
      b.type = "button"; b.dataset.stop = s.id;
      b.style.left = pos[i].x + "%"; b.style.top = pos[i].y + "%";
      b.onclick = () => go(i);
      map.appendChild(b); return b;
    });
    const row = el("div", "row center");
    const finish = el("button", "btn gold", esc(act.button || "Continuer")); finish.type = "button";
    finish.onclick = () => done();
    row.appendChild(finish); mapView.appendChild(row);

    // Saint Nicolas waits in the sky, above the first stop.
    const place = (p, lift = 0) => { nico.style.left = p.x + "%"; nico.style.top = (p.y - lift) + "%"; };
    place({ x: 50, y: 16 });

    function sync() {
      pins.forEach((b, i) => {
        const open = unlocked(i), done_ = read.has(stops[i].id);
        b.disabled = !open;
        b.classList.toggle("done", done_);
        b.classList.toggle("next", open && !done_);
        b.setAttribute("aria-label", `${stops[i].label}${done_ ? " (lu)" : open ? "" : " (bientôt)"}`);
      });
      const all = stops.every(s => read.has(s.id));
      finish.hidden = !all && !api.teacher;
      const nxt = stops.find((s, i) => unlocked(i) && !read.has(s.id));
      status.textContent = all ? (act.allRead || "Tu as lu les deux textes. On compare ?") : `Touche ${nxt.label} sur la carte.`;
    }

    async function fly(to) {
      const from = at == null ? { x: parseFloat(nico.style.left), y: parseFloat(nico.style.top) + 9 } : pos[at];
      const dest = pos[to];
      map.classList.add("flying");
      if (!reduced && (from.x !== dest.x || from.y !== dest.y)) {
        const t0 = performance.now(), dur = 1400;
        const mid = { x: (from.x + dest.x) / 2, y: Math.min(from.y, dest.y) - 22 };
        const trail = mapView.querySelector(".vtrail");
        trail.innerHTML = "";
        await new Promise(res => {
          let dots = 0;
          const tick = now => {
            if (api.signal.aborted) return res();
            const t = Math.min(1, (now - t0) / dur), e = t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
            const x = (1 - e) ** 2 * from.x + 2 * (1 - e) * e * mid.x + e * e * dest.x;
            const y = (1 - e) ** 2 * from.y + 2 * (1 - e) * e * mid.y + e * e * dest.y;
            place({ x, y }, 9);
            if (t * 14 > dots) { dots++; const d = el("i"); d.style.left = x + "%"; d.style.top = y + "%"; trail.appendChild(d); }
            t < 1 ? requestAnimationFrame(tick) : res();
          };
          requestAnimationFrame(tick);
        });
        await wait(250);
      }
      place(dest, 9); at = to;
      map.classList.remove("flying");
    }

    let busy = false;
    async function go(i) {
      if (busy || !unlocked(i)) return;
      busy = true;
      await fly(i);
      busy = false;
      if (!api.signal.aborted) showText(i);
    }

    function showText(i) {
      const s = stops[i];
      const inText = act.words.filter(w => [...s.text.matchAll(/\*\*(.+?)\*\*/g)].some(m => findWord([w], m[1])));
      textView.innerHTML = `<p class="intro"><span class="k">${esc(s.kicker || api.step)}</span>${esc(s.intro || "Lis le texte. Touche les mots en couleur pour les découvrir.")}</p>`;
      const art = wordText(s.text, { words: act.words, asset: api.asset, seen, translate: act.translate, signal: api.signal, onOpen: upd });
      art.insertAdjacentHTML("afterbegin", `<h3><span class="vflag flag-${esc(s.flag)}" aria-hidden="true"></span> ${esc(s.heading || s.label)}</h3>`);
      const count = el("p", "counter");
      const r = el("div", "row center");
      const back = el("button", "btn gold", esc(s.next || "J'ai lu le texte")); back.type = "button";
      r.appendChild(back);
      textView.append(art, count, r);
      function upd() { count.textContent = `${inText.filter(w => seen.has(w.word)).length} / ${inText.length} mots découverts`; }
      upd();
      back.onclick = () => {
        read.add(s.id);
        textView.hidden = true; mapView.hidden = false; api.scrollTop?.();
        sync();
        const nxt = pins.findIndex((b, k) => unlocked(k) && !read.has(stops[k].id));
        (nxt >= 0 ? pins[nxt] : finish).focus({ preventScroll: true });
      };
      mapView.hidden = true; textView.hidden = false; api.scrollTop?.();
      textView.querySelector(".wd")?.focus({ preventScroll: true });
    }

    sync();
  });
}
