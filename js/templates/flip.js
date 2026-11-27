// T15 Cartes à retourner: picture → phrase, "Je connais / Je ne connais pas", unknown cards come back at the end.
import { say } from "../lib/speech.js";
import { reduced } from "../lib/util.js";

export default function flip(body, act, api) {
  return new Promise(done => {
    const cards = act.cards;
    const queue = cards.map(c => ({ c, again: false }));
    let pos = 0, seen = 0, ready = true;
    body.innerHTML = api.intro(act.intro) + `
      <div class="flip-stage">
        <div class="counter" id="fc"></div>
        <button class="flip" id="card" type="button" aria-label="Retourner la carte"><div class="flip-in">
          <div class="face front"><span class="e" id="fe"></span><span class="hint">Touche pour retourner</span></div>
          <div class="face back"><div class="p" id="fp"></div></div>
        </div></button>
        <div class="row center" id="known" hidden>
          <button class="btn ghost" id="no" type="button">Je ne connais pas</button>
          <button class="btn gold" id="yes" type="button">Je connais</button>
        </div>
        <button class="link-btn" id="skip" type="button">Passer à l'étape suivante</button>
      </div>`;
    const $ = s => body.querySelector(s);
    const card = $("#card");
    const show = () => {
      if (pos >= queue.length) { done(); return; }
      const { c, again } = queue[pos];
      ready = true;
      card.classList.remove("on");
      $("#known").hidden = true;
      $("#fe").textContent = c.image;
      $("#fp").textContent = c.text;
      card.setAttribute("aria-label", "Retourner la carte");
      $("#fc").textContent = `${Math.min(seen + 1, cards.length)} / ${cards.length}` + (again ? " · on révise" : "");
    };
    card.onclick = e => {
      if (!ready || pos >= queue.length) return;
      const text = queue[pos].c.text;
      if (card.classList.contains("on")) return;
      card.classList.add("on"); card.setAttribute("aria-label", text); say(text);
      $("#known").hidden = false;
    };
    const adv = known => {
      const cur = queue[pos];
      if (!cur.again) seen++;
      if (!known && !cur.again) queue.push({ ...cur, again: true });
      card.classList.remove("on");
      ready = false; $("#known").hidden = true;
      pos++; setTimeout(show, reduced ? 0 : 280);
    };
    $("#yes").onclick = () => adv(true);
    $("#no").onclick = () => adv(false);
    $("#skip").onclick = () => done();
    show();
  });
}
