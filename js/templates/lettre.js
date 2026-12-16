// Une lettre au Père Noël: 4 steps of ready-made phrases, the letter writes itself on a sheet,
// then "Relis ta lettre", "Envoyer" (fold, red envelope, star seal, flies away), "Le saviez-vous ?", PNG.
// JSON: hello / behave / wishes / thanks / byes [{fr, ua, tone?}], names [{name, g}], gifts [{word, e, ua}],
//   introLine "Je m'appelle {name}." (optional), wishFrame "… {x}." (optional), giftFrame {"*"|tone: "… {g}."},
//   translate "UA" | "Traduire", saviez. "{e}" in a phrase is the feminine ending, from the chosen name.
// With "tone" on the hello phrases, the tone of the chosen hello filters the next steps.
import { esc, shuffle, toast, wait, reduced } from "../lib/util.js";
import { say } from "../lib/speech.js";
import { confetti } from "../lib/confetti.js";

const STEPS = [
  { title: "Le début", parts: [["hello", "Choisis le début de ta lettre"], ["name", "Choisis ton prénom"]] },
  { title: "Mon comportement", parts: [["behave", "Comment as-tu été cette année ?"]] },
  { title: "Mes souhaits", parts: [["wish", "Ton souhait"], ["gifts", "Choisis 1 ou 2 cadeaux"]] },
  { title: "Merci et au revoir", parts: [["thanks", "Dis merci"], ["bye", "Dis au revoir"]] },
];
const LIST = { hello: "hello", behave: "behave", wish: "wishes", thanks: "thanks", bye: "byes" };

