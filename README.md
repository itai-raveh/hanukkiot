# חנוכות דיגיטליות 2026

Brutalist gallery, Hebrew, RTL. All hanukkiot drift past slowly. Drag, scroll or tap a name to jump.
Each frame shows tonight's night. Night 1: Fri 4 Dec 2026, 17:00 Israel. Flips every day at 17:00, even on a screen left open.
Open pages also check for new work every 5 minutes.

## Sync, Figma → GitHub → site
The plugin in `figma-plugin/` exports frames inside Figma and commits them straight to this repo.
No Figma REST API, so the Starter plan limits don't apply.

One time:
1. Figma desktop app → Plugins → Development → Import plugin from manifest → pick `figma-plugin/manifest.json`.
2. GitHub → Settings → Developer settings → Fine-grained tokens → new token.
   Only this repo. Permission: Contents, read and write.
3. Run the plugin in the Hanukkiot file. Paste token, repo `itai-raveh/hanukkiot`, branch `main`.

Every time: Plugins → Development → Hanukkiot → GitHub → **Sync to site**.
Or tick auto sync. It syncs every 10 minutes while the plugin window stays open.

What it does:
- Exports only filled frames named `NN/nightN` (and `NN/nightN_f2`… for flipbooks) as 1080×1920 JPG.
- Hides safe zone overlay instances during export.
- Reads names from section titles `NN · name · @handle` into `students.json`.
- Uploads only changed images. Removes images whose frame was emptied.
- Video and Lottie: upload `nightN.mp4` or `nightN.json` into `entries/NN/` by hand. The plugin never deletes them.

## Preview
- `?night=5` shows any night and unlocks all nights in the viewer.
- No `manifest.json` → sample art.

## File rules
1080×1920, sRGB. MP4 H.264, muted loop, 6s, under 8MB. Lottie JSON under 1MB, no expressions.

## Manual uploads (Drive)
Put files in `entries/<id>/drive/` as `nightN.mp4|jpg|png|json`, plus `nightN.poster.jpg` for videos.
Drive files override the Figma export night by night. The plugin never touches `drive/`.
Names for these go in `students-manual.json`, which wins over the plugin's `students.json`.
For a student who also has a Figma section, use that section's folder id (`s…`). Otherwise use `d-<name>`.
