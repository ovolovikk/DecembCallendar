#!/usr/bin/env node
// Checks every content JSON: structure per activity type, correct answers present, ids consistent.
// Usage: node scripts/validate.mjs
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const contentDir = join(root, "content");
const TYPES = ["flip", "memory", "quiz", "poll", "drag", "points", "decor", "video", "swipe", "highlight", "sort", "tree", "read", "gaps", "order", "catch", "sapin", "voyage", "compare", "song", "salon", "sentence", "opinions", "pourqui", "write", "sudoku", "ambiance", "lettre", "crossword", "menu", "pret", "hiver"];
const PIECES = ["bonnet", "chapeau", "echarpe", "gants", "manteau", "pull", "bottes", "nez", "boutons", "sourire", "cailloux", "bras"];
const KINDS = ["etoile", "boule", "guirlande", "lumieres", "noeud", "pomme", "clochette", "sucre", "biscuit", "ange", "flocon", "faitmain", "tapis"];
const BALLS = ["rouge", "bleu", "or", "argent", "vert", "violet", "rose"];
const HOOK_IDS = ["h1", "h2", "h3", "m1", "m2", "m3", "b1", "b2", "b3", "b4", "b5"];
const SPOTS = ["top", "foot", "around", "gauche", "centre", "droite", "haut", "milieu", "bas"];
const kindOk = v => { const [k, c] = String(v).split(":"); return KINDS.includes(k) && (!c || BALLS.includes(c)); };
// Tree scene: { top, foot, around: [], hooks: { h1: "boule:rouge" } }
function checkTree(f, where, t) {
  if (t.top && t.top !== "etoile") err(f, `${where}.top: seulement "etoile"`);
  if (t.foot && t.foot !== "tapis") err(f, `${where}.foot: seulement "tapis"`);
  (t.around || []).forEach(k => { if (!["guirlande", "lumieres"].includes(k)) err(f, `${where}.around: « ${k} » ?`); });
  for (const [h, v] of Object.entries(t.hooks || {})) {
    if (!HOOK_IDS.includes(h)) err(f, `${where}.hooks: crochet inconnu « ${h} »`);
    if (!kindOk(v) || ["etoile", "tapis", "guirlande", "lumieres"].includes(v)) err(f, `${where}.hooks.${h}: décoration inconnue « ${v} »`);
  }
}
const COLORS = ["rouge", "bleu", "vert", "noir", "jaune", "orange", "blanc", "violet", "rose", "marron"];

let errors = 0, warnings = 0;
const pending = [];
const err = (f, m) => { errors++; console.error(`✗ ${f}: ${m}`); };
const warn = (f, m) => { warnings++; console.warn(`! ${f}: ${m}`); };
const str = v => typeof v === "string" && v.trim().length > 0;
const arr = (v, min = 1) => Array.isArray(v) && v.length >= min;
const uniq = a => new Set(a).size === a.length;

function checkPieces(f, where, pieces) {
  for (const [p, c] of Object.entries(pieces || {})) {
    if (!PIECES.includes(p)) err(f, `${where}: pièce inconnue « ${p} »`);
    if (typeof c === "string" && !COLORS.includes(c)) err(f, `${where}: couleur inconnue « ${c} »`);
  }
}

// Photos live next to the day file: content/<level>/img/…
let curDir = "";
function checkPhoto(f, where, p) {
  if (!/^img\/[\w.-]+\.(jpe?g|png|webp|svg)$/.test(p)) return err(f, `${where}: photo « ${p} » doit être img/nom.jpg`);
  if (!existsSync(join(curDir, p))) err(f, `${where}: photo introuvable « ${p} »`);
}

