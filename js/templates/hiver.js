// Mon décembre, mon hiver (day 24): personal choices, one graded grammar step, then the winter card.
// "mode": "portes"   items [{ day, text, ua, img }], reasons [{ text, ua }], pick: 3
//         "decembre" rows  [{ label, say, options: [{ text, ua, img }] }]       — one card per row ("say" = start of the sentence on the card)
//         "retour"   items [{ text: "J'___ …", good, bad: [] }]                 — right within 2 tries counts (graded)
//         "plans"    items [{ text, ua, img, blocks: [...] }], pick: 3           — then builds each sentence
//         "carte"    word { title, ph, ex }, bravo                               — the card (the word stays in this browser)
import { el, esc, shuffle, toast } from "../lib/util.js";
import { say, sayAll } from "../lib/speech.js";
import { buildSentence, joinBlocks } from "../lib/builder.js";
import { confetti } from "../lib/confetti.js";
import { picture, uaToggle, ua, listen } from "./pret.js";

export default function hiver(body, act, api) {
  const st = api.shared.hiver ||= { portes: [], decembre: [], plans: [] };
  return { portes, decembre, retour, plans, carte }[act.mode](body, act, api, st);
}

const button = (cls, text) => { const b = el("button", cls, esc(text)); b.type = "button"; return b; };
const tile = (api, it, num) => {
  const b = el("button", "hv-tile", `${num ? `<i>${num}</i>` : ""}${picture(api, it)}<b>${esc(it.text)}</b>${ua(it)}`);
  b.type = "button"; b.setAttribute("aria-pressed", "false");
  b.setAttribute("aria-label", (num ? `Jour ${num}, ` : "") + it.text);
  return b;
};
const setOn = (b, on) => { b.setAttribute("aria-pressed", String(on)); b.classList.toggle("lit", on); };

/** Grid where the student lights exactly `n` tiles. Resolves with the chosen items. */
function pickSome(body, act, api, items) {
  return new Promise(res => {
    body.innerHTML = api.intro(act.intro);
    const box = el("div", "pr"), tools = el("div", "pr-tools"), grid = el("div", "hv-grid"), row = el("div", "row hv-bar");
    const tr = uaToggle(act, api), count = el("span", "hv-count"), go = button("btn gold", "Continuer");
    count.setAttribute("aria-live", "polite");
    const n = act.pick || 3, chosen = [];
    const sync = () => { count.textContent = `${chosen.length} / ${n}`; go.disabled = chosen.length !== n; };
    for (const it of items) {
      const b = tile(api, it, it.day);
      b.onclick = () => {
        const at = chosen.indexOf(it);
        if (at < 0 && chosen.length >= n) { toast(act.full || `${n} choix maximum : enlève d'abord une carte.`); return; }
        if (at < 0) { chosen.push(it); say(it.text); } else chosen.splice(at, 1);
        setOn(b, at < 0); sync();
      };
      grid.append(b);
    }
    go.onclick = () => res(chosen);
    tools.append(tr); row.append(count, el("span", "spacer"), go); box.append(tools, grid, row); body.append(box);
    tr.sync(); sync();
  });
}

async function portes(body, act, api, st) {
  const chosen = await pickSome(body, act, api, act.shuffle === false ? act.items : shuffle(act.items));
  st.portes = [];
  for (const [i, it] of chosen.entries()) {
    if (api.signal.aborted) return;
    api.scrollTop();
    await new Promise(res => {
      body.innerHTML = api.intro(act.why, `${act.title} · ${i + 1} / ${chosen.length}`);
      const box = el("div", "pr"), tools = el("div", "pr-tools"), opts = el("div", "opts"), tr = uaToggle(act, api);
      const top = el("div", "pr-sit lit", `${picture(api, it)}<p class="q-text">${esc(it.text)}</p>`);
      const go = button("btn gold", "Suivant"), row = el("div", "row"); go.disabled = true;
      let reason = null;
      for (const r of shuffle(act.reasons)) {
        const b = el("button", "opt", `<span>${esc(r.text)}${ua(r)}</span>`); b.type = "button"; b.setAttribute("aria-pressed", "false");
        b.onclick = () => {
          opts.querySelectorAll("button").forEach(x => { x.classList.toggle("picked", x === b); x.setAttribute("aria-pressed", String(x === b)); });
          reason = r; go.disabled = false; say(r.text);
        };
        opts.append(b);
      }
      go.onclick = () => { st.portes.push({ it, reason }); res(); };
      tools.append(tr); row.append(el("span", "spacer"), go); box.append(top, tools, opts, row); body.append(box); tr.sync();
    });
  }
}

