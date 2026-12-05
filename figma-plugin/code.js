// Hanukkiot → GitHub
// One section = one student. The section title is the name ("Noa Levi" or "03 · Noa Levi · @noa.draws").
// Inside it, frames whose names end in "night1" … "night8" (or "night3_f2" for flipbook frames) are exported.
// Duplicating a section creates a new student automatically. Exports run inside Figma, so no REST API limits apply.

figma.showUI(__html__, { width: 360, height: 470, themeColors: true });

const NIGHT_RX = /night([1-8])(?:_f(\d+))?\s*$/i;
const OVERLAY = "Safe zone overlay";

function isFilled(f) {
  if (f.children.length) return true;
  return Array.isArray(f.fills) && f.fills.some(p => p.type === "IMAGE" || p.type === "VIDEO");
}

function parseSection(name) {
  const parts = name.split("·").map(s => s.trim());
  let person = parts.length > 1 ? parts[1] : name.replace(/^\d{1,2}[\s.\-_/]*/, "").trim();
  let handle = (parts[2] || "").replace(/^@/, "");
  if (/^name$/i.test(person)) person = "";
  if (/^handle$/i.test(handle)) handle = "";
  return { name: person, handle };
}

// stable folder name per section: survives renames, new for every duplicate
const folderOf = sec => "s" + sec.id.replace(/[^0-9]+/g, "-").replace(/^-|-$/g, "");

async function run() {
  const jobs = [], students = {};
  const sections = [];
  for (const page of figma.root.children) {
    await page.loadAsync();
    sections.push(...page.findAllWithCriteria({ types: ["SECTION"] }));
  }
  sections.sort((a, b) => (a.absoluteTransform[1][2] - b.absoluteTransform[1][2]) || (a.absoluteTransform[0][2] - b.absoluteTransform[0][2]));

  sections.forEach((sec, order) => {
    const id = folderOf(sec);
    for (const f of sec.children) {
      if (f.type !== "FRAME") continue;                 // direct children only; copies pasted inside frames are ignored
      const m = f.name.trim().match(NIGHT_RX);
      if (!m || !isFilled(f)) continue;
      const night = m[1], frame = m[2];
      const file = frame && frame !== "1" ? `night${night}_f${frame}.jpg` : `night${night}.jpg`;
      jobs.push({ f, path: `entries/${id}/${file}` });
      if (!students[id]) students[id] = Object.assign(parseSection(sec.name), { order });
    }
  });

  // hide safe zone overlays so they never reach the export
  const hidden = [];
  for (const { f } of jobs) {
    for (const inst of f.findAllWithCriteria({ types: ["INSTANCE"] })) {
      const main = await inst.getMainComponentAsync();
      if (inst.visible && main && main.name.startsWith(OVERLAY)) { inst.visible = false; hidden.push(inst); }
    }
  }

  figma.ui.postMessage({ type: "start", total: jobs.length, students: Object.keys(students).length });
  try {
    for (const { f, path } of jobs) {
      const bytes = await f.exportAsync({ format: "JPG", constraint: { type: "WIDTH", value: 1080 } });
      figma.ui.postMessage({ type: "file", path, bytes });
    }
  } finally {
    for (const inst of hidden) inst.visible = true;
  }
  figma.ui.postMessage({ type: "done", students });
}

figma.ui.onmessage = async msg => {
  if (msg.type === "load") {
    figma.ui.postMessage({ type: "settings", value: (await figma.clientStorage.getAsync("gh")) || {} });
  } else if (msg.type === "save") {
    await figma.clientStorage.setAsync("gh", msg.value);
  } else if (msg.type === "export") {
    try { await run(); } catch (e) { figma.ui.postMessage({ type: "error", message: String(e && e.message || e) }); }
  } else if (msg.type === "close") {
    figma.closePlugin();
  }
};
