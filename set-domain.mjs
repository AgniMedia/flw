// Copies SITE_NAME, SHORT_NAME, DESCRIPTION, TAGLINE and DOMAIN from js/config.js into index.html and the manifest,
// which link previews and home screens read without running JavaScript.
// Run from the game folder after changing any of them:  node tools/set-domain.mjs
import { readFileSync, writeFileSync } from "node:fs";
const cfg = readFileSync("js/config.js", "utf8");
const get = k => { const v = (cfg.match(new RegExp(k + ':\\s*"([^"]+)"')) || [])[1]; if (!v) throw new Error(k + " not found in js/config.js"); return v; };
const name = get("SITE_NAME"), short = get("SHORT_NAME"), desc = get("DESCRIPTION"), tag = get("TAGLINE"), domain = get("DOMAIN");
const attr = s => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
let html = readFileSync("index.html", "utf8");
html = html
  .replace(/<title>[^<]*<\/title>/, `<title>${attr(name)}</title>`)
  .replace(/(<meta property="og:title" content=")[^"]*/, `$1${attr(name)}`)
  .replace(/(<meta name="apple-mobile-web-app-title" content=")[^"]*/, `$1${attr(short)}`)
  .replace(/(<meta name="description" content=")[^"]*/, `$1${attr(desc)}`)
  .replace(/(<meta property="og:description" content=")[^"]*/, `$1${attr(desc)}`)
  .replace(/(<meta name="twitter:description" content=")[^"]*/, `$1${attr(desc)}`)
  .replace(/(<meta name="twitter:title" content=")[^"]*/, `$1${attr(name)}`)
  .replace(/(<h1 id="siteName">)[^<]*/, `$1${attr(name)}`)
  .replace(/(<p class="lede" id="tagline">)[^<]*/, `$1${attr(tag)}`)
  .replace(/https:\/\/[^/"]+\/(img\/og\.png)?"/g, (m, img) => `https://${domain}/${img || ""}"`);
writeFileSync("index.html", html);
const man = JSON.parse(readFileSync("manifest.webmanifest", "utf8"));
Object.assign(man, { name, short_name: short, description: desc });
writeFileSync("manifest.webmanifest", JSON.stringify(man, null, 2) + "\n");
console.log(`index.html and manifest.webmanifest updated for ${name} at https://${domain}/`);
