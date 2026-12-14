// Ambiance (no right or wrong answers), two modes sharing the student's words through api.shared.
// "album": one photo at a time, put 2–6 words from the bank under it (drag, or tap the word → card → "Ajouter à la photo").
//          At the end: "Mon album d'ambiances" (the photos with their words), "Mes mots préférés" (top 3), PNG download.
// "phrase": a sentence from drop-down lists; the first list = the student's words first, then the rest of the bank,
//           in the feminine (agrees with « l'ambiance »); words with forAtmosphere: false are left out. Copy / PNG.
// JSON words: [{ fr, fem, ua, example, forAtmosphere }] (in "album"; "phrase" reads them from the album step).
import { el, esc, shuffle, toast } from "../lib/util.js";
import { say } from "../lib/speech.js";
import { dnd } from "../lib/dnd.js";

export default function ambiance(body, act, api) {
  return act.mode === "phrase" ? phrase(body, act, api) : album(body, act, api);
}

const sharedOf = api => (api.shared.ambiance ||= { words: [], photos: [] });

function album(body, act, api) {
  return new Promise(done => {
    const min = act.min || 2, max = act.max || 6;
    const bank = shuffle(act.words);
    const sh = sharedOf(api);
    sh.words = act.words;
    const picked = act.photos.map(() => []);
    let pi = 0;

    function screen() {
      const ph = act.photos[pi], mine = picked[pi];
      body.innerHTML = api.intro(act.intro, `${act.title || api.step} · ${pi + 1} / ${act.photos.length}`);
      const wrap = el("div", "amb");
      wrap.innerHTML = `<img class="amb-ph" src="${esc(api.asset(ph.img))}" alt="${esc(ph.alt || "")}">
        <p class="amb-q">${esc(act.question)}</p>
        <div class="amb-drop dnd-zone" role="group" aria-label="${esc(act.dropLabel || "Ça correspond à cette photo")}">
          <span class="amb-dl">${esc(act.dropLabel || "Ça correspond à cette photo")}</span><div class="amb-in"></div>
          <span class="amb-n"></span></div>
        <div class="amb-bank" aria-label="Les mots"></div>
        <div class="amb-card" hidden></div>`;
      body.appendChild(wrap);
      const inBox = wrap.querySelector(".amb-in"), bankBox = wrap.querySelector(".amb-bank"), card = wrap.querySelector(".amb-card");
      const row = el("div", "row");
      const next = el("button", "btn gold", pi === act.photos.length - 1 ? "Voir mon album" : "Photo suivante"); next.type = "button";
      row.append(el("span", "spacer"), next); body.appendChild(row);
      const hint = el("p", "fb"); hint.setAttribute("aria-live", "polite"); row.before(hint);

      const add = w => {
        if (mine.includes(w.fr)) return;
        if (mine.length >= max) { hint.className = "fb bad"; hint.textContent = `Six mots au maximum pour une photo.`; return; }
        mine.push(w.fr); say(w.fr); card.hidden = true; draw();
      };
      const open = w => {
        card.hidden = false;
        card.innerHTML = `<b>${esc(w.fr)}</b> <button class="link-btn" type="button" data-a="say">🔊</button>
          <span class="ua">${esc(w.ua)}</span>${w.example ? `<i>${esc(w.example)}</i>` : ""}
          <div class="row"><button class="btn ghost" type="button" data-a="x">Fermer</button>
          <button class="btn gold" type="button" data-a="add">${esc(act.addLabel || "Ajouter à la photo")}</button></div>`;
        card.querySelector('[data-a="say"]').onclick = () => say(w.fr);
        card.querySelector('[data-a="x"]').onclick = () => { card.hidden = true; };
        card.querySelector('[data-a="add"]').onclick = () => add(w);
        card.querySelector('[data-a="add"]').disabled = mine.includes(w.fr);
        card.scrollIntoView({ block: "nearest", behavior: "smooth" });
        say(w.fr);
      };
      function draw() {
        inBox.innerHTML = "";
        for (const fr of mine) {
          const b = el("button", "chip on", `${esc(fr)} <span aria-hidden="true">×</span>`); b.type = "button";
          b.setAttribute("aria-label", `${fr} (toucher pour enlever)`);
          b.onclick = () => { mine.splice(mine.indexOf(fr), 1); draw(); };
          inBox.appendChild(b);
        }
        bankBox.innerHTML = "";
        for (const w of bank) {
          const b = el("button", "chip amb-w dnd-item" + (mine.includes(w.fr) ? " used" : ""), esc(w.fr)); b.type = "button";
          b.dataset.fr = w.fr; b.disabled = mine.includes(w.fr);
          b.onclick = () => open(w);
          bankBox.appendChild(b);
        }
        wrap.querySelector(".amb-n").textContent = `${mine.length} / ${max}`;
        next.disabled = mine.length < min;
        hint.className = "fb"; hint.textContent = mine.length < min ? `Choisis au moins ${min} mots.` : "";
      }
      dnd(wrap, { item: ".amb-w", zone: ".amb-drop", select: false, signal: api.signal,
        onDrop: it => add(act.words.find(w => w.fr === it.dataset.fr)) });
      next.onclick = () => { if (mine.length < min) return; pi++; if (pi < act.photos.length) screen(); else albumView(); };
      draw();
      api.scrollTop?.();
    }

    function albumView() {
      sh.photos = act.photos.map((p, i) => ({ ...p, words: picked[i].slice() }));
      const count = {};
      picked.flat().forEach(w => { count[w] = (count[w] || 0) + 1; });
      sh.ranked = Object.keys(count).sort((a, b) => count[b] - count[a]);
      const fav = sh.ranked.slice(0, 3);
      body.innerHTML = api.intro(act.albumIntro || "Voici ton album. Bravo !", act.albumTitle || "Mon album d'ambiances");
      const grid = el("div", "amb-album");
      sh.photos.forEach(p => grid.appendChild(el("figure", "", `<img src="${esc(api.asset(p.img))}" alt="${esc(p.alt || "")}"><figcaption>${p.words.map(esc).join(" · ")}</figcaption>`)));
      body.appendChild(grid);
      body.appendChild(el("p", "amb-fav", `<b>Mes mots préférés :</b> ${fav.map(esc).join(", ")}`));
      const row = el("div", "row");
      const dl = el("button", "btn ghost", "Télécharger l'image"); dl.type = "button";
      dl.onclick = () => albumPng(api, sh.photos, fav).catch(() => toast("Impossible d'enregistrer ici. Fais une capture d'écran !"));
      const go = el("button", "btn gold", "Continuer"); go.type = "button"; go.onclick = () => done();
      row.append(dl, el("span", "spacer"), go); body.appendChild(row);
      api.scrollTop?.();
    }
    screen();
  });
}