export default function lettre(body, act, api) {
  return new Promise(done => {
    const key = "avent-lettre-" + api.asset("") + api.day;
    const mix = {};
    for (const k of [...Object.values(LIST), "names", "gifts"]) mix[k] = act.shuffle === false ? act[k] : shuffle(act[k]);
    let sel = { gifts: [] };
    try { sel = { gifts: [], ...JSON.parse(localStorage.getItem(key) || "{}") }; } catch (e) { /* ignore */ }
    const keep = () => { try { localStorage.setItem(key, JSON.stringify(sel)); } catch (e) { /* private mode */ } };
    const tone = () => act.hello.find(h => h.fr === sel.hello)?.tone;
    const fem = () => act.names.find(n => n.name === sel.name)?.g === "f";
    const g = s => String(s).replace(/\{e\}/g, sel.name ? (fem() ? "e" : "") : "(e)");
    const pool = k => mix[LIST[k]].filter(o => !o.tone || !tone() || o.tone === tone());
    const gift = w => act.gifts.find(x => x.word === w);

    const lines = () => {
      const wish = sel.wish ? (act.wishFrame || "{x}").replace("{x}", sel.wish) : "";
      const gs = sel.gifts.map(w => gift(w).word).join(" et ");
      const frame = act.giftFrame?.[tone()] || act.giftFrame?.["*"] || "Comme cadeau, j'aimerais {g}.";
      return [
        sel.hello || "",
        [act.introLine && sel.name ? act.introLine.replace("{name}", sel.name) : "", sel.behave ? g(sel.behave) : ""].filter(Boolean).join(" "),
        [wish && g(wish), gs ? g(frame.replace("{g}", gs).replace(sel.gifts.length < 2 ? "feraient" : "\u0000", "ferait")) : ""].filter(Boolean).join(" "),
        sel.thanks || "",
        sel.bye || "",
        sel.name || "",
      ];
    };
    let shown = [];
    const paint = sheet => {
      const ls = lines();
      sheet.innerHTML = ls.map((t, i) => `<p class="lt-l${i === 5 ? " sign" : ""}${t && t !== shown[i] && !reduced ? " new" : ""}">${esc(t)}</p>`).join("");
      shown = ls;
    };
    const sheetHtml = `<div class="lt-sheet" id="ltsheet" aria-live="polite" aria-label="Ta lettre"></div>`;
    const ready = i => STEPS[i].parts.every(([k]) => k === "gifts" ? sel.gifts.length > 0 : !!sel[k]);

    let step = 0;
    const draw = () => {
      const st = STEPS[step];
      body.innerHTML = api.intro(act.intro, `Étape ${step + 1} / 4 · ${st.title}`) +
        `<div class="lt-dots" aria-hidden="true">${STEPS.map((_, i) => `<i class="${i < step ? "done" : i === step ? "on" : ""}"></i>`).join("")}</div>
         <div class="lt-bg">${sheetHtml}</div><div class="lt-panel" id="panel"></div>
         <div class="row"><button class="btn ghost" id="prev" type="button"${step ? "" : " hidden"}>← Retour</button>
           <span class="spacer"></span><button class="btn gold" id="next" type="button">Suivant →</button></div>`;
      const sheet = body.querySelector("#ltsheet");
      shown = []; paint(sheet); shown = lines();
      body.querySelectorAll(".lt-l.new").forEach(x => x.classList.remove("new"));
      const panel = body.querySelector("#panel");
      const next = body.querySelector("#next");
      const refresh = () => { paint(sheet); next.disabled = !ready(step); keep(); };
      for (const [k, label] of st.parts) {
        const box = document.createElement("div");
        box.className = "lt-part";
        box.innerHTML = `<p class="lt-q">${esc(label)}</p>`;
        if (k === "name") {
          const row = document.createElement("div"); row.className = "lt-names";
          for (const n of mix.names) {
            const b = document.createElement("button");
            b.type = "button"; b.className = "chip lt-name"; b.textContent = n.name;
            b.setAttribute("aria-pressed", sel.name === n.name);
            b.onclick = () => {
              sel.name = n.name; say(n.name);
              row.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b));
              refresh();
            };
            row.appendChild(b);
          }
          box.appendChild(row);
        } else {
          const items = k === "gifts" ? mix.gifts.map(x => ({ fr: x.word, ua: x.ua, e: x.e })) : pool(k);
          for (const o of items) {
            const card = document.createElement("div");
            card.className = "lt-opt";
            const on = k === "gifts" ? sel.gifts.includes(o.fr) : sel[k] === o.fr;
            card.innerHTML = `<button class="lt-pick" type="button" aria-pressed="${on}">${o.e ? `<span class="e" aria-hidden="true">${esc(o.e)}</span>` : ""}<span>${esc(g(o.fr))}</span></button>
              <button class="lt-say" type="button" aria-label="Écouter">🔊</button>
              ${o.ua ? `<button class="lt-tr" type="button">${esc(act.translate || "UA")}</button><span class="lt-ua" hidden>${esc(o.ua)}</span>` : ""}`;
            card.querySelector(".lt-say").onclick = () => say(g(o.fr), true);
            const tr = card.querySelector(".lt-tr");
            if (tr) tr.onclick = () => { const u = card.querySelector(".lt-ua"); u.hidden = !u.hidden; };
            card.querySelector(".lt-pick").onclick = () => {
              if (k === "gifts") {
                const i = sel.gifts.indexOf(o.fr);
                if (i >= 0) sel.gifts.splice(i, 1);
                else if (sel.gifts.length >= 2) { toast("Deux cadeaux maximum : enlève d'abord un cadeau."); return; }
                else sel.gifts.push(o.fr);
              } else {
                const before = tone();
                sel[k] = o.fr;
                if (k === "hello" && before && tone() !== before) for (const x of ["behave", "wish", "thanks", "bye"]) delete sel[x];
              }
              say(g(o.fr));
              box.querySelectorAll(".lt-pick").forEach(b => {
                const t = b.closest(".lt-opt").dataset.fr;
                b.setAttribute("aria-pressed", k === "gifts" ? sel.gifts.includes(t) : sel[k] === t);
              });
              refresh();
            };
            card.dataset.fr = o.fr;
            box.appendChild(card);
          }
        }
        panel.appendChild(box);
      }
      next.disabled = !ready(step);
      body.querySelector("#prev").onclick = () => { step--; draw(); api.scrollTop?.(); };
      next.onclick = () => { if (step < 3) { step++; draw(); api.scrollTop?.(); } else review(); };
    };

    const review = () => {
      body.innerHTML = api.intro("Relis ta lettre. Tout est bon ? Tu peux encore changer une étape.", "Relis ta lettre") +
        `<div class="lt-bg" id="stage">${sheetHtml}</div>
         <div class="lt-steps" id="steps" hidden>${STEPS.map((s, i) => `<button class="chip" type="button" data-s="${i}">${i + 1}. ${esc(s.title)}</button>`).join("")}</div>
         <div class="row"><button class="btn ghost" id="mod" type="button">Modifier une étape</button>
           <span class="spacer"></span><button class="btn lt-send" id="send" type="button">Envoyer</button></div>`;
      const sheet = body.querySelector("#ltsheet");
      shown = lines(); paint(sheet);
      body.querySelector("#mod").onclick = () => { const s = body.querySelector("#steps"); s.hidden = !s.hidden; };
      body.querySelectorAll("#steps button").forEach(b => b.onclick = () => { step = +b.dataset.s; draw(); api.scrollTop?.(); });
      body.querySelector("#send").onclick = send;
      api.scrollTop?.();
    };

    const send = async () => {
      const text = lines();
      const stage = body.querySelector("#stage");
      body.querySelectorAll(".row, .lt-steps").forEach(x => x.remove());
      stage.insertAdjacentHTML("beforeend", `<div class="lt-env" aria-hidden="true"><div class="lt-label"></div><div class="lt-flap"></div><span class="lt-seal">★</span></div>`);
      const sheet = stage.querySelector("#ltsheet"), env = stage.querySelector(".lt-env");
      const t = ms => reduced ? Promise.resolve() : wait(ms);
      stage.classList.add("sending");
      stage.scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" });
      sheet.classList.add("fold"); await t(700);
      env.classList.add("in"); await t(500);
      sheet.classList.add("slide"); await t(700);
      env.querySelector(".lt-label").innerHTML = "Père Noël<br>33500 Libourne<br>France"; await t(600);
      env.classList.add("closed"); await t(600);
      env.classList.add("fly"); confetti(); await t(1000);
      body.innerHTML = api.intro("", "Lettre envoyée") +
        `<div class="lt-done"><p class="lt-big">Ta lettre est partie ! Le Père Noël est impatient de la lire.</p>
           <p class="small">(Simulation : ta lettre reste sur ton appareil.)</p></div>
         ${act.saviez ? `<div class="lt-know"><b>Le saviez-vous ?</b><p>${esc(act.saviez)}</p></div>` : ""}
         <div class="row"><button class="btn ghost" id="png" type="button">Télécharger ma lettre</button>
           <button class="btn ghost" id="again" type="button">Recommencer</button>
           <span class="spacer"></span><button class="btn gold" id="ok" type="button">Continuer</button></div>`;
      say("Ta lettre est partie ! Le Père Noël est impatient de la lire.");
      body.querySelector("#png").onclick = () => png(text);
      body.querySelector("#again").onclick = () => { sel = { gifts: [] }; keep(); step = 0; draw(); api.scrollTop?.(); };
      body.querySelector("#ok").onclick = () => done();
    };

    draw();
  });
}

