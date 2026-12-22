// Es-tu prêt(e) pour Noël ? (day 23): three stages that share a score, then the result in %.
// "mode": "faire"      items  [{ text, ua, img }]                — swipe right « C'est fait ! » = 1 point, left = 0
//         "paniers"    baskets [{ id, label, e }], items [{ text, ua, img, basket }] — right within 2 tries = 1 point (graded)
//         "situations" items  [{ text, ua, img, options: [{ t, ua }] }] — the first option gives the point, one choice only
//         "resultat"   max, profiles [{ from, name, text, ua?, img }]
// Pictures are grey until the answer counts. "uaLabel": label of the translation toggle.
import { el, esc, shuffle, flash, wait, reduced } from "../lib/util.js";
import { say } from "../lib/speech.js";
import { dnd } from "../lib/dnd.js";
import { confetti } from "../lib/confetti.js";

export default function pret(body, act, api) {
  const pts = api.shared.pret ||= {};
  pts[act.mode] = 0;
  return { faire, paniers, situations, resultat }[act.mode](body, act, api, pts);
}

export const picture = (api, it) => it.img
  ? `<img class="pr-img" src="${esc(api.asset(it.img))}" alt="" draggable="false">`
  : `<span class="pr-img ph" aria-hidden="true">${esc(it.text)}</span>`;

/** The translation toggle: stays on or off from one card to the next. */
export function uaToggle(act, api) {
  const b = el("button", "pr-ua-btn", esc(act.uaLabel || "UA")); b.type = "button";
  const st = api.shared.pretUa ||= { on: false };
  const sync = () => { b.setAttribute("aria-pressed", String(st.on)); b.closest(".pr")?.classList.toggle("ua-on", st.on); };
  b.onclick = () => { st.on = !st.on; sync(); };
  b.sync = sync;
  return b;
}
export const ua = it => it.ua ? `<span class="pr-ua" lang="uk">${esc(it.ua)}</span>` : "";
export const listen = text => { const b = el("button", "ear", "🔊"); b.type = "button"; b.setAttribute("aria-label", "Écouter"); b.onclick = () => say(text(), true); return b; };

