// Le menu du réveillon. Dishes: [{name, cat: entree|plat|accomp|dessert|boisson, price, e (emoji), ua?, tags?}].
// mode "budget": pick 5–6 dishes within act.budget, at least one of act.need categories; live calculator, then
//   the table, "Mon menu du réveillon", a message by what is left, Copier / Télécharger l'image / Recommencer.
// mode "contraintes": per scenario {title, rule, ban: [tags], need: [tags], budget, msgs: {tag: "{X} …"}, solution: [names]}
//   one dish per category of act.cats; Vérifier explains; after two misses, "Voir une solution".
// mode "carte": one dish per line of act.lines [{cat, label}], free choice; Copier / Télécharger l'image.
import { el, esc, shuffle, toast } from "../lib/util.js";
import { say } from "../lib/speech.js";
import { confetti } from "../lib/confetti.js";

const CATS = { entree: ["Entrée", "Entrées"], plat: ["Plat", "Plats"], accomp: ["Accompagnement", "Accompagnements"], dessert: ["Dessert", "Desserts"], boisson: ["Boisson", "Boissons"] };
const MISS = { entree: "une entrée", plat: "un plat", accomp: "un accompagnement", dessert: "un dessert", boisson: "une boisson" };
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

// A dish: its picture ("img") or its emoji ("e").
const pic = (api, d, cls = "") => d.img ? `<img class="mn-img ${cls}" src="${esc(api.asset(d.img))}" alt="">` : `<span class="${cls}" aria-hidden="true">${esc(d.e)}</span>`;

export default function menu(body, act, api) {
  return ({ budget, contraintes, carte })[act.mode || "budget"](body, act, api);
}

function budget(body, act, api) {
  return new Promise(done => {
    const B = act.budget || 100, min = act.min || 5, max = act.max || 6, need = act.need || ["entree", "plat", "dessert", "boisson"];
    const dishes = act.shuffle === false ? act.dishes : shuffle(act.dishes);
    const key = "avent-menu-" + api.asset("") + api.day;
    let picked = [];
    try { picked = JSON.parse(localStorage.getItem(key) || "[]").filter(n => dishes.some(d => d.name === n)); } catch (e) { /* ignore */ }
    let filter = "all";
    const draw = () => {
      body.innerHTML = api.intro(act.intro) +
        `<div class="mn-filters" role="group" aria-label="Catégories">${[["all", "Tout"], ...Object.entries(CATS).map(([k, v]) => [k, v[1]])].map(([k, l]) => `<button type="button" class="chip" data-f="${k}" aria-pressed="${filter === k}">${l}</button>`).join("")}</div>
         <div class="mn-grid" id="grid"></div>
         <div class="mn-panel" aria-live="polite"><h4>Mon menu</h4><ul id="mine"></ul>
           <div class="mn-calc"><span>Budget : ${B} €</span><span id="tot"></span><span id="left"></span></div>
           <div class="mn-bar"><i id="bar"></i></div><p class="mn-err" id="err"></p>
           <button class="btn gold" id="val" type="button">Valider mon menu</button></div>`;
      const grid = body.querySelector("#grid");
      for (const d of dishes) {
        if (filter !== "all" && d.cat !== filter) continue;
        const b = el("button", "mn-dish", `${pic(api, d, "e")}<span>${esc(d.name)}</span><b>${d.price} €</b>`);
        b.type = "button"; b.setAttribute("aria-pressed", picked.includes(d.name));
        b.onclick = () => {
          const i = picked.indexOf(d.name);
          if (i >= 0) picked.splice(i, 1); else { picked.push(d.name); say(d.name); }
          b.setAttribute("aria-pressed", i < 0); calc();
        };
        grid.appendChild(b);
      }
      body.querySelectorAll(".mn-filters button").forEach(b => b.onclick = () => { filter = b.dataset.f; draw(); });
      body.querySelector("#val").onclick = validate;
      calc();
    };
    const sum = () => picked.reduce((s, n) => s + dishes.find(d => d.name === n).price, 0);
    const problems = () => {
      const p = [], cats = picked.map(n => dishes.find(d => d.name === n).cat);
      for (const c of need) if (!cats.includes(c)) p.push(`Il manque ${MISS[c]}.`);
      if (picked.length > max) p.push(`Tu as trop de plats : maximum ${max}.`);
      if (picked.length < min) p.push(`Tu dois choisir au moins ${min} plats.`);
      if (sum() > B) p.push(`Il te manque ${sum() - B} €.`);
      return p;
    };
    const calc = () => {
      try { localStorage.setItem(key, JSON.stringify(picked)); } catch (e) { /* private mode */ }
      const t = sum(), $ = s => body.querySelector(s);
      $("#mine").innerHTML = picked.length ? picked.map(n => { const d = dishes.find(x => x.name === n); return `<li>${pic(api, d)} ${esc(d.name)} <b>${d.price} €</b></li>`; }).join("") : `<li class="small">Touche un plat pour l'ajouter.</li>`;
      $("#tot").textContent = `Total : ${t} €`;
      const left = $("#left");
      left.textContent = t <= B ? `Il te reste : ${B - t} €` : `Il te manque ${t - B} €.`;
      left.className = t <= B ? "ok" : "bad";
      $("#bar").style.width = Math.min(100, t / B * 100) + "%";
      $("#bar").classList.toggle("over", t > B);
      $("#val").disabled = t > B;
      $("#err").textContent = "";
    };
    const validate = () => {
      const p = problems();
      if (p.length) { body.querySelector("#err").textContent = p.join(" "); return; }
      finish();
    };
    const finish = () => {
      const t = sum(), left = B - t;
      const order = Object.keys(CATS);
      const list = picked.map(n => dishes.find(d => d.name === n)).sort((a, b) => order.indexOf(a.cat) - order.indexOf(b.cat));
      const msg = left === 0 ? "Pile 100 € ! Bravo !" : left <= 10 ? "Presque tout dépensé !" : left <= 30 ? "Bon équilibre !" : "Tu as fait des économies !";
      const lines = list.map(d => `${CATS[d.cat][0]} : ${d.name} (${d.price} €)`);
      const text = ["Mon menu du réveillon", ...lines, `Total : ${t} € — il te reste ${left} €.`].join("\n");
      body.innerHTML = api.intro(msg, "Mon menu") +
        `<div class="mn-table" aria-hidden="true">${list.map(d => pic(api, d)).join("")}</div>
         <div class="mn-card"><h4>Mon menu du réveillon</h4>${lines.map(l => `<p>${esc(l)}</p>`).join("")}<p class="tot">Total : ${t} € — il te reste ${left} €.</p></div>
         <div class="row"><button class="btn ghost" id="cp" type="button">Copier</button>
           <button class="btn ghost" id="png" type="button">Télécharger l'image</button>
           <button class="btn ghost" id="re" type="button">Recommencer</button>
           <span class="spacer"></span><button class="btn gold" id="ok" type="button">Continuer</button></div>`;
      say(msg); confetti();
      body.querySelector("#cp").onclick = () => copy(text);
      body.querySelector("#png").onclick = () => png(text.split("\n"), "mon-menu-du-reveillon.png");
      body.querySelector("#re").onclick = () => { picked = []; filter = "all"; draw(); };
      body.querySelector("#ok").onclick = () => done();
      api.scrollTop?.();
    };
    draw();
  });
}