function decembre(body, act, api, st) {
  return new Promise(done => {
    st.decembre = act.rows.map(() => null);
    body.innerHTML = api.intro(act.intro);
    const box = el("div", "pr"), tools = el("div", "pr-tools"), tr = uaToggle(act, api), row = el("div", "row"), go = button("btn gold", "Continuer");
    tools.append(tr); box.append(tools); go.disabled = true;
    act.rows.forEach((r, k) => {
      const g = el("div", "hv-grid four"); g.setAttribute("role", "group"); g.setAttribute("aria-label", r.label);
      for (const o of shuffle(r.options)) {
        const b = tile(api, o);
        b.onclick = () => {
          g.querySelectorAll("button").forEach(x => setOn(x, x === b));
          st.decembre[k] = `${r.say} ${o.text}.`; say(clean(st.decembre[k]));
          go.disabled = st.decembre.includes(null);
        };
        g.append(b);
      }
      box.append(el("p", "lt-q", esc(r.label)), g);
    });
    go.onclick = () => done();
    row.append(el("span", "spacer"), go); box.append(row); body.append(box); tr.sync();
  });
}

function retour(body, act, api) {
  return new Promise(done => {
    const items = shuffle(act.items);
    let i = 0;
    const draw = () => {
      if (api.signal.aborted) return;
      if (i >= items.length) { done(); return; }
      const it = items[i];
      body.innerHTML = api.intro(act.intro, `${act.title} · ${i + 1} / ${items.length}`);
      const [before, after] = it.text.split("___");
      const q = el("p", "q-text hv-q", `${esc(before)}<span class="hv-gap">…</span>${esc(after)}`), opts = el("div", "opts");
      const full = before + it.good + after;
      let over = false;
      body.append(q, opts);
      const ck = api.checker(body, { onSolution: () => end(false) });
      const next = button("btn gold", i === items.length - 1 ? "Continuer" : "Suivant"); next.hidden = true;
      next.onclick = () => { i++; draw(); };
      ck.row.append(el("span", "spacer"), next);
      const end = ok => {
        if (over) return;
        over = true; api.item(ok); ck.lock();
        opts.querySelectorAll("button").forEach(b => { b.disabled = true; if (b.dataset.o === it.good) b.classList.add("good"); });
        const g = q.querySelector(".hv-gap"); g.textContent = it.good; g.classList.add("ok");
        if (ok) ck.good("✓ Oui !"); else ck.info(`Solution : ${it.good}.`);
        say(full); next.hidden = false; next.focus();
      };
      for (const o of shuffle([it.good, ...it.bad])) {
        const b = el("button", "opt", `<span>${esc(o)}</span>`); b.type = "button"; b.dataset.o = o;
        b.onclick = () => {
          if (over) return;
          if (o === it.good) { end(ck.wrong < 2); return; }
          b.disabled = true; b.classList.add("bad");
          ck.bad(ck.wrong >= 1 ? "✗ Regarde la solution." : undefined);
        };
        opts.append(b);
      }
    };
    draw();
  });
}

async function plans(body, act, api, st) {
  const chosen = await pickSome(body, act, api, shuffle(act.items));
  st.plans = [];
  for (const [i, it] of chosen.entries()) {
    if (api.signal.aborted) return;
    api.scrollTop();
    body.innerHTML = api.intro(act.build, `${act.title} · ${i + 1} / ${chosen.length}`);
    const top = el("div", "pr-sit lit", picture(api, it)), box = el("div", "bld"); body.append(top, box);
    const ck = api.checker(body, { onSolution: () => box.showSolution() });
    await buildSentence(box, it, ck); ck.lock(); // a personal plan: the language is checked, but no stars depend on it
    st.plans.push({ it, text: joinBlocks(it.blocks) });
    await new Promise(r => { const go = button("btn gold", i === chosen.length - 1 ? "Voir ma carte" : "Plan suivant"); go.onclick = r; ck.row.append(el("span", "spacer"), go); go.focus(); });
  }
}

/** « content(e) » is read « content ». */
const clean = t => t.replace(/\([^)]*\)/g, "");
const COLS = ["#ffd447", "#ff5a6a", "#59c3ff", "#7be08a", "#ff9bd2"];
const bulbs = n => `<span class="hv-bulbs" aria-hidden="true">${Array.from({ length: n }, (_, k) => `<i style="--c:${COLS[k % 5]};--i:${k}"></i>`).join("")}</span>`;

