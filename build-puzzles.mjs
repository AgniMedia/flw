// Checks api/_puzzles.json (the puzzle list the server reads). Run: node build-puzzles.mjs
// There is no build step any more: the server sends one puzzle a day from that file.
import { readFileSync } from "node:fs";
const list = JSON.parse(readFileSync("api/_puzzles.json", "utf8"));
const bad = [];
list.forEach((p, i) => {
  if (p.n !== i + 1) bad.push(`item ${i + 1} has n=${p.n}`);
  if (!Array.isArray(p.clues) || p.clues.length !== 5) bad.push(`#${p.n}: needs 5 clues`);
  if (!Array.isArray(p.why) || p.why.length !== 5) bad.push(`#${p.n}: needs 5 why lines`);
  if (!["with", "have", "do", "kind"].includes(p.link)) bad.push(`#${p.n}: link must be with, have, do or kind`);
  if (!p.answers?.length) bad.push(`#${p.n}: needs answers`);
});
if (bad.length) { console.error(bad.join("\n")); process.exit(1); }
console.log(list.length + " puzzles OK");