function contraintes(body, act, api) {
  return new Promise(done => {
    const cats = act.cats || ["entree", "plat", "dessert", "boisson"];
    let si = 0;
    const play = () => {
      if (si >= act.scenarios.length) { done(); return; }
      const sc = act.scenarios[si];
      const pick = {};
      let firstTry = true;
      body.innerHTML = api.intro(act.intro, `Menu ${si + 1} / ${act.scenarios.length}`) +
        `<div class="mn-scn"><h4>${esc(sc.title)}</h4><p>${esc(sc.rule)}</p><p class="small">Budget : ${sc.budget} € par personne.</p></div>
         ${cats.map(c => `<div class="mn-cat"><p class="lt-q">${CATS[c][0]}</p><div class="mn-row" data-c="${c}">${shuffle(act.dishes.filter(d => d.cat === c)).map(d =>
           `<button type="button" class="mn-dish small-d" data-n="${esc(d.name)}" aria-pressed="false">${pic(api, d, "e")}<span>${esc(d.name)}</span><b>${d.price} €</b></button>`).join("")}</div></div>`).join("")}
         <p class="mn-calc"><span id="tot">Total : 0 €</span></p>`;
      const ck = api.checker(body, { onSolution: () => solution() });
      const total = () => Object.values(pick).reduce((s, n) => s + act.dishes.find(d => d.name === n).price, 0);
      body.querySelectorAll(".mn-row").forEach(row => row.querySelectorAll("button").forEach(b => b.onclick = () => {
        pick[row.dataset.c] = b.dataset.n; say(b.dataset.n);
        row.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b));
        body.querySelector("#tot").textContent = `Total : ${total()} €`;
        body.querySelectorAll(".mn-dish").forEach(x => x.classList.remove("bad"));
      }));
      const verify = () => {
        const errs = [];
        for (const c of cats) if (!pick[c]) errs.push(`Choisis ${MISS[c]}.`);
        for (const c of cats) {
          const d = act.dishes.find(x => x.name === pick[c]);
          if (!d) continue;
          const tags = d.tags || [];
          const t = (sc.ban || []).find(x => tags.includes(x)) || (sc.need || []).find(x => !tags.includes(x));
          if (t) {
            errs.push((sc.msgs?.[t] || "{X} ne convient pas.").replace("{X}", cap(d.name)).replace("{ne}", /^la /.test(d.name) ? "ne" : ""));
            body.querySelector(`.mn-dish[data-n="${CSS.escape(d.name)}"]`)?.classList.add("bad");
          }
        }
        if (total() > sc.budget) errs.push(`Le menu coûte ${total()} €, le budget est de ${sc.budget} €.`);
        return errs;
      };
      const solution = () => {
        const s = sc.solution.map(n => act.dishes.find(d => d.name === n));
        ck.info(`Une solution : ${s.map(d => d.name).join(" + ")} (${s.reduce((a, d) => a + d.price, 0)} €).`);
      };
      ck.row.querySelectorAll("button")[1].textContent = "Voir une solution";
      const btn = el("button", "btn gold", "Vérifier"); btn.type = "button";
      const nxt = el("button", "btn gold", "Continuer"); nxt.type = "button"; nxt.hidden = true;
      ck.row.append(btn, nxt);
      btn.onclick = () => {
        const errs = verify();
        if (errs.length) { firstTry = false; ck.bad("✗ " + errs.join(" ")); return; }
        api.item(firstTry);
        ck.good(`✓ Bravo ! Ce menu convient : ${total()} €.`); ck.lock(); confetti();
        btn.hidden = true; nxt.hidden = false;
        body.querySelectorAll(".mn-dish").forEach(x => x.disabled = true);
      };
      nxt.onclick = () => { si++; play(); api.scrollTop?.(); };
    };
    play();
  });
}

