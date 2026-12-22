// Calendar screen: 24 gifts under the tree, dates, stars, carnet, level & URL params.
import { $, el, esc, wait, reduced, starStr, toast } from "./lib/util.js";
import { say, setSound, soundOn, stop } from "./lib/speech.js";
import { makeClock, isUnlocked, todayDay } from "./lib/dates.js";
import { createStore } from "./lib/storage.js";
import { giftSvg, giftPlace } from "./lib/gifts.js";
import { confetti } from "./lib/confetti.js";
import { runDay } from "./runner.js";
import { syncEnabled, linkUrl, linkedName, checkStatus, flush, adoptCode } from "./lib/sync.js";

const LEVELS = ["a2b1", "b2c1"];
// Pretty links the teacher sends: …/intermediate/ and …/advanced/ (same page, see the Pages build).
const LEVEL_PATHS = { intermediate: "a2b1", advanced: "b2c1" };
// Telegram logo (Simple Icons, CC0).
const TG_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>';

const params = new URLSearchParams(location.search);
const teacher = params.get("teacher") === "1";
// Days in meta "preview" open only for the teacher (?teacher=1) or with ?preview=1, students see « Bientôt ».
const previewOk = teacher || params.get("preview") === "1";
if (!teacher) adoptCode(params);
const { level, levelFromLink } = pickLevel();

// The teacher sends one link per level. The first visit remembers it, so opening the site
// later from the plain address still shows the student their own level. Once linked to
// Telegram, the bot also remembers it for the student's other devices (see refreshTg).
function pickLevel() {
  const folder = location.pathname.split("/").filter(Boolean).pop();
  const fromUrl = params.get("level") || LEVEL_PATHS[folder];
  if (LEVELS.includes(fromUrl)) {
    if (!teacher) saveLevel(fromUrl);
    return { level: fromUrl, levelFromLink: true };
  }
  let saved = null;
  try { saved = localStorage.getItem("avent-level"); } catch (e) { /* storage blocked */ }
  return { level: LEVELS.includes(saved) ? saved : "a2b1", levelFromLink: false };
}
function saveLevel(lv) { try { localStorage.setItem("avent-level", lv); } catch (e) { /* ignore */ } }
const now = makeClock(params.get("date"));
const store = createStore(level, teacher);
let meta = { label: "", year: 2026, available: [], days: {} };
let celebrated = false;

const dayInfo = d => meta.days[d] || { title: `Jour ${d}`, emoji: "🎁" };
const unlocked = d => teacher || isUnlocked(now(), meta.year, d);
function status(d) {
  if (store.isDone(d)) return "done";
  if (store.isOpened(d)) return "opened";
  return unlocked(d) ? "available" : "locked";
}

/* ---------------- calendar ---------------- */
function render() {
  const g = $("#grid"); g.innerHTML = "";
  const today = teacher ? 0 : todayDay(now(), meta.year);
  for (let d = 1; d <= 24; d++) {
    const st = status(d), info = dayInfo(d);
    const b = el("button", "door " + st);
    b.type = "button"; b.dataset.day = d;
    b.style.cssText = giftPlace(d);
    if (d === today) b.classList.add("today");
    const label = { locked: "fermée", available: "à ouvrir", opened: "ouverte", done: "terminée" }[st];
    b.setAttribute("aria-label", `Jour ${d}, ${st === "locked" ? "" : info.title + ", "}${label}${st === "done" ? `, ${store.stars(d)} étoiles sur 3` : ""}`);
    b.innerHTML = giftSvg(d, st === "done" ? "done" : st === "opened" ? "open" : "closed") +
      (st === "done" ? `<span class="stars" aria-hidden="true">${starStr(store.stars(d))}</span>` : "");
    b.addEventListener("click", () => onDoor(d, b));
    g.appendChild(b);
  }
  const n = store.openedCount();
  $("#count-n").textContent = n;
  $("#star-n").textContent = store.starTotal();

  const dt = now();
  const txt = dt.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  $("#today-line").innerHTML = teacher
    ? "<strong>Mode professeur</strong> : toutes les cases sont ouvertes, le progrès n'est pas enregistré."
    : `Aujourd'hui, c'est le <strong>${esc(txt)}</strong>.`;

  const all = store.doneCount() === 24;
  $("#final").hidden = !all;
  if (all && !celebrated) { celebrated = true; confetti(); }
}

async function onDoor(d, btn) {
  const st = status(d);
  if (st === "locked") { toast(`Patience ! Cette case s'ouvre le ${d} décembre.`); return; }
  if (st === "available") {
    btn.classList.add("opened");
    btn.querySelector(".lid")?.classList.add("up");
    store.open(d);
    await wait(reduced ? 0 : 600);
  }
  openDay(d);
}

/* ---------------- modal ---------------- */
let lastFocus = null;
let session = null;

