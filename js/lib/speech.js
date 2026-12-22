// Web Speech API (fr-FR). Sound is off by default; `force` speaks anyway (explicit 🔊 buttons).
// Works around Chrome/Safari quirks: cancel() right before speak() drops the utterance,
// utterances get garbage-collected mid-speech, and the engine sometimes hangs in "speaking".
import { toast } from "./util.js";

let enabled = false;
let voice = null;
let current = null;      // keep a reference: Chrome drops unreferenced utterances
let warned = false;

// Natural-sounding French voices first; novelty macOS voices (Grandma, Rocko…) last.
const PREFERRED = [/google.*fran/i, /^thomas/i, /^amélie|^amelie/i, /^marie/i, /^audrey/i, /^aurélie|^aurelie/i, /^daniel/i, /microsoft.*(denise|henri|julie|paul)/i];
const NOVELTY = /grandma|grandpa|rocko|eddy|flo|reed|sandy|shelley|bad news|bubbles|jester|organ|whisper|zarvox|trinoids|superstar|bells|boing|albert|cellos|wobble|junior|ralph|fred|kathy/i;

function pickVoice() {
  try {
    const fr = speechSynthesis.getVoices().filter(v => /^fr/i.test(v.lang));
    if (!fr.length) return;
    const frFR = fr.filter(v => /^fr[-_]FR/i.test(v.lang));
    for (const re of PREFERRED) {
      const v = frFR.find(x => re.test(x.name)) || fr.find(x => re.test(x.name));
      if (v) { voice = v; return; }
    }
    voice = frFR.find(v => !NOVELTY.test(v.name)) || fr.find(v => !NOVELTY.test(v.name)) || fr[0];
  } catch (e) { /* no speech */ }
}
if ("speechSynthesis" in window) {
  pickVoice();
  speechSynthesis.addEventListener?.("voiceschanged", pickVoice);
}

export const canSpeak = () => "speechSynthesis" in window;
export const soundOn = () => enabled;
export function setSound(v) { enabled = !!v; if (!enabled) stop(); }

function warnOnce() {
  if (warned) return;
  warned = true;
  toast("Le son ne marche pas ici. Vérifie le volume, ou essaie un autre navigateur.");
}

function speakNow(text, rate, retry) {
  const s = speechSynthesis;
  if (!voice) pickVoice();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = voice?.lang || "fr-FR"; u.rate = rate;
  if (voice) u.voice = voice;
  current = u;
  let started = false;
  u.onstart = () => { started = true; };
  u.onend = () => { if (current === u) current = null; };
  u.onerror = e => {
    if (e.error === "canceled" || e.error === "interrupted") return;
    if (e.error === "not-allowed") return; // no user gesture yet (autoplay rule)
    warnOnce();
  };
  try { s.resume(); } catch (e) { /* ignore */ }
  s.speak(u);
  // Engine hang: nothing started after a while → reset once and try again.
  setTimeout(() => {
    if (started || current !== u) return;
    try { s.cancel(); } catch (e) { /* ignore */ }
    if (retry) setTimeout(() => speakNow(text, rate, false), 120);
    else warnOnce();
  }, 2500);
}

export function say(text, force = false, rate = 0.9) {
  if ((!enabled && !force) || !text || !canSpeak()) return;
  const clean = String(text).replace(/[«»]/g, "").trim();
  if (!clean) return;
  const s = speechSynthesis;
  if (s.speaking || s.pending) {
    current = null;
    s.cancel();
    setTimeout(() => speakNow(clean, rate, true), 80); // speak() right after cancel() is dropped in Chrome
  } else {
    speakNow(clean, rate, true);
  }
}

/** Reads several short sentences one after the other (long texts are cut by Chrome after ~15 s). */
let queue = [];
export function sayAll(parts) {
  if (!canSpeak()) return;
  stop();
  setTimeout(() => {
    if (!voice) pickVoice();
    queue = parts.filter(Boolean).map(t => {
      const u = new SpeechSynthesisUtterance(String(t).replace(/[«»]/g, "").trim());
      u.lang = voice?.lang || "fr-FR"; u.rate = 0.9; if (voice) u.voice = voice;
      return u;
    });
    queue.forEach(u => speechSynthesis.speak(u));
  }, 100);
}

export function stop() {
  current = null;
  try { speechSynthesis.cancel(); } catch (e) { /* ignore */ }
}
