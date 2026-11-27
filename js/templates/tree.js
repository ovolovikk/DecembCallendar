// T21 Arbre de choix: successive A/B choices ending on a profile card.
import { el, esc, toast } from "../lib/util.js";
import { say } from "../lib/speech.js";
import { confetti } from "../lib/confetti.js";

export default function tree(body, act, api) {
  return new Promise(done => {
    let node = act.root, path = [];
    const draw = () => {
      if (node.r) { result(act.profiles[node.r]); return; }
      body.innerHTML = api.intro(node.q, `Choix ${path.length + 1}`) + `<div class="choices" id="ch"></div>`;
      for (const k of ["a", "b"]) {
        const o = node[k];
        const b = el("button", "choice", `<span class="e" aria-hidden="true">${esc(o.e)}</span><span>${esc(o.t)}</span>`);
        b.type = "button";
        b.onclick = () => { say(o.t); path.push(o.t); node = o; draw(); };
        body.querySelector("#ch").appendChild(b);
      }
    };
    const result = p => {
      const share = `${p.n} — ${p.p}\nMes mots : ${p.w.join(", ")}.`;
      body.innerHTML = api.intro("Voilà qui tu es pendant les fêtes :", "Ton profil") +
        `<div class="profile"><span class="e" aria-hidden="true">${esc(p.e)}</span><h3>${esc(p.n)}</h3><p>${esc(p.p)}</p>
          <div class="words">${p.w.map(w => `<span>${esc(w)}</span>`).join("")}</div></div>
         <p class="small">Ton chemin : ${esc(path.join(" → "))}</p>
         <div class="row"><button class="btn ghost" id="re" type="button">Recommence</button>
         <button class="btn ghost" id="cp" type="button">Compare avec un ami</button>
         <span class="spacer"></span><button class="btn gold" id="ok" type="button">Continuer</button></div>`;
      body.querySelector("#re").onclick = () => { node = act.root; path = []; draw(); };
      body.querySelector("#ok").onclick = () => done();
      body.querySelector("#cp").onclick = async () => {
        try { await navigator.clipboard.writeText(share); toast("Texte copié ! Envoie-le à un ami."); }
        catch (e) { toast("Copie impossible ici, sélectionne le texte du profil."); }
      };
      say(p.n); confetti();
    };
    draw();
  });
}