function openModal({ num, sub, title }) {
  lastFocus = document.activeElement;
  $("#t-num").textContent = num;
  $("#t-sub").textContent = sub;
  $("#t-title").textContent = title;
  $("#steps").innerHTML = "";
  $("#body").innerHTML = "";
  $("#modal").hidden = false;
  document.body.classList.add("modal-open");
  document.body.style.overflow = "hidden";
  $("#sheet").scrollTop = 0;
  $("#close").focus();
}
export function closeModal() {
  session?.abort(); session = null;
  $("#modal").hidden = true; document.body.style.overflow = "";
  document.body.classList.remove("modal-open");
  stop();
  render();
  if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
}

async function openDay(d) {
  const info = dayInfo(d);
  openModal({ num: d, sub: `Jour ${d} · ${d} décembre`, title: info.title });
  let data = null;
  if (meta.available.includes(d) || (previewOk && (meta.preview || []).includes(d))) {
    try {
      const r = await fetch(`content/${level}/day-${String(d).padStart(2, "0")}.json`, { cache: "no-cache" });
      if (r.ok) data = await r.json();
    } catch (e) { /* offline or missing */ }
  }
  if ($("#modal").hidden) return;
  if (!data) { soon(d, info); return; }
  $("#t-title").textContent = data.title || info.title;
  if (needsLink()) await askLink();
  if ($("#modal").hidden) return;
  session = runDay(data, {
    body: $("#body"), steps: $("#steps"), sheet: $("#sheet"),
    teacher, now, year: meta.year, store, close: closeModal,
    openCarnet: () => { session?.abort(); session = null; stop(); openCarnet(); },
    onFinish: () => flush(store),
    connectUrl: () => (syncEnabled() && !teacher && !linkedName() ? linkUrl() : null),
  });
}

function soon(d, info) {
  $("#body").innerHTML = `<div class="soon"><span class="e" aria-hidden="true">${esc(info.emoji)}</span>
    <p class="intro"><span class="k">Bientôt</span>Cette case se prépare encore. Reviens un peu plus tard !</p>
    <button class="btn gold" id="home" type="button">Retour au calendrier</button></div>`;
  $("#home").onclick = closeModal;
}

function openCarnet() {
  openModal({ num: "📒", sub: meta.label, title: "Carnet de mots" });
  const days = Object.keys(store.prog.vocab).map(Number).sort((a, b) => a - b);
  const body = $("#body");
  if (!days.length) {
    body.innerHTML = `<p class="intro"><span class="k">Vide pour l'instant</span>Termine une case : ses mots arrivent ici.</p>`;
    return;
  }
  const box = el("div", "carnet");
  box.innerHTML = `<p class="intro">Active le son en haut, puis touche un mot pour l'écouter.</p>` + days.map(d =>
    `<section><h3>Jour ${d} · ${esc(dayInfo(d).title)}</h3><div class="vw">${
      store.prog.vocab[d].map(w => `<button type="button">${esc(w)}</button>`).join("")}</div></section>`).join("");
  box.addEventListener("click", e => { const b = e.target.closest(".vw button"); if (b) say(b.textContent); });
  body.appendChild(box);
}

/* ---------------- controls ---------------- */
$("#close").onclick = closeModal;
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("#modal").hidden) closeModal(); });
$("#carnet-btn").onclick = openCarnet;
$("#sound").onclick = e => {
  setSound(!soundOn());
  const b = e.currentTarget, on = soundOn();
  b.setAttribute("aria-pressed", String(on));
  const label = on ? "Couper le son" : "Activer le son";
  b.setAttribute("aria-label", label); b.title = label;
  if (on) say("Le son est activé.");
};
function askReset() {
  const z = $("#reset-zone");
  z.innerHTML = `<span class="small">Effacer tout le progrès ?</span>
    <button class="link-btn danger" id="yes-reset" type="button">Oui, recommencer</button>
    <button class="link-btn" id="no-reset" type="button">Annuler</button>`;
  $("#yes-reset").onclick = () => { store.reset(); celebrated = false; restoreReset(); render(); toast("Le calendrier est remis à zéro."); };
  $("#no-reset").onclick = restoreReset;
  $("#no-reset").focus();
}
function restoreReset() {
  $("#reset-zone").innerHTML = `<button class="link-btn" id="reset" type="button">Recommencer</button>`;
  $("#reset").onclick = askReset;
}

async function init() {
  try {
    const r = await fetch(`content/${level}/meta.json`, { cache: "no-cache" });
    if (r.ok) meta = { ...meta, ...(await r.json()) };
  } catch (e) { /* keep defaults */ }
  $("#level-label").textContent = `${meta.label || level} · Français`;
  document.title = `Calendrier de l'Avent · ${meta.label || level}`;
  restoreReset();
  render();
  initSync();
}

/* ---------------- Telegram link ---------------- */
// Answer of the last status check: false = the bot does not know this browser. Unknown (offline) = no nagging.
let botKnows = null;
const needsLink = () => syncEnabled() && !teacher && !linkedName() && botKnows === false;

