// T1 Memory: find word ↔ picture pairs. Mismatches are part of the game and don't cost stars.
import { el, esc, shuffle, wait, toast } from "../lib/util.js";
import { say } from "../lib/speech.js";
import { ornIcon } from "../lib/sapin.js";

// The picture side: an emoji ("image") or a drawn decoration ("icon": "boule:rouge").
const pic = p => p.icon ? ornIcon(...p.icon.split(":")) : esc(p.image);

export default function memory(body, act, api) {
  return new Promise(done => {
    const n = Math.min(act.count || 6, act.pairs.length);
    const pairs = shuffle(act.pairs).slice(0, n);
    const tiles = shuffle(pairs.flatMap((p, i) => [{ id: i, txt: p.word }, { id: i, txt: p.word, html: pic(p), emo: true, icon: !!p.icon }]));
    let open = [], moves = 0, found = 0, lock = false;
    body.innerHTML = api.intro(act.intro) +
      `<div class="row"><span class="counter" id="mv">0 coup</span><span class="spacer"></span><span class="counter" id="mf">0 / ${n} paires</span></div>
       <div class="mem${n > 6 ? " many" : ""}" id="mem"></div>`;
    const grid = body.querySelector("#mem");
    tiles.forEach((t, k) => {
      const b = el("button", "tile", `<div class="flip-in"><div class="face front"></div><div class="face back${t.emo ? " emo" : ""}${t.icon ? " icon" : ""}">${t.html ?? esc(t.txt)}</div></div>`);
      b.type = "button"; b.dataset.pair = t.id;
      b.setAttribute("aria-label", "Carte " + (k + 1));
      b.onclick = async () => {
        if (lock || b.classList.contains("on") || b.classList.contains("ok")) return;
        b.classList.add("on"); b.setAttribute("aria-label", t.emo ? "Image : " + t.txt : t.txt);
        if (!t.emo) say(t.txt);
        open.push([b, t]);
        if (open.length < 2) return;
        moves++; body.querySelector("#mv").textContent = moves + (moves > 1 ? " coups" : " coup");
        const [[b1, t1], [b2, t2]] = open; open = [];
        if (t1.id === t2.id) {
          b1.classList.add("ok"); b2.classList.add("ok"); found++;
          say(pairs[t1.id].word);
          body.querySelector("#mf").textContent = `${found} / ${n} paires`;
          if (found === n) { toast(`Bravo ! ${n} paires en ${moves} coups.`); await wait(1100); done(); }
        } else {
          lock = true; b1.classList.add("no"); b2.classList.add("no");
          await wait(900);
          [b1, b2].forEach(x => x.classList.remove("on", "no")); lock = false;
        }
      };
      grid.appendChild(b);
    });
    if (api.teacher) {
      const skip = el("button", "link-btn", "Mode prof : passer"); skip.type = "button";
      skip.onclick = () => done(); body.appendChild(skip);
    }
  });
}
