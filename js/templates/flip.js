// T15 Cartes à retourner: picture → phrase (or, with "photo", French word → photo),
// "Je connais / Je ne connais pas", unknown cards come back at the end.
// Idiom cards: optional "def" (French explanation) and "example" on the back, "ua" shown by a button
// under the card (label "uaLabel", default "UA"; "uaOpen": shown from the start). Without "image" the front shows
// the text itself; "img" (a photo file) puts the photo and the text on the front; "frontText": emoji + text on the front.
// "listen": a 🔊 button under the turned card. "backImage": word on the front, picture ("img" or emoji) + ua on the back.
// "genders": an « il / elle » switch above the card; cards then have "text" (il) and "f" (elle) when the forms differ.
import { say } from "../lib/speech.js";
import { reduced, esc, shuffle } from "../lib/util.js";

export default function flip(body, act, api) {
  return new Promise(done => {
    const cards = act.shuffle === false ? act.cards : shuffle(act.cards);
    const queue = cards.map(c => ({ c, again: false }));
    cards.forEach(c => { if (c.photo || c.img) new Image().src = api.asset(c.photo || c.img); });
    let pos = 0, seen = 0, ready = true, fem = false;
    const word = c => (fem && c.f) || c.text;
    body.innerHTML = api.intro(act.intro) + `
      <div class="flip-stage${act.backImage && act.cards.some(c => c.example) ? " tall" : ""}">
        ${act.genders ? `<div class="gsw" role="group" aria-label="il ou elle"><button type="button" class="on" data-g="m">il</button><button type="button" data-g="f">elle</button></div>` : ""}
        <div class="counter" id="fc"></div>
        <button class="flip" id="card" type="button" aria-label="Retourner la carte"><div class="flip-in">
          <div class="face front"><span class="e" id="fe"></span><span class="hint">Touche pour retourner</span></div>
          <div class="face back" id="fb"><div class="p" id="fp"></div></div>
        </div></button>
        <button class="link-btn" id="ls" type="button" hidden>🔊 Réécouter</button>
        <button class="link-btn" id="ua" type="button" hidden></button>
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
      if (c.photo) {
        // Word first, the photo is the "translation".
        $("#fe").className = "w"; $("#fe").textContent = c.text;
        $("#fb").classList.add("photo");
        $("#fp").innerHTML = `<img src="${esc(api.asset(c.photo))}" alt="${esc(c.text)}">`;
      } else if (c.def || c.example || c.ua) {
        if (c.img && !act.backImage) { $("#fe").className = "pic"; $("#fe").innerHTML = `<img src="${esc(api.asset(c.img))}" alt=""><b>${esc(c.text)}</b>`; }
        else if ((c.image || c.img) && act.backImage) { $("#fe").className = "w"; $("#fe").textContent = word(c); }
        else if (c.image && act.frontText) { $("#fe").className = "pic fx"; $("#fe").innerHTML = `<span class="e">${esc(c.image)}</span><b>${esc(word(c))}</b>`; }
        else if (c.image) { $("#fe").className = "e"; $("#fe").textContent = c.image; }
        else { $("#fe").className = "w"; $("#fe").textContent = word(c); }
        $("#fb").classList.remove("photo");
        $("#fp").innerHTML = (act.backImage && c.img ? `<img class="bpic" src="${esc(api.asset(c.img))}" alt="">` : act.backImage && c.image ? `<span class="bimg" aria-hidden="true">${esc(c.image)}</span>` : `<span class="idiom">${esc(word(c))}</span>`) +
          (c.def ? `<span class="def">${esc(c.def)}</span>` : "") +
          (c.example ? `<span class="ex">${esc(c.example)}</span>` : "") +
          (c.ua ? `<span class="ua"${act.uaOpen ? "" : " hidden"}>${esc(c.ua)}</span>` : "");
      } else {
        $("#fe").className = "e"; $("#fe").textContent = c.image;
        $("#fb").classList.remove("photo");
        $("#fp").textContent = c.text;
      }
      $("#fb").classList.toggle("rich", !c.photo && !!(c.def || c.example || c.ua));
      $("#ua").hidden = true; $("#ls").hidden = true;
      card.setAttribute("aria-label", c.photo ? `${c.text} — retourner la carte` : "Retourner la carte");
      if (c.photo) say(c.text);
      $("#fc").textContent = `${Math.min(seen + 1, cards.length)} / ${cards.length}` + (again ? " · on révise" : "");
    };
    card.onclick = e => {
      if (!ready || pos >= queue.length) return;
      const text = word(queue[pos].c);
      if (card.classList.contains("on")) return;
      card.classList.add("on"); card.setAttribute("aria-label", text);
      if (!queue[pos].c.photo) say(text);
      $("#known").hidden = false;
      $("#ls").hidden = !act.listen; { const ex = queue[pos].c.example; $("#ls").onclick = () => say(ex ? `${text}. ${ex}` : text, true); }
      if (queue[pos].c.ua) { $("#ua").hidden = false; $("#ua").textContent = $("#fp .ua")?.hidden === false ? "Masquer" : act.uaLabel || "UA"; }
    };
    $("#ua").onclick = () => {
      const u = $("#fp .ua"); if (!u) return;
      u.hidden = !u.hidden;
      $("#ua").textContent = u.hidden ? (act.uaLabel || "UA") : "Masquer";
    };
    const adv = known => {
      const cur = queue[pos];
      if (!cur.again) seen++;
      if (!known && !cur.again) queue.push({ ...cur, again: true });
      card.classList.remove("on");
      ready = false; $("#known").hidden = true; $("#ua").hidden = true;
      pos++; setTimeout(show, reduced ? 0 : 280);
    };
    body.querySelectorAll(".gsw button").forEach(b => b.onclick = () => {
      fem = b.dataset.g === "f";
      body.querySelectorAll(".gsw button").forEach(x => x.classList.toggle("on", x === b));
      const on = card.classList.contains("on"), wasReady = ready;
      show(); if (on) { card.classList.add("on"); $("#known").hidden = false; ready = wasReady; }
    });
    $("#yes").onclick = () => adv(true);
    $("#no").onclick = () => adv(false);
    $("#skip").onclick = () => done();
    show();
  });
}