function phrase(body, act, api) {
  return new Promise(done => {
    const sh = sharedOf(api);
    const words = (sh.words.length ? sh.words : act.words || []).filter(w => w.forAtmosphere !== false);
    const mine = (sh.ranked || []).map(fr => words.find(w => w.fr === fr)).filter(Boolean).slice(0, 4);
    const rest = words.filter(w => !mine.includes(w));
    const first = [...mine, ...rest].map(w => w.fem || w.fr);
    const lists = act.parts.map(p => (p.from === "words" ? first : p.options));
    body.innerHTML = api.intro(act.intro);
    const box = el("div", "amb-sent");
    let html = "";
    act.parts.forEach((p, i) => {
      html += esc(p.before || "") + `<select data-i="${i}" aria-label="${esc(p.label || "Choisis")}">${lists[i].map((o, k) =>
        `${k === mine.length && p.from === "words" && mine.length ? `<option disabled>──────</option>` : ""}<option>${esc(o)}</option>`).join("")}</select>` + esc(p.after || "");
    });
    box.innerHTML = html;
    body.appendChild(box);
    const out = el("p", "amb-out"); body.appendChild(out);
    const text = () => act.parts.map((p, i) => (p.before || "") + box.querySelector(`[data-i="${i}"]`).value + (p.after || "")).join("").replace(/\s+/g, " ").trim();
    const upd = () => { out.textContent = text(); };
    box.addEventListener("change", () => { upd(); say(text()); });
    upd();
    const row = el("div", "row");
    const cp = el("button", "btn ghost", "Copier"); cp.type = "button";
    cp.onclick = async () => { try { await navigator.clipboard.writeText(text()); toast("Copié !"); } catch { toast("Copie impossible ici."); } };
    const dl = el("button", "btn ghost", "Télécharger l'image"); dl.type = "button";
    dl.onclick = () => textPng(text()).catch(() => toast("Impossible d'enregistrer ici. Fais une capture d'écran !"));
    const go = el("button", "btn gold", "Continuer"); go.type = "button"; go.onclick = () => done();
    row.append(cp, dl, el("span", "spacer"), go); body.appendChild(row);
  });
}

