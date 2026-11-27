// Calendar screen: box of 24 doors, dates, stars, carnet, level & URL params.
import { $, el, esc, wait, reduced, starStr, toast } from "./lib/util.js";
import { say, setSound, soundOn, stop } from "./lib/speech.js";
import { makeClock, isUnlocked, todayDay } from "./lib/dates.js";
import { createStore } from "./lib/storage.js";
import { startSnow, pauseSnow } from "./lib/snow.js";
import { confetti } from "./lib/confetti.js";
import { runDay } from "./runner.js";
import { syncEnabled, linkUrl, linkedName, checkStatus, flush } from "./lib/sync.js";

const LEVELS = ["a2b1", "b2c1"];
const ORDER = [14, 3, 19, 8, 22, 1, 11, 24, 6, 17, 5, 20, 9, 13, 2, 23, 16, 10, 4, 21, 7, 15, 12, 18];
const WIDE = new Set([6, 13, 19]);
const LOCK = '<svg class="lock" viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 7V5a3.5 3.5 0 0 1 7 0v2"/><rect x="2.5" y="7" width="11" height="8" rx="2"/></svg>';

const params = new URLSearchParams(location.search);
const level = LEVELS.includes(params.get("level")) ? params.get("level") : "a2b1";
const teacher = params.get("teacher") === "1";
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
  for (const d of ORDER) {
    const st = status(d), info = dayInfo(d);
    const b = el("button", "door " + st);
    b.type = "button"; b.dataset.day = d;
    if (d === 24) b.classList.add("big"); else if (WIDE.has(d)) b.classList.add("w2");
    if (st === "opened" || st === "done") b.classList.add("ajar");
    if (d === today) b.classList.add("today");
    const label = { locked: "fermée", available: "à ouvrir", opened: "ouverte", done: "terminée" }[st];
    b.setAttribute("aria-label", `Jour ${d}, ${st === "locked" ? "" : info.title + ", "}${label}`);
    const c = d === 24 ? "c3" : "c" + (d % 3);
    b.innerHTML =
      `<span class="inside"><span class="ie">${st === "locked" ? "" : esc(info.emoji)}</span></span>` +
      `<span class="leaf ${c}"><span class="num">${d}</span>${st === "locked" ? LOCK : ""}</span>` +
      (d === today ? `<span class="tag">Aujourd'hui</span>` : "") +
      (st === "done" ? `<span class="stars" aria-hidden="true">${starStr(store.stars(d))}</span>` : "");
    b.addEventListener("click", () => onDoor(d, b));
    g.appendChild(b);
  }
  const n = store.openedCount();
  $("#count-n").textContent = n;
  $("#star-n").textContent = store.starTotal();
  $("#bar").style.width = (n / 24 * 100) + "%";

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
    btn.classList.add("opening");
    store.open(d);
    await wait(reduced ? 0 : 650);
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
  pauseSnow(true);
  document.body.style.overflow = "hidden";
  $("#sheet").scrollTop = 0;
  $("#close").focus();
}
export function closeModal() {
  session?.abort(); session = null;
  $("#modal").hidden = true; document.body.style.overflow = "";
  pauseSnow(false);
  stop();
  render();
  if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
}

async function openDay(d) {
  const info = dayInfo(d);
  openModal({ num: d, sub: `Jour ${d} · ${d} décembre`, title: info.title });
  let data = null;
  if (meta.available.includes(d)) {
    try {
      const r = await fetch(`content/${level}/day-${String(d).padStart(2, "0")}.json`, { cache: "no-cache" });
      if (r.ok) data = await r.json();
    } catch (e) { /* offline or missing */ }
  }
  if ($("#modal").hidden) return;
  if (!data) { soon(d, info); return; }
  $("#t-title").textContent = data.title || info.title;
  session = runDay(data, {
    body: $("#body"), steps: $("#steps"), sheet: $("#sheet"),
    teacher, now, year: meta.year, store, close: closeModal,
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
  z.innerHTML = `<span class="small" style="color:var(--snow-dim)">Effacer tout le progrès ?</span>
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
  startSnow($("#snow"));
  initSync();
}

/* ---------------- Telegram link ---------------- */
function drawTg() {
  const a = $("#tg-btn");
  if (!syncEnabled() || teacher) { a.hidden = true; return; }
  a.hidden = false;
  const name = linkedName();
  if (name) {
    a.textContent = `✅ Telegram · ${name}`;
    a.removeAttribute("href"); a.classList.add("linked");
    a.setAttribute("aria-label", `Connecté à Telegram : ${name}`);
  } else {
    a.textContent = "✈️ Se connecter à Telegram";
    a.href = linkUrl(); a.classList.remove("linked");
    a.removeAttribute("aria-label");
  }
}
async function refreshTg() {
  if (!syncEnabled() || teacher) return;
  await checkStatus();
  drawTg();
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
init();