const checkers = {
  read(f, a, w) {
    if (!str(a.text)) return err(f, `${w}: "text" requis`);
    if ((a.text.match(/\*\*/g) || []).length % 2) err(f, `${w}: ** non fermés`);
  },
  gaps(f, a, w) {
    if (!arr(a.lines)) return err(f, `${w}: "lines" vide`);
    let n = 0;
    a.lines.forEach((l, i) => {
      if (!str(l.text)) return err(f, `${w}.lines[${i}]: "text" requis`);
      if ((l.text.match(/\{/g) || []).length !== (l.text.match(/\}/g) || []).length) err(f, `${w}.lines[${i}]: accolades non fermées`);
      for (const m of l.text.matchAll(/\{([^}]+)\}/g)) {
        n++;
        const o = m[1].split("|").map(s => s.trim());
        if (o.length < 2 || o.some(x => !x)) err(f, `${w}.lines[${i}]: « ${m[1]} » : au moins 2 options (la bonne en premier)`);
        if (!uniq(o)) err(f, `${w}.lines[${i}]: options en double « ${m[1]} »`);
      }
    });
    if (!n) err(f, `${w}: aucun trou {bonne|fausse}`);
  },
  flip(f, a, w) {
    if (!arr(a.cards)) return err(f, `${w}: "cards" vide`);
    a.cards.forEach((c, i) => {
      if (!(str(c.image) || str(c.photo) || str(c.img) || str(c.def) || str(c.ua)) || !str(c.text)) err(f, `${w}.cards[${i}]: "image" (ou "photo", ou "def") et "text" requis`);
      if (c.photo) checkPhoto(f, `${w}.cards[${i}]`, c.photo);
      if (c.img) checkPhoto(f, `${w}.cards[${i}]`, c.img);
    });
  },
  memory(f, a, w) {
    if (!arr(a.pairs, 2)) return err(f, `${w}: au moins 2 "pairs"`);
    a.pairs.forEach((p, i) => {
      if (!str(p.word) || !(str(p.image) || str(p.icon))) err(f, `${w}.pairs[${i}]: "word" et "image" (ou "icon") requis`);
      if (p.icon && !kindOk(p.icon)) err(f, `${w}.pairs[${i}]: icône inconnue « ${p.icon} »`);
    });
    if (!uniq(a.pairs.map(p => p.image || p.icon)) || !uniq(a.pairs.map(p => p.word))) err(f, `${w}: mots ou images en double`);
    if (a.count && a.count > a.pairs.length) err(f, `${w}: "count" > nombre de paires`);
  },
  quiz(f, a, w) {
    if (!arr(a.questions)) return err(f, `${w}: "questions" vide`);
    a.questions.forEach((q, i) => {
      const qw = `${w}.questions[${i}]`;
      if (!str(q.text) && !str(q.image) && !str(q.board) && !q.scene) err(f, `${qw}: il faut "text", "image", "board" ou "scene"`);
      if (!arr(q.options, 2)) err(f, `${qw}: au moins 2 options`);
      else {
        if (!q.options.includes(q.answer)) err(f, `${qw}: la réponse « ${q.answer} » n'est pas dans les options`);
        if (!uniq(q.options)) err(f, `${qw}: options en double`);
        (q.accept || []).forEach(o => { if (!q.options.includes(o)) err(f, `${qw}: "accept" « ${o} » n'est pas dans les options`); });
      }
      if (q.scene) checkPieces(f, qw + ".scene", q.scene.pieces);
    });
  },
  poll(f, a, w) {
    if (!str(a.question)) err(f, `${w}: "question" requis`);
    if (!arr(a.options, 2)) err(f, `${w}: au moins 2 options`);
  },
  drag(f, a, w) {
    if (!arr(a.pairs, 2)) return err(f, `${w}: au moins 2 "pairs"`);
    a.pairs.forEach((p, i) => {
      if (!str(p.text) || !(str(p.target) || str(p.photo) || str(p.def))) err(f, `${w}.pairs[${i}]: "text" et "target" (ou "photo", "def") requis`);
      if (p.photo) checkPhoto(f, `${w}.pairs[${i}]`, p.photo);
      if (p.poster) checkPhoto(f, `${w}.pairs[${i}].poster`, p.poster);
    });
    if (!uniq(a.pairs.map(p => p.target || p.photo || p.def))) err(f, `${w}: deux cibles identiques`);
  },
  points(f, a, w) {
    if (!a.scene?.name) err(f, `${w}: "scene.name" requis`);
    if (a.scene?.name === "sapin") checkTree(f, w + ".scene.pieces", a.scene.pieces || {});
    else checkPieces(f, w + ".scene", a.scene?.pieces);
    if (!arr(a.points, 2)) return err(f, `${w}: au moins 2 "points"`);
    a.points.forEach((p, i) => {
      if (!str(p.word)) err(f, `${w}.points[${i}]: "word" requis`);
      if (!(p.x >= 0 && p.x <= 100 && p.y >= 0 && p.y <= 100)) err(f, `${w}.points[${i}]: x et y en % (0–100)`);
    });
    if (!uniq(a.points.map(p => p.word))) err(f, `${w}: mots en double`);
    (a.questions || []).forEach((q, i) => {
      if (!str(q.text)) err(f, `${w}.questions[${i}]: "text" requis`);
      if (!a.points.some(p => p.word === q.word)) err(f, `${w}.questions[${i}]: « ${q.word} » n'est pas un des points`);
    });
    if (a.learn === false && !arr(a.questions)) err(f, `${w}: "learn": false demande des "questions"`);
  },
  sapin(f, a, w) {
    if (!arr(a.stickers)) return err(f, `${w}: "stickers" vide`);
    a.stickers.forEach((s, i) => {
      if (!KINDS.includes(s.kind) || !str(s.word)) err(f, `${w}.stickers[${i}]: "kind" connu et "word" requis`);
      if (s.color && !BALLS.includes(s.color)) err(f, `${w}.stickers[${i}]: couleur « ${s.color} » ?`);
    });
    const keys = a.stickers.map(s => s.kind + (s.color ? ":" + s.color : ""));
    if (!uniq(keys)) err(f, `${w}: décorations en double`);
    if (!arr(a.rounds)) return err(f, `${w}: "rounds" vide`);
    a.rounds.forEach((r, i) => {
      const rw = `${w}.rounds[${i}]`;
      if (!str(r.instruction)) err(f, `${rw}: "instruction" requis`);
      if (!keys.includes(r.item + (r.color ? ":" + r.color : ""))) err(f, `${rw}: « ${r.item}${r.color ? " " + r.color : ""} » n'est pas dans les décorations`);
      if (r.at && !SPOTS.includes(r.at)) err(f, `${rw}: "at" = ${SPOTS.join(" / ")}`);
      const fixed = { etoile: "top", tapis: "foot", guirlande: "around", lumieres: "around" }[r.item];
      if (fixed && r.at !== fixed) err(f, `${rw}: ${r.item} va seulement à « ${fixed} »`);
      if (r.count && !(Number.isInteger(r.count) && r.count > 0 && r.count <= HOOK_IDS.length)) err(f, `${rw}: "count" 1–${HOOK_IDS.length}`);
    });
  },
  decor(f, a, w) {
    if (!arr(a.stickers)) err(f, `${w}: "stickers" vide`);
    const avail = new Set((a.stickers || []).map(s => s.piece));
    (a.stickers || []).forEach((s, i) => { if (!PIECES.includes(s.piece) || !str(s.word)) err(f, `${w}.stickers[${i}]: "piece" connue et "word" requis`); });
    (a.colors || []).forEach(c => { if (!COLORS.includes(c)) err(f, `${w}: couleur inconnue « ${c} »`); });
    checkPieces(f, w + ".base", a.base);
    if (!arr(a.rounds)) return err(f, `${w}: "rounds" vide`);
    a.rounds.forEach((r, i) => {
      if (!str(r.instruction)) err(f, `${w}.rounds[${i}]: "instruction" requis`);
      if (!arr(r.require)) err(f, `${w}.rounds[${i}]: "require" vide`);
      (r.require || []).forEach(q => {
        if (!avail.has(q.piece)) err(f, `${w}.rounds[${i}]: « ${q.piece} » n'est pas dans les stickers`);
        if (q.color && !(a.colors || COLORS).includes(q.color)) err(f, `${w}.rounds[${i}]: couleur « ${q.color} » absente de la palette`);
      });
    });
  },
  order(f, a, w) {
    if (!arr(a.items, 2)) return err(f, `${w}: au moins 2 "items"`);
    const flat = a.items.flat();
    if (!flat.every(str)) err(f, `${w}: "items" = textes (ou groupes de textes)`);
    if (!uniq(flat)) err(f, `${w}: cartes en double`);
    if (a.youtube && !/^[\w-]{11}$/.test(a.youtube)) err(f, `${w}: "youtube" doit être l'identifiant de 11 caractères`);
  },
  catch(f, a, w) {
    if (!arr(a.words, 2)) return err(f, `${w}: au moins 2 "words" (mots de la vidéo)`);
    if (!arr(a.distractors, 1)) return err(f, `${w}: au moins 1 mot dans "distractors"`);
    const all = [...a.words, ...a.distractors];
    if (!all.every(str)) err(f, `${w}: "words" et "distractors" = textes`);
    if (!uniq(all)) err(f, `${w}: mots en double`);
  },
  video(f, a, w) {
    if (a.src) {
      if (!/^video\/[\w.-]+\.mp4$/.test(a.src)) err(f, `${w}: "src" doit être video/nom.mp4`);
      else if (!existsSync(join(curDir, a.src))) err(f, `${w}: vidéo introuvable « ${a.src} »`);
    }
    else if (!/^[\w-]{11}$/.test(a.youtube || "")) err(f, `${w}: "youtube" doit être l'identifiant de 11 caractères (ou "src" : un .mp4)`);
  },
  swipe(f, a, w) {
    if (!arr(a.cards)) return err(f, `${w}: "cards" vide`);
    a.cards.forEach((c, i) => {
      if (!str(c.text)) err(f, `${w}.cards[${i}]: "text" requis`);
      if (typeof c.answer !== "boolean") err(f, `${w}.cards[${i}]: "answer" doit être true (droite) ou false (gauche)`);
    });
  },
  voyage(f, a, w) {
    if (!arr(a.stops, 2)) return err(f, `${w}: au moins 2 "stops"`);
    if (!arr(a.words)) return err(f, `${w}: "words" vide`);
    const norm = s => String(s || "").replace(/[’ʼ]/g, "'").replace(/\s+/g, " ").trim().toLowerCase();
    const used = new Set();
    a.words.forEach((x, i) => {
      if (!str(x.word) || !str(x.def)) err(f, `${w}.words[${i}]: "word" et "def" requis`);
      if (!str(x.ua)) warn(f, `${w}.words[${i}]: pas de traduction "ua"`);
      if (x.image) {
        if (!/^img\/[\w.-]+\.(svg|jpe?g|png|webp)$/.test(x.image)) err(f, `${w}.words[${i}]: image « ${x.image} » doit être img/nom.svg`);
        else if (!existsSync(join(curDir, x.image))) err(f, `${w}.words[${i}]: image introuvable « ${x.image} »`);
      }
    });
    if (!uniq(a.words.map(x => x.word))) err(f, `${w}: mots en double`);
    if (!uniq(a.stops.map(s => s.id))) err(f, `${w}: ids d'étapes en double`);
    a.stops.forEach((s, i) => {
      const sw = `${w}.stops[${i}]`;
      if (!str(s.id) || !str(s.label) || !str(s.text)) err(f, `${sw}: "id", "label" et "text" requis`);
      if (!["ua", "fr"].includes(s.flag)) err(f, `${sw}: "flag" = ua ou fr`);
      if (!(s.lon >= -7 && s.lon <= 41 && s.lat >= 39 && s.lat <= 58)) err(f, `${sw}: "lon"/"lat" hors de la carte`);
      if ((String(s.text).match(/\*\*/g) || []).length % 2) err(f, `${sw}: ** non fermés`);
      for (const m of String(s.text).matchAll(/\*\*(.+?)\*\*/g)) {
        const x = a.words.find(x => norm(x.key || x.word) === norm(m[1]) || norm(x.word) === norm(m[1]));
        if (!x) err(f, `${sw}: mot en gras « ${m[1]} » sans fiche dans "words" (ajoute "key")`);
        else used.add(x.word);
      }
    });
    a.words.forEach(x => { if (!used.has(x.word)) err(f, `${w}: « ${x.word} » n'est en gras dans aucun texte`); });
  },
  compare(f, a, w) {
    const ch = a.choices || {};
    const ids = ["left", "down", "right"].map(d => ch[d]?.id);
    ["left", "down", "right"].forEach(d => { if (!str(ch[d]?.id) || !str(ch[d]?.label)) err(f, `${w}.choices.${d}: "id" et "label" requis`); });
    if (!arr(a.cards)) return err(f, `${w}: "cards" vide`);
    a.cards.forEach((c, i) => {
      if (!str(c.text)) err(f, `${w}.cards[${i}]: "text" requis`);
      if (!ids.includes(c.answer)) err(f, `${w}.cards[${i}]: "answer" = ${ids.join(" / ")}`);
      if (!str(c.explanation)) warn(f, `${w}.cards[${i}]: pas d'"explanation"`);
    });
    if (!uniq(a.cards.map(c => c.text))) err(f, `${w}: cartes en double`);
  },
  async song(f, a, w) {
    if (!/^audio\/[\w.-]+\.(m4a|mp3|mp4|ogg)$/.test(a.audio || "")) err(f, `${w}: "audio" doit être audio/nom.m4a`);
    else if (!existsSync(join(curDir, a.audio))) err(f, `${w}: audio introuvable « ${a.audio} »`);
    if (!["select", "type"].includes(a.mode)) err(f, `${w}: "mode" = select ou type`);
    if (!arr(a.gaps)) return err(f, `${w}: "gaps" vide`);
    a.gaps.forEach((g, i) => {
      if (!str(g.word) || !arr(g.options)) err(f, `${w}.gaps[${i}]: "word" et "options" requis`);
      else if (!uniq([g.word, ...g.options].map(x => x.toLowerCase()))) err(f, `${w}.gaps[${i}]: options en double`);
    });
    let text = a.lyrics;
    if (!str(text)) {
      if (!str(a.lyricsFile)) return err(f, `${w}: "lyrics" ou "lyricsFile" requis`);
      if (!existsSync(join(curDir, a.lyricsFile))) return err(f, `${w}: paroles introuvables « ${a.lyricsFile} » (à fournir)`);
      text = readFileSync(join(curDir, a.lyricsFile), "utf8");
    }
    const { markGaps } = await import("../js/lib/lyrics.js");
    markGaps(text, a.gaps).found.forEach((m, i) => { if (!m) err(f, `${w}.gaps[${i}]: « ${a.gaps[i].word} » absent des paroles`); });
  },
  async salon(f, a, w) {
    const { KINDS, ZONES } = await import(a.scene === "buche" ? "../js/lib/buche.js" : "../js/lib/salon.js");
    if (!arr(a.stickers)) return err(f, `${w}: "stickers" vide`);
    a.stickers.forEach((s, i) => { if (!KINDS.includes(s.kind) || !str(s.word)) err(f, `${w}.stickers[${i}]: "kind" (${KINDS.join(", ")}) et "word" requis`); });
    if (!uniq(a.stickers.map(s => s.kind))) err(f, `${w}: décorations en double`);
    if (!arr(a.rounds)) return err(f, `${w}: "rounds" vide`);
    a.rounds.forEach((r, i) => {
      const rw = `${w}.rounds[${i}]`;
      if (!str(r.instruction)) err(f, `${rw}: "instruction" requis`);
      if (!a.stickers.some(s => s.kind === r.item)) err(f, `${rw}: « ${r.item} » n'est pas dans les décorations`);
      if (!arr(r.zones) || r.zones.some(z => !ZONES[z])) err(f, `${rw}: "zones" parmi ${Object.keys(ZONES).join(", ")}`);
      else if ((r.count || r.atLeast) > r.zones.reduce((n, z) => n + ZONES[z].slots.length, 0)) err(f, `${rw}: pas assez de places pour "count" = ${r.count}`);
      if (r.min) err(f, `${rw}: "min" remplacé par "count" (nombre exact)`);
    });
  },
  sentence(f, a, w) {
    if (!arr(a.sentences)) return err(f, `${w}: "sentences" vide`);
    a.sentences.forEach((s, i) => { if (!arr(s.blocks, 2) || !s.blocks.every(str)) err(f, `${w}.sentences[${i}]: au moins 2 "blocks"`); if ((s.extra || []).some(x => s.blocks.includes(x))) err(f, `${w}.sentences[${i}]: un bloc "extra" est aussi dans "blocks"`); });
  },
  opinions(f, a, w) {
    if (!arr(a.items, 2)) err(f, `${w}: au moins 2 "items"`);
    else if (!uniq(a.items.map(i => i.id)) || a.items.some(i => !str(i.id) || !str(i.text))) err(f, `${w}: "id" et "text" uniques requis`);
    if (!arr(a.choices, 2)) err(f, `${w}: au moins 2 "choices"`);
  },
  pourqui(f, a, w) {
    if (!arr(a.gifts, 2) || !arr(a.profiles)) return err(f, `${w}: "gifts" et "profiles" requis`);
    const ids = a.gifts.map(g => g.id);
    a.gifts.forEach((g, i) => { if (!str(g.id) || !str(g.text) || !str(g.adj)) err(f, `${w}.gifts[${i}]: "id", "text", "adj" requis`); });
    a.profiles.forEach((p, i) => {
      if (!str(p.label) || !str(p.who)) err(f, `${w}.profiles[${i}]: "label" et "who" requis`);
      [...(p.good || []), ...(p.risky || [])].forEach(id => { if (!ids.includes(id)) err(f, `${w}.profiles[${i}]: cadeau inconnu « ${id} »`); });
    });
  },
  write(f, a, w) { if (!str(a.question)) err(f, `${w}: "question" requis`); },
  ambiance(f, a, w) {
    if (a.mode === "phrase") {
      if (!arr(a.parts)) return err(f, `${w}: "parts" requis`);
      a.parts.forEach((p, i) => { if (p.from !== "words" && !arr(p.options, 2)) err(f, `${w}.parts[${i}]: "options" (2+) ou "from": "words"`); });
      return;
    }
    if (!arr(a.photos)) err(f, `${w}: "photos" requis`);
    (a.photos || []).forEach((p, i) => { checkPhoto(f, `${w}.photos[${i}]`, p.img); if (!str(p.alt)) warn(f, `${w}.photos[${i}]: pas d'"alt"`); });
    if (!arr(a.words, 6)) err(f, `${w}: au moins 6 "words"`);
    (a.words || []).forEach((x, i) => { if (!str(x.fr) || !str(x.ua) || !str(x.fem)) err(f, `${w}.words[${i}]: "fr", "fem" et "ua" requis`); });
  },
  sudoku(f, a, w) {
    const n = a.solution?.length;
    if (!arr(a.solution) || !arr(a.grid) || a.grid.length !== n) return err(f, `${w}: "grid" et "solution" de même taille requis`);
    const want = [...Array(n)].map((_, i) => String(i + 1)).join("");
    const sorted = s => [...s].sort().join("");
    const rows = a.solution, cols = rows.map((_, c) => rows.map(r => r[c]).join(""));
    const b = Math.sqrt(n), boxes = [];
    for (let i = 0; i < n; i++) { let s = ""; for (let k = 0; k < n; k++) s += rows[Math.floor(i / b) * b + Math.floor(k / b)][(i % b) * b + (k % b)]; boxes.push(s); }
    if (![...rows, ...cols, ...boxes].every(s => sorted(s) === want)) err(f, `${w}: "solution" n'est pas un sudoku valide`);
    a.grid.forEach((r, i) => [...r].forEach((ch, j) => { if (/\d/.test(ch) && ch !== rows[i][j]) err(f, `${w}: case ${i + 1},${j + 1} ≠ solution`); }));
    if (!arr(a.symbols) || a.symbols.length !== n) err(f, `${w}: ${n} "symbols" requis`);
  },
  highlight(f, a, w) {
    if (!str(a.text)) return err(f, `${w}: "text" requis`);
    const n = (a.text.match(/\[[^\]]+\]/g) || []).length;
    if (!n) err(f, `${w}: aucun mot [entre crochets] à trouver`);
    if ((a.text.match(/\[/g) || []).length !== (a.text.match(/\]/g) || []).length) err(f, `${w}: crochets non fermés`);
  },
  sort(f, a, w) {
    if (!arr(a.baskets, 2) || a.baskets.length > 5) err(f, `${w}: 2 à 5 "baskets"`);
    const ids = (a.baskets || []).map(b => b.id);
    if (!uniq(ids)) err(f, `${w}: ids de paniers en double`);
    (a.baskets || []).forEach((b, i) => { if (!str(b.id) || !str(b.label)) err(f, `${w}.baskets[${i}]: "id" et "label" requis`); });
    if (!arr(a.items, 2)) return err(f, `${w}: au moins 2 "items"`);
    a.items.forEach((it, i) => {
      if (!str(it.text)) err(f, `${w}.items[${i}]: "text" requis`);
      if (!ids.includes(it.basket)) err(f, `${w}.items[${i}]: panier « ${it.basket} » inconnu`);
    });
    if (a.feedback && !["instant", "end"].includes(a.feedback)) err(f, `${w}: "feedback" = "instant" ou "end"`);
  },
  crossword(f, a, w) {
    if (!arr(a.grid) || !arr(a.words)) return err(f, `${w}: "grid" et "words" requis`);
    const g = a.grid, used = new Set();
    for (const x of a.words) {
      if (!/^[A-Z]+$/.test(x.answer || "") || !str(x.clue) || !str(x.display)) { err(f, `${w}: mot incomplet (${x.answer})`); continue; }
      for (let j = 0; j < x.answer.length; j++) {
        const r = x.row - 1 + (x.dir === "down" ? j : 0), c = x.col - 1 + (x.dir === "down" ? 0 : j);
        if (g[r]?.[c] !== x.answer[j]) err(f, `${w}: ${x.answer} ne correspond pas à la grille (lettre ${j + 1})`);
        used.add(r + "," + c);
      }
    }
    g.forEach((row, r) => [...row].forEach((ch, c) => { if (ch !== "." && !used.has(r + "," + c)) err(f, `${w}: lettre hors mot (${r + 1}, ${c + 1})`); }));
  },
  menu(f, a, w) {
    if (!arr(a.dishes) || a.dishes.some(d => !str(d.name) || !str(d.cat) || typeof d.price !== "number")) err(f, `${w}: "dishes" [{name, cat, price}] requis`);
    if (a.mode === "contraintes") for (const s of a.scenarios || []) {
      const sol = (s.solution || []).map(n => a.dishes.find(d => d.name === n));
      if (sol.some(d => !d)) { err(f, `${w}: solution inconnue (${s.title})`); continue; }
      const bad = sol.find(d => (s.ban || []).some(t => d.tags.includes(t)) || (s.need || []).some(t => !d.tags.includes(t)));
      if (bad) err(f, `${w}: la solution de « ${s.title} » contient ${bad.name}`);
      if (sol.reduce((x, d) => x + d.price, 0) > s.budget) err(f, `${w}: la solution de « ${s.title} » dépasse le budget`);
    }
  },
  hiver(f, a, w) {
    const imgs = (list, k) => list.forEach((x, i) => { if (!str(x.text)) err(f, `${w} ${k}[${i}]: "text" requis`); if (x.img) checkPhoto(f, `${w} ${k}[${i}]`, x.img); });
    if (a.mode === "portes" || a.mode === "plans") {
      if (!arr(a.items, a.pick || 3)) return err(f, `${w}: "items" requis`);
      imgs(a.items, "items");
      if (a.mode === "portes" && !arr(a.reasons, 2)) err(f, `${w}: "reasons" requis`);
      if (a.mode === "plans") a.items.forEach((x, i) => { if (!arr(x.blocks, 2)) err(f, `${w}[${i}]: "blocks" requis`); });
    } else if (a.mode === "decembre") {
      if (!arr(a.rows)) return err(f, `${w}: "rows" requis`);
      a.rows.forEach((r, k) => imgs(r.options || [], `rows[${k}]`));
    } else if (a.mode === "retour") {
      (a.items || []).forEach((x, i) => { if ((x.text || "").split("___").length !== 2 || !str(x.good) || !arr(x.bad) || x.bad.includes(x.good)) err(f, `${w}[${i}]: "text" avec un seul ___, "good" et "bad" requis`); });
    } else if (a.mode !== "carte") err(f, `${w}: "mode" inconnu`);
  },
  pret(f, a, w) {
    if (!["faire", "paniers", "situations", "resultat"].includes(a.mode)) return err(f, `${w}: "mode" inconnu`);
    const list = a.mode === "resultat" ? a.profiles : a.items;
    if (!arr(list)) return err(f, `${w}: liste vide`);
    list.forEach((x, i) => {
      if (!str(x.text)) err(f, `${w}[${i}]: "text" requis`);
      if (x.img) checkPhoto(f, `${w}[${i}]`, x.img);
      if (a.mode === "paniers" && !(a.baskets || []).some(b => b.id === x.basket)) err(f, `${w}[${i}]: panier « ${x.basket} » inconnu`);
      if (a.mode === "situations" && !arr(x.options, 2)) err(f, `${w}[${i}]: "options" requis (la bonne en premier)`);
    });
    if (a.mode === "resultat" && (!(a.max > 0) || a.profiles[0].from !== 0)) err(f, `${w}: "max" requis et premier profil "from": 0`);
  },
  lettre(f, a, w) {
    for (const k of ["hello", "behave", "wishes", "thanks", "byes"]) {
      if (!arr(a[k])) { err(f, `${w}: "${k}" requis`); continue; }
      a[k].forEach((o, i) => { if (!str(o.fr)) err(f, `${w}: ${k}[${i}].fr requis`); });
    }
    const tones = new Set((a.hello || []).map(o => o.tone).filter(Boolean));
    for (const t of tones) for (const k of ["behave", "wishes", "thanks", "byes"]) if (!(a[k] || []).some(o => o.tone === t)) err(f, `${w}: aucune phrase "${k}" pour le ton « ${t} »`);
    if (!arr(a.names) || a.names.some(n => !str(n.name) || !["m", "f"].includes(n.g))) err(f, `${w}: "names" [{name, g: m|f}] requis`);
    if (!arr(a.gifts) || a.gifts.some(x => !str(x.word))) err(f, `${w}: "gifts" [{word}] requis`);
  },
  tree(f, a, w) {
    const walk = (n, path, depth) => {
      if (n.r) { if (!a.profiles?.[n.r]) err(f, `${w}: profil « ${n.r} » manquant (${path})`); return; }
      if (!str(n.q)) err(f, `${w}: question manquante (${path || "racine"})`);
      for (const k of ["a", "b"]) {
        if (!n[k]) { err(f, `${w}: branche "${k}" manquante (${path || "racine"})`); continue; }
        if (!str(n[k].t) || !str(n[k].e)) err(f, `${w}: "t" et "e" requis (${path}${k})`);
        if (depth > 6) { err(f, `${w}: arbre trop profond`); return; }
        walk(n[k], path + k, depth + 1);
      }
    };
    if (!a.root) return err(f, `${w}: "root" requis`);
    walk(a.root, "", 0);
    for (const [id, p] of Object.entries(a.profiles || {})) {
      if (!str(p.n) || !str(p.p) || !arr(p.w)) err(f, `${w}: profil « ${id} » incomplet (n, p, w)`);
    }
  },
};

