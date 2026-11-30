// Small interface glyphs are rasterized once at the display resolution.
const shapes = {
  bookmark: ["M6 3h12v18l-6-4-6 4z"],
  saved: ["!M6 3h12v18l-6-4-6 4z"],
  restart: ["M4 10a8 8 0 1 1 1 7 M4 4v6h6"],
  gamepad: [
    "M7 6h10c3 0 4 4 5 10 0 4-3 5-6 0H8c-3 5-6 4-6 0 1-6 2-10 5-10z M5 11h5 M7.5 8.5v5 M16 11h.1 M19 9h.1",
  ],
  brand: [
    "M2 17 7.6 7 11 12l3-5 8 12H3",
    "M6.3 16.2 8 13.6l2.1 3.2 4-5.8 3.8 5.7",
  ],
  grid: [
    "M3.5 3.5h6.3v6.3H3.5z M14.2 3.5h6.3v6.3h-6.3z M3.5 14.2h6.3v6.3H3.5z M14.2 14.2h6.3v6.3h-6.3z",
  ],
  help: [
    "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0",
    "M9.5 9a2.6 2.6 0 0 1 5 .8c0 2.3-2.6 2.3-2.6 4.3 M12 17h.01",
  ],
  trophy: [
    "M7 3h10v6c0 3.5-2 5.5-5 5.5S7 12.5 7 9z M7 5H3v2c0 3 1.6 4.3 4.5 4.5 M17 5h4v2c0 3-1.6 4.3-4.5 4.5 M12 15v4 M8 21h8 M10 19h4",
  ],
  distance: ["M3 17h18 M4 14v6 M20 14v6 M7 9h10 M9 7 7 9l2 2 M15 7l2 2-2 2"],
  speed: [
    "M3 17a9 9 0 1 1 18 0 M12 15l4-5 M6 13l1.2.6 M12 7v1.5 M17 13l1.2-.6",
  ],
  flag: ["M5 21V4c4-3 7 3 13 0v9c-5 3-9-3-13 0"],
  gate: ["M3 21V4l7 1v5l-7-1 M15 21V4l6 1v5l-6-1"],
  muted: ["M3 9h4l5-4v14l-5-4H3z M16 9l5 6 M21 9l-5 6"],
  sound: ["M3 9h4l5-4v14l-5-4H3z M16 8c3 2 3 6 0 8 M19 5c5 4 5 10 0 14"],
  pause: ["M8 5v14 M16 5v14"],
  play: ["!M6 3.8 20 12 6 20.2z"],
  expand: ["M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5"],
  shrink: ["M9 3v6H3 M21 9h-6V3 M15 21v-6h6 M3 15h6v6"],
  map: ["M2 5l6-2 8 3 6-2v15l-6 2-8-3-6 2z M8 3v15 M16 6v15"],
  north: ["!M12 2 18.5 20 12 16l-6.5 4z"],
  keyboard: [
    "M2 6h20v13H2z M5 10h.5 M8.5 10H9 M12 10h.5 M15.5 10h.5 M19 10h.2 M6 14h1 M9 15h7 M18 14h1",
  ],
  brake: ["M5 6v12 M10 8l8 4-8 4z"],
  close: ["M5 5l14 14 M19 5 5 19"],
  hand: [
    "M7 12V7c0-2 3-2 3 0v4-7c0-2 3-2 3 0v7-5c0-2 3-2 3 0v6-3c0-2 3-2 3 0v7c0 5-3 6-6 6-2 0-4-1.5-5-3l-4-5c-1.3-2 1-3 3-1z",
  ],
  mountain: ["M2 20 9 7l3 5 3-8 7 16z M13 10l2 1 1.5-2"],
  right: ["M6 12h13 M14 7l5 5-5 5"],
};
export function glyph(el, name) {
  el.dataset.icon = name;
  const canvas = el.firstElementChild || document.createElement("canvas");
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = canvas.height = Math.round(32 * dpr);
  canvas.setAttribute("aria-hidden", "true");
  if (!canvas.parentElement) el.append(canvas);
  const ctx = canvas.getContext("2d");
  ctx.scale(canvas.width / 24, canvas.height / 24);
  ctx.fillStyle = ctx.strokeStyle = getComputedStyle(el).color;
  ctx.lineWidth = name === "pause" ? 3.4 : 1.8;
  ctx.lineCap = ctx.lineJoin = "round";
  for (const path of shapes[name] || []) {
    if (path[0] === "!") ctx.fill(new Path2D(path.slice(1)));
    else ctx.stroke(new Path2D(path));
  }
}
