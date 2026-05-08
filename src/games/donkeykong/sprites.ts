// The bundled PNGs in ./assets are sprite RIPS (with cosmetic borders, HUD
// headers, demo screenshots and labels), not normalized atlases. Hardcoded
// SpriteRect coordinates that previously lived here pointed at HUD text and
// unrelated glyphs, which produced the garbled red-text artifacts on stages
// 2+ (asynchronous sheet load → wrong-coord blits inside the cached
// background). Until the atlases are re-cropped, all rendering goes through
// the procedural sprite path in sprites-prog.ts. ensureSheets / getSheets are
// kept as no-op stubs because attract.ts and index.ts call ensureSheets().
export function ensureSheets(): Promise<null> {
  return Promise.resolve(null);
}

export function getSheets(): null {
  return null;
}