async function png(lines) {
  try { await document.fonts.load("44px Caveat"); } catch (e) { /* fallback font */ }
  const W = 1080, pad = 90, lh = 64, cv = document.createElement("canvas"), cx = cv.getContext("2d");
  cx.font = "44px Caveat, cursive";
  const wrap = [];
  lines.forEach((t, i) => {
    if (!t) return;
    let cur = "";
    for (const w of t.split(" ")) {
      const nx = cur ? cur + " " + w : w;
      if (cx.measureText(nx).width > W - pad * 2 && cur) { wrap.push([cur, i]); cur = w; } else cur = nx;
    }
    wrap.push([cur, i]);
    if (i === 0 || i === 4) wrap.push(["", i]);
  });
  cv.width = W; cv.height = pad * 2 + wrap.length * lh;
  cx.fillStyle = "#fff"; cx.fillRect(0, 0, W, cv.height);
  cx.strokeStyle = "#dfe6ee"; cx.lineWidth = 2;
  for (let y = pad + lh - 14; y < cv.height - pad / 2; y += lh) { cx.beginPath(); cx.moveTo(pad / 2, y); cx.lineTo(W - pad / 2, y); cx.stroke(); }
  cx.fillStyle = "#1b2a4a"; cx.font = "44px Caveat, cursive";
  wrap.forEach(([t, i], n) => {
    cx.textAlign = i === 5 ? "right" : "left";
    cx.fillText(t, i === 5 ? W - pad : pad, pad + (n + 1) * lh - 26);
  });
  const blob = await new Promise(r => cv.toBlob(r, "image/png"));
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = "ma-lettre-au-pere-noel.png";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
