import { box, clamp, label, line, rand } from "../draw.js";

export const rad = Math.PI / 180;
export const mix = (a, b, t) => a + (b - a) * t;
export function sample(grid, x, y) {
  x = clamp(x, 0, grid.cols - 1);
  y = clamp(y, 0, grid.rows - 1);
  const ix = Math.floor(x),
    iy = Math.floor(y);
  const nextX = Math.min(ix + 1, grid.cols - 1),
    nextY = Math.min(iy + 1, grid.rows - 1);
  const at = (i, j) => grid.values[j * grid.cols + i];
  return mix(
    mix(at(ix, iy), at(nextX, iy), x - ix),
    mix(at(ix, nextY), at(nextX, nextY), x - ix),
    y - iy,
  );
}
export function kmBetween([lon, lat], [lon2, lat2]) {
  const a =
    Math.sin(((lat2 - lat) * rad) / 2) ** 2 +
    Math.cos(lat * rad) *
      Math.cos(lat2 * rad) *
      Math.sin(((lon2 - lon) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(clamp(a, 0, 1)));
}
export function color(a, b, t) {
  t = clamp(t, 0, 1);
  return "rgb(" + a.map((v, i) => Math.round(mix(v, b[i], t))).join(",") + ")";
}
export function path(c, coordinates, closed = true) {
  c.beginPath();
  c.moveTo(coordinates[0][0], coordinates[0][1]);
  for (let i = 1; i < coordinates.length; i++)
    c.lineTo(coordinates[i][0], coordinates[i][1]);
  if (closed) c.closePath();
}
export function panel(
  c,
  title,
  detail,
  accent = "#b6f6c0",
  x = 18,
  y = 16,
  w = 270,
) {
  box(c, "#0b1d2eea", x, y, w, 49, 7);
  box(c, accent, x + 9, y + 11, 3, 27, 1);
  label(c, title, x + 21, y + 17, { size: 15, bold: 780, color: "#fbf3de" });
  label(c, detail, x + 21, y + 34, { size: 11, bold: 550, color: "#c7d8d7" });
}
export function starField(c, seed, count, height = 510) {
  const r = rand(seed);
  for (let i = 0; i < count; i++) {
    c.globalAlpha = 0.25 + r() * 0.6;
    const x = r() * 900,
      y = r() * height,
      s = r() * 1.5 + 0.5;
    c.fillStyle = "#f5eece";
    c.fillRect(x, y, s, s);
  }
  c.globalAlpha = 1;
}
export function glow(c, x, y, r, rgb, alpha = 0.45) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, "rgba(" + rgb + "," + alpha + ")");
  g.addColorStop(1, "rgba(" + rgb + ",0)");
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}
export function cross(c, x, y, ink, size = 12) {
  line(c, ink, 1.4, [x - size, y, x - 3, y]);
  line(c, ink, 1.4, [x + 3, y, x + size, y]);
  line(c, ink, 1.4, [x, y - size, x, y - 3]);
  line(c, ink, 1.4, [x, y + 3, x, y + size]);
}