/** Before a day: this browser is not linked, so its stars would not reach the teacher. Resolves when the
 *  student is linked (we poll the bot) or chooses to play without sending. */
function askLink() {
  return new Promise(resolve => {
    const body = $("#body");
    body.innerHTML = `<div class="link-gate">
        <div class="lg-icon" aria-hidden="true">${TG_ICON}</div>
        <h3>Ta prof ne voit pas encore tes étoiles</h3>
        <p>Ce navigateur n'est pas connecté au bot Telegram. Connecte-le une fois : tes étoiles iront chez ta prof, même celles d'avant.</p>
        <a class="btn gold lg-go" href="${esc(linkUrl())}" target="_blank" rel="noopener">${TG_ICON}<span>Connecter Telegram</span></a>
        <p class="small lg-wait" hidden>Dans le bot, appuie sur <strong>Start</strong>, puis reviens ici. On vérifie…</p>
        <button class="lg-skip" type="button">Jouer sans envoyer à ma prof</button>
      </div>`;
    let t = null;
    const finish = () => { clearInterval(t); document.removeEventListener("visibilitychange", onVis); resolve(); };
    const check = async () => {
      if ($("#modal").hidden) { finish(); return; }
      await refreshTg();
      if (linkedName()) { toast("✓ Connecté ! Ta prof verra tes étoiles."); finish(); }
    };
    const onVis = () => { if (!document.hidden) check(); };
    document.addEventListener("visibilitychange", onVis);
    body.querySelector(".lg-go").addEventListener("click", () => {
      body.querySelector(".lg-wait").hidden = false;
      clearInterval(t); let n = 0;
      t = setInterval(() => { if (++n > 60) clearInterval(t); check(); }, 3000);
    });
    body.querySelector(".lg-skip").onclick = finish;
    body.querySelector(".lg-go").focus();
  });
}

function drawTg() {
  const a = $("#tg-btn");
  if (!syncEnabled() || teacher) { a.hidden = true; return; }
  a.hidden = false;
  const name = linkedName();
  // Once linked, progress comes back from the bot, so a local reset would only be undone.
  $("#reset-zone").hidden = !!name;
  if (name) {
    a.innerHTML = `${TG_ICON}<span>Telegram · ${esc(name)}</span>`;
    a.removeAttribute("href"); a.classList.add("linked");
    a.setAttribute("aria-label", `Connecté à Telegram : ${name}`);
  } else {
    a.innerHTML = `${TG_ICON}<span>Se connecter avec Telegram</span>`;
    a.href = linkUrl(); a.classList.remove("linked");
    a.removeAttribute("aria-label");
  }
}
async function refreshTg() {
  if (!syncEnabled() || teacher) return;
  const s = await checkStatus(levelFromLink ? level : null);
  if (s) botKnows = !!s.linked;
  drawTg();
  if (s?.linked) {
    // Another device of this student opened a teacher link: follow that level.
    if (!levelFromLink && s.level && s.level !== level && LEVELS.includes(s.level)) {
      saveLevel(s.level); location.reload(); return;
    }
    // Days finished on another device show up here too.
    if (store.mergeRemote(s.progress?.[level])) render();
  }
  flush(store);
}
function initSync() {
  drawTg();
  if (!syncEnabled() || teacher) return;
  refreshTg();
  // Coming back from Telegram after pressing "Démarrer".
  let polls = 0;
  $("#tg-btn").addEventListener("click", () => {
    if (linkedName()) return;
    polls = 0;
    const t = setInterval(async () => { await refreshTg(); if (linkedName() || ++polls > 40) clearInterval(t); }, 3000);
  });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshTg(); });
  addEventListener("online", () => flush(store));
}
// Big screens: the wide home scene is drawn for 1440×800. Zoom it to the window width, stretch it to the
// window height, and give the extra height to the gifts (up to ×1.3) so nothing floats in empty snow.
// Never shrinks: smaller windows keep the normal layout.
let fitted = "";
function fitScene() {
  // Phones and small windows: nothing to do (and no style writes while mobile Safari scrolls).
  if (innerWidth < 820 && !fitted) return;
  const wide = innerWidth >= 820;
  const k = wide ? Math.max(1, innerWidth / 1440) : 1;
  const w = innerWidth / k, h = Math.max(800, innerHeight / k);
  // 436 = space above the gifts band, 364 = its height, 900 = its width (see scene.css).
  const g = Math.max(1, Math.min(1.3, (h - 436) / 364, (w - 32) / 900));
  const key = `${k.toFixed(3)} ${h.toFixed(0)} ${g.toFixed(3)}`;
  if (key === fitted) return; // unchanged: don't touch styles (resize also fires on scroll in some browsers)
  fitted = key;
  const r = document.documentElement.style;
  r.setProperty("--k", k.toFixed(3));
  r.setProperty("--sh", h.toFixed(0) + "px");
  r.setProperty("--g", g.toFixed(3));
}
fitScene();
addEventListener("resize", fitScene);
init();