for (const level of readdirSync(contentDir, { withFileTypes: true }).filter(d => d.isDirectory() && d.name !== "memes").map(d => d.name)) {
  const dir = join(contentDir, level);
  curDir = dir;
  const metaFile = join(dir, "meta.json");
  let meta;
  try { meta = JSON.parse(readFileSync(metaFile, "utf8")); }
  catch (e) { err(`${level}/meta.json`, e.message); continue; }
  if (meta.level !== level) err(`${level}/meta.json`, `"level" doit être "${level}"`);
  if (!str(meta.label)) err(`${level}/meta.json`, `"label" requis`);
  if (!Number.isInteger(meta.year)) err(`${level}/meta.json`, `"year" requis`);
  const files = readdirSync(dir).filter(n => /^day-\d{2}\.json$/.test(n));
  for (const d of [...(meta.available || []), ...(meta.preview || [])]) {
    if (!existsSync(join(dir, `day-${String(d).padStart(2, "0")}.json`))) err(`${level}/meta.json`, `jour ${d} dans "available" mais fichier absent`);
  }
  for (const name of files) {
    const f = `${level}/${name}`;
    const num = Number(name.slice(4, 6));
    let data;
    try { data = JSON.parse(readFileSync(join(dir, name), "utf8")); }
    catch (e) { err(f, `JSON invalide : ${e.message}`); continue; }
    if (data.day !== num) err(f, `"day" = ${data.day}, attendu ${num}`);
    if (data.level !== level) err(f, `"level" = ${data.level}, attendu ${level}`);
    if (!str(data.title)) err(f, `"title" requis`);
    if (!(meta.available || []).includes(num) && !(meta.preview || []).includes(num)) warn(f, `pas dans meta.available : la case affichera « Bientôt »`);
    if (!arr(data.vocab)) err(f, `"vocab" requis (6–10 mots)`);
    else if (data.vocab.length < 6 || data.vocab.length > 10) warn(f, `"vocab" a ${data.vocab.length} mots (conseillé : 6–10)`);
    if (!arr(data.activities)) { err(f, `"activities" vide`); continue; }
    data.activities.forEach((a, i) => {
      const w = `activities[${i}] (${a.type})`;
      if (!TYPES.includes(a.type)) return err(f, `${w}: type inconnu`);
      pending.push(checkers[a.type](f, a, w));
    });
    if (data.review) warn(f, `à relire : ${data.review}`);
  }
}

await Promise.all(pending);
console.log(errors ? `\n${errors} erreur(s), ${warnings} avertissement(s).` : `✓ Contenu valide (${warnings} avertissement(s)).`);
process.exit(errors ? 1 : 0);
