// Footprints stay in board coordinates. Roofs, facades and shadows share the
// same footprint, so a rendering can change style without moving a legal tile.
import { box, poly, circle, line } from "./draw.js";
const palettes = [
  ["#e7b494", "#cf897a", "#ae726a", "#f4d8ac"],
  ["#e9c398", "#d9a77b", "#b88769", "#f4d7a5"],
  ["#b1c6ae", "#83a69d", "#658b88", "#e4e2c2"],
  ["#d8b5b4", "#b58d9a", "#9d7486", "#efc7af"],
];
export function building(c, x, y, w, d, h, style) {
  const [roof, front, side, trim] = palettes[style % 4],
    sx = h * 0.27,
    sy = -h * 0.72;
  poly(c, "#6e68523a", [
    x,
    y + d,
    x + w,
    y + d,
    x + w + h * 0.49,
    y + d + h * 0.28,
    x + h * 0.4,
    y + d + h * 0.22,
  ]);
  poly(c, front, [
    x,
    y + d,
    x + w,
    y + d,
    x + w + sx,
    y + d + sy,
    x + sx,
    y + d + sy,
  ]);
  poly(c, side, [
    x + w,
    y,
    x + w + sx,
    y + sy,
    x + w + sx,
    y + d + sy,
    x + w,
    y + d,
  ]);
  poly(c, roof, [
    x + sx,
    y + sy,
    x + w + sx,
    y + sy,
    x + w + sx,
    y + d + sy,
    x + sx,
    y + d + sy,
  ]);
  line(c, trim, 1.1, [
    x + sx,
    y + d + sy,
    x + w + sx,
    y + d + sy,
    x + w + sx,
    y + sy,
  ]);
  const n = Math.max(2, Math.floor(w / 10)),
    rows = h > 29 ? 2 : 1;
  for (let r = 0; r < rows; r++)
    for (let i = 0; i < n; i++) {
      const yy = (r + 0.28) / rows,
        wx = x + sx * (1 - yy) + ((i + 0.22) * w) / n,
        wy = y + d + sy * (1 - yy) + 1;
      box(
        c,
        (i + style) % 4 ? "#61797a" : "#f5d896",
        wx,
        wy,
        Math.max(2, (w / n) * 0.45),
        Math.max(2, (h * 0.16) / rows),
        0.5,
      );
    }
  if (style % 3 === 0) {
    for (let i = 0; i < n; i++) {
      const a = x + sx + 4 + (i * (w - 8)) / n;
      poly(c, "#637f88", [
        a,
        y + sy + 4,
        a + (w / n) * 0.62,
        y + sy + 4,
        a + (w / n) * 0.54,
        y + sy + d * 0.47,
        a - 1,
        y + sy + d * 0.47,
      ]);
    }
  } else {
    box(
      c,
      "#a68f7f",
      x + sx + w * 0.22,
      y + sy + d * 0.25,
      w * 0.27,
      d * 0.28,
      1,
    );
    box(
      c,
      trim,
      x + sx + w * 0.22 + 1,
      y + sy + d * 0.25 - 2,
      w * 0.27,
      d * 0.25,
      1,
    );
  }
  if (style % 4 === 1)
    for (let i = 0; i < 6; i++)
      box(
        c,
        i % 2 ? "#f1d6ae" : "#ba695b",
        x + w * 0.13 + i * w * 0.115,
        y + d - 4,
        w * 0.116,
        4,
      );
}
export function tree(c, x, y, r) {
  c.save();
  c.translate(x, y);
  c.scale(1, 0.48);
  circle(c, "#66755a59", r * 0.58, r * 0.5, r);
  c.restore();
  box(c, "#786754", x - 1, y - r * 0.8, 2, r);
  circle(c, "#688e78", x, y - r * 0.94, r);
  circle(c, "#8ba982", x - r * 0.23, y - r * 1.17, r * 0.74);
  circle(c, "#a6b78a", x - r * 0.36, y - r * 1.3, r * 0.4);
}
