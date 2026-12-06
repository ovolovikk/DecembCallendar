// Pour qui ? For each person: pick a gift (soft comment, never "wrong"), then build the sentence
// "Pour mon grand-père, j'offre un livre parce que c'est utile." (word order and article checked). Ends with the final card.
// JSON: { gifts: [{ id, text, emoji, adj }], profiles: [{ id, label, who, good: [ids], risky: [ids] }] }
import { el, esc, shuffle } from "../lib/util.js";
import { say } from "../lib/speech.js";
import { buildSentence } from "../lib/builder.js";

const COMMENT = { good: "Bonne idée !", ok: "Pourquoi pas…", risky: "Risqué…" };
const SWAP = { un: "une", une: "un", des: "un" };
export const wrongArticle = t => t.replace(/^(un|une|des)\s/, (m, a) => SWAP[a] + " ");

export default function pourqui(body, act, api) {
  return new Promise(async done => {
    const chosen = [];
    for (const [i, p] of act.profiles.entries()) {
      if (api.signal.aborted) return;
      body.innerHTML = api.intro(act.intro, `${act.title || "Pour qui ?"} · ${i + 1} / ${act.profiles.length}`);
      api.scrollTop();
      body.append(el("p", "pq-who", `🎁 ${esc(p.label)}`));
      const grid = el("div", "pq-gifts"); body.append(grid);
      const note = el("p", "pq-note"); note.setAttribute("aria-live", "polite"); body.append(note);
      const gift = await new Promise(res => {
        for (const g of shuffle(act.gifts)) {
          const b = el("button", "chip pq-g", `<span aria-hidden="true">${esc(g.emoji || "")}</span> ${esc(g.text)}`); b.type = "button"; b.dataset.g = g.id;
          b.onclick = () => {
            const fit = p.good?.includes(g.id) ? "good" : p.risky?.includes(g.id) ? "risky" : "ok";
            note.className = "pq-note fit-" + fit; note.textContent = act.comments?.[fit] || COMMENT[fit];
            grid.querySelectorAll(".pq-g").forEach(x => x.classList.toggle("sel", x === b));
            say(g.text);
            ok.hidden = false;
            res.g = g;
          };
          grid.append(b);
        }
        const ok = el("button", "btn gold", "J'offre ce cadeau"); ok.type = "button"; ok.hidden = true;
        const r = el("div", "row center"); r.append(ok); body.append(r);
        ok.onclick = () => { grid.querySelectorAll(".pq-g").forEach(x => { x.disabled = true; }); r.remove(); res(res.g); };
      });
      chosen.push({ p, g: gift });
      body.append(el("p", "song-k", "Maintenant, construis la phrase :"));
      const box = el("div", "bld"); body.append(box);
      const ck = api.checker(body, { onSolution: () => box.showSolution() });
      const blocks = [p.who, "j'offre", gift.text, "parce que", "c'est", gift.adj + "."];
      const wrong = wrongArticle(gift.text);
      api.item(await buildSentence(box, { blocks, extra: wrong !== gift.text ? [wrong] : [] }, ck));
      ck.lock();
      await new Promise(r => {
        const go = el("button", "btn gold", i === act.profiles.length - 1 ? "Ma carte de Noël" : "Personne suivante"); go.type = "button";
        ck.row.append(el("span", "spacer"), go); go.focus(); go.onclick = r;
      });
    }
    // Final card: what the student likes, and the gifts chosen.
    const op = api.shared.opinions || {}, name = id => act.gifts.find(g => g.id === id);
    const pickOf = c => Object.entries(op).filter(([, v]) => v === c).slice(0, 3).map(([id]) => name(id)).filter(Boolean);
    body.innerHTML = api.intro("Voici ta carte. Tu peux faire une capture d'écran pour la garder !", "Ma carte de Noël");
    const card = el("div", "pq-card", `<h3>🎄 Mes cadeaux de Noël</h3>
      <ul>${chosen.map(c => `<li>${esc(c.p.who)} ${esc(c.g.emoji || "")} <strong>${esc(c.g.text)}</strong></li>`).join("")}</ul>
      ${pickOf("adore").length ? `<p><b>J'adore recevoir :</b> ${pickOf("adore").map(g => esc(g.text)).join(", ")}</p>` : ""}
      ${pickOf("bof").length ? `<p><b>Bof :</b> ${pickOf("bof").map(g => esc(g.text)).join(", ")}</p>` : ""}`);
    body.append(card);
    api.answer("Mes cadeaux", chosen.map(c => `${c.p.who} ${c.g.text}`).join("\n"));
    const r = el("div", "row center"); const go = el("button", "btn gold", "Continuer"); go.type = "button"; go.onclick = () => done();
    r.append(go); body.append(r); go.focus();
  });
}
