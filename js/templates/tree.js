// T21 Arbre de choix: successive A/B choices ending on a profile card.
// Profiles: { e, n (name), p (text), w (words), ua? (translations of w), f? (family) }.
// The result has Recommence, Voir tous les profils (the ones already found are open), UA and Partage ton profil.
import { el, esc, toast } from "../lib/util.js";
import { say } from "../lib/speech.js";
import { confetti } from "../lib/confetti.js";

const depthOf = n => n.r ? 0 : 1 + Math.max(depthOf(n.a), depthOf(n.b));

export default function tree(body, act, api) {
  return new Promise(done => {
    const total = depthOf(act.root);
    const key = "avent-tree-" + api.asset("") + api.day;
    const found = new Set(JSON.parse(localStorage.getItem(key) || "[]"));
    let node = act.root, path = [], back = [];
    const draw = () => {
      if (node.r) { result(node.r); return; }
      body.innerHTML = (act.intro && !path.length ? `<p class="instruction">${esc(act.intro)}</p>` : "") +
        api.intro(node.q, `Question ${path.length + 1} / ${total}`) +
        `<button class="link-btn" id="say" type="button" aria-label="Écouter la question">🔊 Écouter</button><div class="choices" id="ch"></div>` +
        (path.length ? `<button class="link-btn" id="back" type="button">← Retour</button>` : "");
      body.querySelector("#say").onclick = () => say(node.q, true);
      for (const k of ["a", "b"]) {
        const o = node[k];
        const b = el("button", "choice", `<span class="e" aria-hidden="true">${esc(o.e)}</span><span>${esc(o.t)}</span>`);
        b.type = "button";
        b.onclick = () => { say(o.t); back.push(node); path.push(o.t); node = o; draw(); };
        body.querySelector("#ch").appendChild(b);
      }
      const bk = body.querySelector("#back");
      if (bk) bk.onclick = () => { node = back.pop(); path.pop(); draw(); };
    };
    const card = (p, open) => open
      ? `<div class="tp-card"><span class="e" aria-hidden="true">${esc(p.e)}</span><b>${esc(p.n)}</b></div>`
      : `<div class="tp-card off" aria-label="Profil pas encore trouvé"><span class="e" aria-hidden="true">❔</span><b>???</b></div>`;
    const result = id => {
      const p = act.profiles[id];
      found.add(id); try { localStorage.setItem(key, JSON.stringify([...found])); } catch (e) { /* private mode */ }
      const name = p.n.charAt(0).toLowerCase() + p.n.slice(1);
      const share = act.share ? act.share.replace("{n}", name) : `Je suis ${name}. Et toi ?`;
      body.innerHTML = api.intro("Voilà qui tu es pendant les fêtes :", "Ton profil") +
        `<div class="profile"><span class="e" aria-hidden="true">${esc(p.e)}</span><h3>${esc(p.n)}</h3>
          ${p.f ? `<p class="tp-fam">Famille de profils : ${esc(p.f)}</p>` : ""}<p>${esc(p.p)}</p>
          <div class="words">${p.w.map((w, i) => `<span>${esc(w)}<i class="tp-ua" hidden>${esc(p.ua?.[i] || "")}</i></span>`).join("")}</div>
          ${p.ua ? `<button class="link-btn" id="ua" type="button">UA</button>` : ""}</div>
         <p class="small">Ton chemin : ${esc(path.join(" → "))}</p>
         <div class="tp-gal" id="gal" hidden></div>
         <div class="row"><button class="btn ghost" id="re" type="button">Recommence</button>
         <button class="btn ghost" id="all" type="button">Voir tous les profils</button>
         <button class="btn ghost" id="cp" type="button">Partage ton profil</button>
         <span class="spacer"></span><button class="btn gold" id="ok" type="button">Continuer</button></div>`;
      const $ = s => body.querySelector(s);
      $("#re").onclick = () => { node = act.root; path = []; back = []; draw(); };
      $("#ok").onclick = () => done();
      if ($("#ua")) $("#ua").onclick = () => {
        const on = $(".tp-ua").hidden;
        body.querySelectorAll(".tp-ua").forEach(x => x.hidden = !on);
        $("#ua").textContent = on ? "Masquer" : "UA";
      };
      $("#all").onclick = () => {
        const g = $("#gal");
        g.innerHTML = `<p class="small">${found.size} / ${Object.keys(act.profiles).length} profils trouvés</p><div>` +
          Object.entries(act.profiles).map(([k, q]) => card(q, found.has(k))).join("") + `</div>`;
        g.hidden = !g.hidden;
        if (!g.hidden) g.scrollIntoView({ block: "nearest", behavior: "smooth" });
      };
      $("#cp").onclick = async () => {
        try { await navigator.clipboard.writeText(share); toast("Copié : « " + share + " »"); }
        catch (e) { toast(share); }
      };
      say(p.n); confetti();
    };
    draw();
  });
}
