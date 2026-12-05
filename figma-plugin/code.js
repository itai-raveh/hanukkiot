// Hanukkiot → GitHub
// Exports every filled frame named "NN/nightN" (or "NN/nightN_fK" for flipbook frames)
// as JPG, reads names from section titles "NN · name · @handle", and hands it all to ui.html,
// which commits to GitHub. Exports run inside Figma, so no REST API rate limits apply.

figma.showUI(__html__, { width: 360, height: 470, themeColors: true });

const FRAME_RX = /^(\d{2})\/night([1-8])(?:_f(\d+))?$/;
const OVERLAY = "Safe zone overlay";

async function collect() {
  const frames = [];
  for (const page of figma.root.children) {
    await page.loadAsync();
    for (const f of page.findAllWithCriteria({ types: ["FRAME"] })) {
      // only frames sitting directly in a section or on the page; skips copies pasted inside another frame
      const okParent = f.parent && (f.parent.type === "SECTION" || f.parent.type === "PAGE");
      if (okParent && FRAME_RX.test(f.name.trim())) frames.push(f);
    }
  }
  return frames;
}

function isFilled(f) {
  if (f.children.length) return true;
  return Array.isArray(f.fills) && f.fills.some(p => p.type === "IMAGE" || p.type === "VIDEO");
}

function parseSection(name, id) {
  const parts = name.split("·").map(s => s.trim());
  let person = parts.length > 1 ? parts[1] : name.replace(/^\d{1,2}[\s.\-_/]*/, "").trim();
  let handle = (parts[2] || "").replace(/^@/, "");
  if (/^name$/i.test(person)) person = "";
  if (/^handle$/i.test(handle)) handle = "";
  return { name: person, handle };
}

async function run() {
  const frames = await collect();
  const filled = frames.filter(isFilled);
  const students = {};

  // hide safe zone overlays so they never reach the export
  const hidden = [];
  for (const f of filled) {
    for (const inst of f.findAllWithCriteria({ types: ["INSTANCE"] })) {
      const main = await inst.getMainComponentAsync();
      if (inst.visible && main && main.name.startsWith(OVERLAY)) { inst.visible = false; hidden.push(inst); }
    }
  }

  figma.ui.postMessage({ type: "start", total: filled.length });
  try {
    for (const f of filled) {
      const m = f.name.trim().match(FRAME_RX);
      const id = m[1], night = m[2], frame = m[3];
      const sec = f.parent && f.parent.type === "SECTION" ? f.parent : null;
      if (!students[id]) students[id] = sec ? parseSection(sec.name, id) : { name: "", handle: "" };
      const bytes = await f.exportAsync({ format: "JPG", constraint: { type: "WIDTH", value: 1080 } });
      const file = frame && frame !== "1" ? `night${night}_f${frame}.jpg` : `night${night}.jpg`;
      figma.ui.postMessage({ type: "file", path: `entries/${id}/${file}`, bytes });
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