/* ---------- PNG export (canvas, no server) ---------- */
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
function wrapText(ctx, text, x, y, w, lh) {
  let line = "";
  for (const word of text.split(" ")) {
    const t = line ? line + " " + word : word;
    if (ctx.measureText(t).width > w && line) { ctx.fillText(line, x, y); y += lh; line = word; } else line = t;
  }
  if (line) ctx.fillText(line, x, y);
  return y + lh;
}
async function save(cv, name) {
  const blob = await new Promise(r => cv.toBlob(r, "image/png"));
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
async function albumPng(api, photos, fav) {
  const W = 1200, cell = 560, pad = 26, capH = 110;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = 140 + 2 * (cell * 0.66 + capH + pad) + 90;
  const c = cv.getContext("2d");
  c.fillStyle = "#f8f1e4"; c.fillRect(0, 0, cv.width, cv.height);
  c.fillStyle = "#15203c"; c.font = "700 52px Fraunces, Georgia, serif"; c.fillText("Mon album d'ambiances", pad + 10, 86);
  const imgs = await Promise.all(photos.map(p => loadImg(api.asset(p.img))));
  photos.forEach((p, i) => {
    const x = pad + (i % 2) * (cell + pad + 30), y = 130 + Math.floor(i / 2) * (cell * 0.66 + capH + pad), h = cell * 0.66;
    const im = imgs[i], r = Math.max(cell / im.width, h / im.height), sw = cell / r, sh = h / r;
    c.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, x, y, cell, h);
    c.fillStyle = "#15203c"; c.font = "700 28px Nunito, Arial, sans-serif";
    wrapText(c, p.words.join(" · "), x, y + h + 40, cell, 34);
  });
  c.font = "700 30px Nunito, Arial, sans-serif"; c.fillStyle = "#a8323e";
  c.fillText("Mes mots préférés : " + fav.join(", "), pad + 10, cv.height - 40);
  await save(cv, "mon-album-d-ambiances.png");
}
async function textPng(text) {
  const cv = document.createElement("canvas"); cv.width = 1080; cv.height = 1080;
  const c = cv.getContext("2d");
  const g = c.createLinearGradient(0, 0, 0, 1080); g.addColorStop(0, "#1f3463"); g.addColorStop(1, "#15203c");
  c.fillStyle = g; c.fillRect(0, 0, 1080, 1080);
  c.fillStyle = "#e8b538"; c.font = "700 54px Fraunces, Georgia, serif"; c.fillText("Mon Noël en une phrase", 80, 160);
  c.fillStyle = "#fff"; c.font = "600 46px Nunito, Arial, sans-serif";
  wrapText(c, text, 80, 300, 920, 64);
  c.font = "80px serif"; c.fillText("🎄✨", 80, 980);
  await save(cv, "mon-noel.png");
}
