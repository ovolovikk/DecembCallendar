// T14 Vidéo: privacy-enhanced YouTube embed + direct link, with "what to watch for" list.
import { el, esc } from "../lib/util.js";

export default function video(body, act, api) {
  return new Promise(done => {
    const id = encodeURIComponent(act.youtube);
    body.innerHTML = api.intro(act.intro) +
      (act.watchFor?.length ? `<div><p class="small" style="margin:0 0 4px"><strong>Pendant la vidéo, cherche :</strong></p>
        <ul class="watch">${act.watchFor.map(w => `<li>${esc(w)}</li>`).join("")}</ul></div>` : "") +
      `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${id}?rel=0&hl=fr" title="${esc(act.videoTitle || "Vidéo")}"
        loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
       <p class="small" style="margin:0">La vidéo ne marche pas ? <a href="https://youtu.be/${id}" target="_blank" rel="noopener">Ouvre-la sur YouTube</a>.</p>`;
    const row = el("div", "row"); row.append(el("span", "spacer"));
    const go = el("button", "btn gold", act.doneLabel || "J'ai regardé la vidéo"); go.type = "button";
    go.onclick = () => { body.querySelector("iframe")?.remove(); done(); };
    row.append(go); body.appendChild(row);
  });
}
