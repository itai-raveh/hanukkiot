// Scans entries/<id>/ and writes manifest.json for the site.
// Accepted files per night N (1..8):
//   nightN.jpg|png|webp|gif       still
//   nightN_f2.jpg, nightN_f3.jpg  extra flipbook frames (nightN.jpg = frame 1)
//   nightN.mp4|webm               video (nightN.jpg becomes the poster)
//   nightN.json                   Lottie (nightN.jpg becomes the poster)
// Names and handles come from students.json: { "03": { "name": "...", "handle": "..." } }
import { readdirSync, readFileSync, writeFileSync, existsSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const ENTRIES = join(ROOT, "entries");
const info = existsSync(join(ROOT, "students.json")) ? JSON.parse(readFileSync(join(ROOT, "students.json"), "utf8")) : {};
const RX = /^night([1-8])(?:_f(\d+))?\.(jpe?g|png|webp|gif|mp4|webm|json)$/i;
const enc = p => p.split("/").map(encodeURIComponent).join("/");

const students = [];
if (!existsSync(ENTRIES)) { writeFileSync(join(ROOT, "manifest.json"), JSON.stringify({ students: [] })); process.exit(0); }
for (const dir of readdirSync(ENTRIES).sort()) {
  const full = join(ENTRIES, dir);
  if (!statSync(full).isDirectory()) continue;
  const id = dir;
  const byNight = {};
  for (const f of readdirSync(full)) {
    const m = f.match(RX); if (!m) continue;
    const n = +m[1], frame = m[2] ? +m[2] : 1, ext = m[3].toLowerCase();
    const src = enc(`entries/${dir}/${f}`);
    const b = (byNight[n] ||= { stills: [], video: null, lottie: null });
    if (ext === "mp4" || ext === "webm") b.video = src;
    else if (ext === "json") b.lottie = src;
    else b.stills.push({ frame, src });
  }
  const nights = {};
  for (const [n, b] of Object.entries(byNight)) {
    b.stills.sort((a, z) => a.frame - z.frame);
    const poster = b.stills[0]?.src;
    if (b.video) nights[n] = { type: "video", src: b.video, poster };
    else if (b.lottie) nights[n] = { type: "lottie", src: b.lottie, poster };
    else if (b.stills.length > 1) nights[n] = { type: "flip", frames: b.stills.map(s => s.src) };
    else if (b.stills.length) nights[n] = { type: "image", src: poster };
  }
  if (!Object.keys(nights).length) continue;
  const meta = info[id] || {};
  students.push({ id, order: meta.order ?? 999, name: meta.name || "ללא שם", handle: (meta.handle || "").replace(/^@/, ""), nights });
}
students.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
writeFileSync(join(ROOT, "manifest.json"), JSON.stringify({ built: new Date().toISOString(), students }, null, 1));
console.log(`manifest.json: ${students.length} students`);
