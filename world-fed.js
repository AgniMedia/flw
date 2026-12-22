/*
  Phase 4 placeholder: "What the world fed it".
  Not built. Off while BY_CONFIG.FEATURES.worldFed is false, and nothing here sends data.

  To build it later (see README):
  1. Create a small table, e.g. eaten(night int, word text, count int, primary key(night, word)),
     with an insert-or-increment function that anyone may call but nobody may read raw rows from.
  2. reportEaten(): after a game ends, send that night's eaten words (never the answer).
  3. lastNight(): fetch yesterday's top few words and their counts.
  4. game.js already calls both hooks; show the result above the stage the next morning,
     e.g. "Last night it ate APPLE 4,112 times".
*/
(function () {
  const on = () => !!(window.BY_CONFIG.FEATURES || {}).worldFed;

  async function reportEaten(night, words) {
    if (!on() || !words.length) return;
    // TODO: POST { night, words } to the database endpoint.
  }

  async function lastNight(night) {
    if (!on()) return null;
    // TODO: GET the top words for night - 1, e.g. [{ word: "APPLE", count: 4112 }].
    return null;
  }

  window.BY = Object.assign(window.BY || {}, { worldFed: { reportEaten, lastNight } });
})();
