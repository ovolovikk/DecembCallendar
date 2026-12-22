// Progress per level in localStorage. Teacher mode never writes.
const empty = () => ({ done: {}, opened: {}, vocab: {}, outbox: [] });

export function createStore(level, teacher) {
  const key = `avent-${level}-v1`;
  let prog = empty();
  if (!teacher) {
    try {
      const raw = localStorage.getItem(key);
      if (raw) prog = { ...empty(), ...JSON.parse(raw) };
    } catch (e) { /* storage blocked: play without saving */ }
  }
  const save = () => {
    if (teacher) return;
    try { localStorage.setItem(key, JSON.stringify(prog)); } catch (e) { /* ignore */ }
  };
  return {
    get prog() { return prog; },
    stars: d => prog.done[d] || 0,
    isDone: d => !!prog.done[d],
    isOpened: d => !!prog.opened[d] || !!prog.done[d],
    open(d) { if (!prog.opened[d] && !prog.done[d]) { prog.opened[d] = 1; save(); } },
    /** Keeps the best score. Returns the stored stars. */
    finish(d, stars, info = {}) {
      prog.done[d] = Math.max(prog.done[d] || 0, stars);
      delete prog.opened[d];
      if (info.vocab?.length) prog.vocab[d] = info.vocab;
      if (prog.mot?.day === d && prog.mot.inCarnet) prog.vocab[d] = [...(prog.vocab[d] || []).filter(w => w !== prog.mot.word), prog.mot.word];
      // Queued for a future results sync.
      prog.outbox.push({ level, day: d, stars, errors: info.errors ?? null, late: !!info.late, answers: info.answers?.length ? info.answers : null, at: new Date().toISOString() });
      if (prog.outbox.length > 200) prog.outbox = prog.outbox.slice(-200);
      save();
      return prog.done[d];
    },
    /** The student's own word on the winter card. Stays in this browser, never sent. */
    setMot(d, word, inCarnet) {
      const old = prog.mot;
      prog.mot = { day: d, word, inCarnet: !!(inCarnet && word) };
      if (prog.vocab[d]) {
        if (old?.inCarnet) prog.vocab[d] = prog.vocab[d].filter(w => w !== old.word);
        if (prog.mot.inCarnet && !prog.vocab[d].includes(word)) prog.vocab[d] = [...prog.vocab[d], word];
      }
      save();
    },
    openedCount: () => new Set([...Object.keys(prog.done), ...Object.keys(prog.opened)]).size,
    doneCount: () => Object.keys(prog.done).length,
    starTotal: () => Object.values(prog.done).reduce((a, b) => a + b, 0),
    shiftOutbox() { prog.outbox.shift(); save(); },
    /** Best stars from the bot ({ day: stars }, all devices). Keeps the better score; true if anything changed. */
    mergeRemote(days) {
      if (teacher || !days) return false;
      let changed = false;
      for (const [d, s] of Object.entries(days)) {
        const n = Number(d), stars = Number(s);
        if (!(n >= 1 && n <= 24 && stars >= 1 && stars <= 3) || (prog.done[n] || 0) >= stars) continue;
        prog.done[n] = stars; delete prog.opened[n]; changed = true;
      }
      if (changed) save();
      return changed;
    },
    reset() { const keep = prog.outbox; prog = empty(); prog.outbox = keep; save(); },
  };
}