function faire(body, act, api, pts) {
  return new Promise(done => {
    const items = shuffle(act.items);
    let i = 0, busy = false, card;
    body.innerHTML = api.intro(act.intro);
    const box = el("div", "pr"), count = el("div", "counter"), deck = el("div", "pr-deck"), tools = el("div", "pr-tools");
    const live = el("p", "fb"); live.setAttribute("aria-live", "polite");
    const btns = el("div", "swipe-btns", `<button class="btn no" type="button" id="bl">← Pas encore</button><button class="btn yes" type="button" id="br">C'est fait ! →</button>`);
    const tr = uaToggle(act, api);
    tools.append(listen(() => items[i]?.text), tr);
    box.append(count, deck, tools, btns, live); body.append(box); tr.sync();
    const draw = () => {
      if (i >= items.length) { done(); return; }
      busy = false; live.textContent = "";
      const it = items[i];
      count.textContent = `${i + 1} / ${items.length}`;
      deck.innerHTML = "";
      card = el("div", "scard pr-card", `<div>${picture(api, it)}<b>${esc(it.text)}</b>${ua(it)}</div>`);
      card.setAttribute("role", "group"); card.setAttribute("aria-label", it.text);
      deck.append(card); drag(card); say(it.text);
    };
    const answer = async yes => {
      if (busy || i >= items.length) return;
      busy = true; card.style.transform = ""; card.classList.remove("l", "r");
      if (yes) { pts.faire++; card.classList.add("lit"); }
      live.textContent = yes ? "C'est fait !" : "Pas encore.";
      await wait(yes ? 900 : 350);
      if (api.signal.aborted) return;
      if (!reduced) { card.style.transform = `translateX(${yes ? 130 : -130}%) rotate(${yes ? 12 : -12}deg)`; await wait(260); }
      if (api.signal.aborted) return;
      i++; draw();
    };
    function drag(cd) {
      let sx = null, id = null, dx = 0;
      cd.addEventListener("pointerdown", e => { if (busy) return; sx = e.clientX; id = e.pointerId; dx = 0; cd.setPointerCapture?.(id); cd.classList.add("drag"); });
      cd.addEventListener("pointermove", e => {
        if (sx == null || e.pointerId !== id) return;
        dx = e.clientX - sx; cd.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`;
        cd.classList.toggle("r", dx > 40); cd.classList.toggle("l", dx < -40);
      });
      const up = e => {
        if (sx == null || e.pointerId !== id) return;
        sx = null; cd.classList.remove("drag");
        if (Math.abs(dx) > 80) answer(dx > 0); else { cd.style.transform = ""; cd.classList.remove("l", "r"); }
      };
      cd.addEventListener("pointerup", up); cd.addEventListener("pointercancel", up);
    }
    btns.querySelector("#bl").onclick = () => answer(false);
    btns.querySelector("#br").onclick = () => answer(true);
    document.addEventListener("keydown", e => {
      if (e.key === "ArrowLeft") { e.preventDefault(); answer(false); }
      if (e.key === "ArrowRight") { e.preventDefault(); answer(true); }
    }, { signal: api.signal });
    draw();
  });
}

function paniers(body, act, api, pts) {
  return new Promise(done => {
    const items = shuffle(act.items);
    let i = 0, wrong = 0, busy = false;
    body.innerHTML = api.intro(act.intro);
    const box = el("div", "pr"), count = el("div", "counter"), tray = el("div", "pr-tray"), bins = el("div", "pr-bins"), tools = el("div", "pr-tools");
    const tr = uaToggle(act, api);
    tools.append(listen(() => items[i]?.text), tr);
    for (const b of shuffle(act.baskets)) {
      const z = el("button", "pr-bin dnd-zone", `<b>${esc(b.label)}</b><span class="in"></span>`);
      z.type = "button"; z.dataset.b = b.id; z.setAttribute("aria-label", b.label); bins.append(z);
    }
    box.append(count, tray, tools, bins); body.append(box); tr.sync();
    let ck = null;
    const draw = () => {
      ck?.fb.remove(); ck?.row.remove();
      ck = api.checker(body, { onSolution: () => { if (!busy) put(false); } });
      wrong = 0; busy = false;
      if (i >= items.length) {
        tray.remove(); tools.remove(); count.remove(); ck.lock();
        ck.good(`✓ ${pts.paniers} / ${items.length}`);
        const go = el("button", "btn gold", "Continuer"); go.type = "button"; go.onclick = () => done();
        ck.row.append(el("span", "spacer"), go); go.focus(); return;
      }
      const it = items[i];
      count.textContent = `${i + 1} / ${items.length}`;
      tray.innerHTML = "";
      const c = el("button", "pr-item dnd-item", `${picture(api, it)}<b>${esc(it.text)}</b>${ua(it)}`); c.type = "button";
      tray.append(c); say(it.text);
    };
    const put = async ok => {
      busy = true;
      const it = items[i], z = bins.querySelector(`[data-b="${it.basket}"]`);
      if (ok) { pts.paniers++; ck.good("✓ Oui !"); } else ck.info(`Solution : ${z.getAttribute("aria-label")}.`);
      api.item(ok);
      tray.querySelector(".pr-item").classList.toggle("lit", ok);
      const mini = el("span", "pr-mini" + (ok ? " lit" : ""), picture(api, it)); mini.title = it.text;
      z.querySelector(".in").append(mini);
      say(it.text);
      await wait(ok ? 700 : 1300);
      if (api.signal.aborted) return;
      i++; draw();
    };
    // One card at a time: a tap on a basket is enough, no need to select the card first.
    const drop = z => {
      if (busy || i >= items.length) return;
      if (z.dataset.b === items[i].basket) return put(wrong < 2);
      wrong++; flash(z, "bad"); ck.bad(wrong >= 2 ? "✗ Regarde la solution." : undefined);
    };
    dnd(box, { signal: api.signal, select: false, onDrop: (_, z) => drop(z) });
    bins.addEventListener("click", e => { const z = e.target.closest(".pr-bin"); if (z) drop(z); });
    draw();
  });
}

function situations(body, act, api, pts) {
  return new Promise(done => {
    const items = shuffle(act.items);
    let i = 0;
    const draw = () => {
      if (i >= items.length) { done(); return; }
      const it = items[i];
      body.innerHTML = api.intro(act.intro, `${act.title} · ${i + 1} / ${items.length}`);
      const box = el("div", "pr"), tools = el("div", "pr-tools"), tr = uaToggle(act, api);
      const top = el("div", "pr-sit", `${picture(api, it)}<p class="q-text">${esc(it.text)}</p>${ua(it)}`);
      tools.append(listen(() => it.text), tr);
      const opts = el("div", "opts");
      const next = el("button", "btn gold", i === items.length - 1 ? "Voir mon résultat" : "Suivant"); next.type = "button"; next.hidden = true;
      next.onclick = () => { i++; draw(); };
      for (const o of shuffle(it.options)) {
        const b = el("button", "opt", `<span>${esc(o.t)}${ua(o)}</span>`); b.type = "button"; b.dataset.o = o.t;
        b.onclick = () => {
          opts.querySelectorAll("button").forEach(x => { x.disabled = true; });
          b.classList.add("picked"); say(o.t);
          if (o === it.options[0]) { pts.situations++; top.classList.add("lit"); }
          next.hidden = false; next.focus();
        };
        opts.append(b);
      }
      const row = el("div", "row"); row.append(el("span", "spacer"), next);
      box.append(top, tools, opts, row); body.append(box); tr.sync();
      say(it.text);
    };
    draw();
  });
}

function resultat(body, act, api, pts) {
  return new Promise(done => {
    const total = (pts.faire || 0) + (pts.paniers || 0) + (pts.situations || 0);
    const pct = Math.round(total / act.max * 100);
    const p = act.profiles.filter(x => total >= x.from).pop();
    const N = 20, on = Math.round(pct / 100 * N), cols = ["#ffd447", "#ff5a6a", "#59c3ff", "#7be08a", "#ff9bd2"];
    // Bulbs hang on a wire that goes down and up four times.
    const pos = k => { const x = 10 + k * 300 / (N - 1), t = (k / (N - 1) * 4) % 1; return [x, 14 + 14 * Math.sin(Math.PI * t)]; };
    const wire = Array.from({ length: 61 }, (_, k) => pos(k * (N - 1) / 60).map(v => v.toFixed(1)).join(" ")).join("L");
    const bulbs = Array.from({ length: N }, (_, k) => { const [x, y] = pos(k), lit = k < on, c = cols[k % 5];
      return `<g class="${lit ? "on" : ""}" style="--i:${k}">${lit ? `<circle cx="${x}" cy="${y + 8}" r="9" fill="${c}" opacity=".35"/>` : ""}<ellipse cx="${x}" cy="${y + 8}" rx="4.500" ry="6.500" fill="${lit ? c : "#cfc8ba"}"/></g>`; }).join("");
    body.innerHTML = api.intro(act.intro) + `<div class="pr pr-res" aria-live="polite">
      <div class="pr-pct">${pct} %</div>
      <svg class="pr-gar" viewBox="0 0 320 48" role="img" aria-label="${pct} % de la guirlande est allumée"><path d="M${wire}" fill="none" stroke="#2b3a2e" stroke-width="2"/>${bulbs}</svg>
      <img class="pr-prof" src="${esc(api.asset(p.img))}" alt="">
      <h3>${esc(p.name)}</h3><p class="pr-say">${esc(p.text)}</p>${ua(p)}
      <div class="pr-tools"></div>
      <div class="row"><button class="btn ghost" id="re" type="button">Recommencer</button><span class="spacer"></span><button class="btn gold" id="ok" type="button">Continuer</button></div></div>`;
    const tr = uaToggle(act, api);
    body.querySelector(".pr-tools").append(listen(() => `${p.name}. ${p.text}`), tr); tr.hidden = !p.ua; tr.sync();
    say(`${pct} %. ${p.name}. ${p.text}`);
    if (pct >= 50) confetti();
    body.querySelector("#re").onclick = () => api.replay();
    body.querySelector("#ok").onclick = () => done();
    body.querySelector("#ok").focus({ preventScroll: true });
    api.scrollTop?.();
  });
}