function carte(body, act, api, st) {
  return new Promise(done => {
    const w = act.word, saved = api.mot();
    let word = saved?.word || "", kept = !!saved?.inCarnet;
    body.innerHTML = api.intro(act.intro) + `
      <div class="hv-word">
        <label class="lt-q" for="mot">${esc(w.title)}</label>
        <div class="hv-in"><input id="mot" type="text" maxlength="30" autocomplete="off" autocapitalize="off" spellcheck="false" lang="fr" placeholder="${esc(w.ph)}" aria-describedby="mot-ex">
        <button class="btn gold" id="add" type="button">Ajouter à ma carte</button></div>
        <div class="hv-keys" role="group" aria-label="Lettres françaises"></div>
        <p class="small" id="mot-ex">Exemples : ${esc(w.ex)}</p>
      </div>
      <div class="hv-card" id="card">
        ${bulbs(14)}
        <h3>${esc(act.title)}</h3>
        <section><h4>${esc(act.heads[0])}</h4><ul class="hv-days">${st.portes.map(p => `<li class="lit">${picture(api, p.it)}<span><b>${p.it.day}. ${esc(p.it.text)}</b>${esc(p.reason.text)}</span></li>`).join("")}</ul></section>
        <section><h4>${esc(act.heads[1])}</h4>${st.decembre.map(t => `<p>${esc(t)}</p>`).join("")}</section>
        <section><h4>${esc(act.heads[2])}</h4>${st.plans.map(p => `<p>${esc(p.text)}</p>`).join("")}</section>
        <div class="hv-mot" id="mot-box" aria-live="polite">${bulbs(9)}<strong id="mot-out"></strong>${bulbs(9)}
          <div class="hv-mot-btns"><button class="link-btn" id="mot-say" type="button">Écouter</button><button class="link-btn" id="mot-keep" type="button"></button></div></div>
        ${bulbs(14)}
      </div>
      <div class="hv-end" id="end" aria-live="polite" hidden></div>
      <div class="row" id="bar"><span class="spacer"></span><button class="btn gold" id="fin" type="button">Terminer ma carte</button></div>`;
    const $ = s => body.querySelector(s), input = $("#mot"), box = $("#mot-box");
    input.value = word;
    const upper = () => word.toLocaleUpperCase("fr-FR");
    const draw = () => {
      box.hidden = !word; box.classList.toggle("on", !!word);
      $("#mot-out").textContent = upper(); // plain text only, never HTML
      $("#mot-keep").textContent = kept ? "✓ Dans mon carnet" : "Ajouter au carnet"; $("#mot-keep").disabled = kept;
    };
    const add = () => {
      const v = input.value.replace(/\s+/g, " ").trim().slice(0, 30);
      if (v === word) return;
      word = v; kept = kept && !!v; // a word already in the carnet is replaced there too
      api.setMot(word, kept); draw(); if (word) say(word);
    };
    $("#add").onclick = add;
    input.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); add(); } };
    for (const c of "éèêàçôîûœ’") {
      const b = button("hv-key", c); b.setAttribute("aria-label", c === "’" ? "apostrophe" : c);
      b.onclick = () => {
        const s = input.selectionStart ?? input.value.length, e = input.selectionEnd ?? s;
        if (input.value.length - (e - s) < 30) input.setRangeText(c, s, e, "end");
        input.focus();
      };
      $(".hv-keys").append(b);
    }
    $("#mot-say").onclick = () => say(word, true);
    $("#mot-keep").onclick = () => { kept = true; api.setMot(word, true); draw(); };
    $("#fin").onclick = () => {
      const t = api.finish(); // saved now: « Revoir mon Carnet » leaves this screen
      $("#card").classList.add("on"); $("#bar").remove();
      const end = $("#end"); end.hidden = false;
      end.innerHTML = `<h3>${esc(act.bravo)}</h3>
        <p class="hv-tot"><span>cases ouvertes <b>${t.opened} / 24</b></span><span>★ <b>${t.total} / 72</b></span></p>
        <div class="row center"><button class="btn ghost" id="ear" type="button">Écouter ma carte</button><button class="btn ghost" id="carnet" type="button">Revoir mon Carnet</button><button class="btn gold" id="ok" type="button">Continuer</button></div>`;
      $("#ear").onclick = () => sayAll([act.title, act.heads[0], ...st.portes.flatMap(p => [p.it.text, p.reason.text]), ...st.decembre, ...st.plans.map(p => p.text), ...(word ? [w.title, word] : []), act.bravo].map(clean));
      $("#carnet").onclick = () => api.openCarnet();
      $("#ok").onclick = () => done();
      say(act.bravo); confetti();
      end.scrollIntoView({ block: "center" });
    };
    draw();
  });
}
