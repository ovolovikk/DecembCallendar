// Drag & drop for mouse + touch (pointer events) with a click alternative:
// tap an item to select it, then tap a zone. Items and zones should be <button>s (keyboard works too).
export function dnd(root, { item = ".dnd-item", zone = ".dnd-zone", onDrop, signal, select = true }) {
  let sel = null, drag = null, suppressClick = null;

  const clear = () => { sel?.classList.remove("sel"); sel = null; root.classList.remove("picking"); };
  const pick = it => {
    if (sel === it) { clear(); return; }
    clear(); sel = it; it.classList.add("sel"); root.classList.add("picking");
  };
  const zoneAt = (x, y) => {
    const z = document.elementFromPoint(x, y)?.closest(zone);
    return z && root.contains(z) ? z : null;
  };
  const opts = signal ? { signal } : undefined;

  root.addEventListener("pointerdown", e => {
    const it = e.target.closest(item);
    if (!it || !root.contains(it) || it.disabled) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    drag = { it, x: e.clientX, y: e.clientY, id: e.pointerId, moved: false, ghost: null, over: null };
  }, opts);

  addEventListener("pointermove", e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < 8) return;
      drag.moved = true; clear();
      const r = drag.it.getBoundingClientRect();
      const g = drag.it.cloneNode(true);
      g.classList.add("dnd-ghost"); g.classList.remove("sel");
      Object.assign(g.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
      document.body.appendChild(g);
      drag.ghost = g; drag.it.classList.add("dragging");
      root.classList.add("picking");
    }
    e.preventDefault();
    drag.ghost.style.transform = `translate(${dx}px, ${dy}px)`;
    const z = zoneAt(e.clientX, e.clientY);
    if (z !== drag.over) { drag.over?.classList.remove("over"); z?.classList.add("over"); drag.over = z; }
  }, { passive: false, ...(opts || {}) });

  const end = (e, cancelled) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    if (!d.moved) return; // plain tap: handled by click
    d.ghost.remove(); d.it.classList.remove("dragging"); d.over?.classList.remove("over");
    root.classList.remove("picking");
    suppressClick = d.it; d.it.dataset.dragged = "1";
    setTimeout(() => { suppressClick = null; delete d.it.dataset.dragged; }, 400);
    if (cancelled) return;
    const z = zoneAt(e.clientX, e.clientY);
    // Apply after the gesture ends: onDrop often removes the dragged node, and removing the
    // touch target before its touchend is dispatched leaves Chrome on Android ignoring the next taps.
    if (z) setTimeout(() => onDrop(d.it, z), 0);
  };
  addEventListener("pointerup", e => end(e, false), opts);
  addEventListener("pointercancel", e => end(e, true), opts);

  root.addEventListener("click", e => {
    const it = e.target.closest(item);
    if (it && root.contains(it)) {
      if (!select) return;
      if (suppressClick === it) { suppressClick = null; return; }
      if (!it.disabled) pick(it);
      return;
    }
    const z = e.target.closest(zone);
    if (z && root.contains(z) && sel) { const s = sel; clear(); onDrop(s, z); }
  }, opts);

  return { clear, get selected() { return sel; } };
}
