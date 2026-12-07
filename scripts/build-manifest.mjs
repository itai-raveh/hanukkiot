// Scans entries/<id>/ and writes manifest.json for the site.
// Two sources per student folder:
//   entries/<id>/            written by the Figma plugin (nightN.jpg, nightN_f2.jpg …)
//   entries/<id>/drive/      added by hand from Drive; overrides Figma night by night
// Accepted files per night N (1..8):
//   nightN.jpg|png|webp|gif       still
//   nightN_f2.jpg, nightN_f3.jpg  extra flipbook frames (nightN.jpg = frame 1)
//   nightN.mp4|webm               video
//   nightN.json                   Lottie
//   nightN.poster.jpg             still for a video or Lottie (fallback and sharing)
// Names: students.json (written by the plugin), then students-manual.json (by hand, wins).
import { readdirSync, readFileSync, writeFileSync, existsSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const ENTRIES = join(ROOT, "entries");
const readJson = f => existsSync(join(ROOT, f)) ? JSON.parse(readFileSync(join(ROOT, f), "utf8")) : {};
const fromFigma = readJson("students.json"), manual = readJson("students-manual.json");
const RX = /^night([1-8])(?:_f(\d+))?(\.poster)?\.(jpe?g|png|webp|gif|mp4|webm|json)$/i;
const enc = p => p.split("/").map(encodeURIComponent).join("/");

function scan(dirRel){
  const full = join(ROOT, dirRel), byNight = {};
  if (!existsSync(full) || !statSync(full).isDirectory()) return byNight;
  for (const f of readdirSync(full)) {
    const m = f.match(RX); if (!m) continue;
    const n = +m[1], frame = m[2] ? +m[2] : 1, poster = !!m[3], ext = m[4].toLowerCase();
    const src = enc(`${dirRel}/${f}`);
    const b = (byNight[n] ||= { stills: [], video: null, lottie: null, poster: null });
    if (poster) b.poster = src;
    else if (ext === "mp4" || ext === "webm") b.video = src;
    else if (ext === "json") b.lottie = src;
    else b.stills.push({ frame, src });
  }
  return byNight;
}
function toNight(b, fallbackStill){
  b.stills.sort((a, z) => a.frame - z.frame);
  const poster = b.poster || b.stills[0]?.src || fallbackStill;
  if (b.video) return { type: "video", src: b.video, poster };
  if (b.lottie) return { type: "lottie", src: b.lottie, poster };
  if (b.stills.length > 1) return { type: "flip", frames: b.stills.map(s => s.src) };
  if (b.stills.length) return { type: "image", src: b.stills[0].src };
  return null;
}

const students = [];
if (!existsSync(ENTRIES)) { writeFileSync(join(ROOT, "manifest.json"), JSON.stringify({ students: [] })); process.exit(0); }
for (const dir of readdirSync(ENTRIES).sort()) {
  if (!statSync(join(ENTRIES, dir)).isDirectory()) continue;
  const figma = scan(`entries/${dir}`), drive = scan(`entries/${dir}/drive`);
  const nights = {};
  for (let n = 1; n <= 8; n++) {
    const f = figma[n] ? toNight(figma[n]) : null;
    const d = drive[n] ? toNight(drive[n], f && (f.type === "image" ? f.src : f.poster)) : null;
    if (d || f) nights[n] = d || f;                     // Drive wins
  }
  if (!Object.keys(nights).length) continue;
  const meta = { ...(fromFigma[dir] || {}), ...(manual[dir] || {}) };
  students.push({ id: dir, order: meta.order ?? 999, name: meta.name || "ללא שם", handle: (meta.handle || "").replace(/^@/, ""), nights });
}
students.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
writeFileSync(join(ROOT, "manifest.json"), JSON.stringify({ built: new Date().toISOString(), students }, null, 1));
console.log(`manifest.json: ${students.length} students`);