function carte(body, act, api) {
  return new Promise(done => {
    const sel = {};
    body.innerHTML = api.intro(act.intro) +
      `<div class="amb-sent">${act.lines.map(l => `<label class="mn-line">${esc(l.label)} : <select data-c="${l.cat}" aria-label="${esc(l.label)}">${shuffle(act.dishes.filter(d => d.cat === l.cat)).map(d => `<option>${esc(d.name)}</option>`).join("")}</select></label>`).join("")}</div>
       <div class="mn-card carte"><h4>${esc(act.heading || "Menu du réveillon")}</h4><div id="out"></div></div>
       <div class="row"><button class="btn ghost" id="cp" type="button">Copier</button>
         <button class="btn ghost" id="png" type="button">Télécharger l'image</button>
         <span class="spacer"></span><button class="btn gold" id="ok" type="button">Continuer</button></div>`;
    const text = () => [act.heading || "Menu du réveillon", ...act.lines.map(l => `${l.label} : ${sel[l.cat]}`)];
    const upd = () => {
      body.querySelectorAll("select").forEach(s => sel[s.dataset.c] = s.value);
      body.querySelector("#out").innerHTML = text().slice(1).map(l => `<p>${esc(l)}</p>`).join("");
    };
    body.querySelectorAll("select").forEach(s => s.onchange = () => { upd(); say(s.value); });
    upd();
    body.querySelector("#cp").onclick = () => copy(text().join("\n"));
    body.querySelector("#png").onclick = () => png(text(), "ma-carte-de-menu.png");
    body.querySelector("#ok").onclick = () => done();
  });
}

async function copy(t) {
  try { await navigator.clipboard.writeText(t); toast("Menu copié !"); } catch (e) { toast("Copie impossible ici."); }
}

async function png(lines, name) {
  const W = 1080, pad = 80, lh = 64, cv = document.createElement("canvas"), cx = cv.getContext("2d");
  cv.width = W; cv.height = pad * 2 + 40 + lines.length * lh;
  cx.fillStyle = "#fffaf0"; cx.fillRect(0, 0, W, cv.height);
  cx.strokeStyle = "#e3b24d"; cx.lineWidth = 8; cx.strokeRect(24, 24, W - 48, cv.height - 48);
  cx.fillStyle = "#1b2a4a"; cx.textAlign = "center";
  lines.forEach((t, i) => {
    cx.font = i ? "34px Nunito, sans-serif" : "bold 52px Fraunces, Georgia, serif";
    cx.fillText(t, W / 2, pad + 30 + i * lh + (i ? 40 : 0), W - pad * 2);
  });
  const blob = await new Promise(r => cv.toBlob(r, "image/png"));
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
