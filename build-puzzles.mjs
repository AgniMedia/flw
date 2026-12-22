// Rebuilds js/puzzles.js from puzzles.json (the file to edit).  node tools/build-puzzles.mjs
import { readFileSync, writeFileSync } from "node:fs";
const list = JSON.parse(readFileSync("puzzles.json", "utf8"));
const bad = [];
list.forEach((p, i) => {
  if (p.n !== i + 1) bad.push(`item ${i + 1} has n=${p.n}`);
  if (!Array.isArray(p.clues) || p.clues.length !== 5) bad.push(`#${p.n}: needs 5 clues`);
  if (!Array.isArray(p.why) || p.why.length !== 5) bad.push(`#${p.n}: needs 5 why lines`);
  if (!p.answers?.length) bad.push(`#${p.n}: needs answers`);
});
if (bad.length) { console.error(bad.join("\n")); process.exit(1); }
writeFileSync("js/puzzles.js", "/* Generated from puzzles.json. Edit that file, then run node tools/build-puzzles.mjs. Order = launch order: puzzle #1 is the first item. */\nwindow.PUZZLES = " + JSON.stringify(list) + ";\n");
console.log(list.length + " puzzles written to js/puzzles.js");
