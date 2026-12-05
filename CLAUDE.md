# Calendrier de l'Avent — notes for Claude

## Content and tasks
- **Always randomise order** in every task: answer options, cards, trays of stickers/words, colour swatches, statements. Shuffle once per play (keep it stable while the student is on that step, so nothing jumps under their finger). Keep a fixed order only where the order *is* the exercise (`order`, a text to read) or when the JSON says `"shuffle": false`.
- Labels, tooltips or bubbles shown next to a point on a picture must never cover the other points: check overlap in code and pick a free side (see `placeLabel` in `js/templates/points.js`).
- New templates: shuffle with `shuffle()` from `js/lib/util.js`; tests must find items by their text, never by position.
