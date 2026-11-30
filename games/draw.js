export const W = 900,
  H = 510;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export function poly(c, color, pts) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  c.fill();
}
export function line(c, col, width, pts) {
  c.strokeStyle = col;
  c.lineWidth = width;
  c.lineCap = c.lineJoin = "round";
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.stroke();
}
export function circle(c, col, x, y, r) {
  c.fillStyle = col;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}
export function ring(c, col, x, y, r, width = 2) {
  c.strokeStyle = col;
  c.lineWidth = width;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.stroke();
}
export function box(c, col, x, y, w, h, r = 0) {
  c.fillStyle = col;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}
export function label(c, msg, x, y, opt = {}) {
  c.save();
  c.font =
    (opt.bold || 650) +
    " " +
    (opt.size || 15) +
    "px " +
    (opt.mono ? "monospace" : "DM,Arial,sans-serif");
  c.fillStyle = opt.color || "#193c37";
  c.textAlign = opt.align || "left";
  c.textBaseline = "middle";
  c.fillText(msg, x, y);
  c.restore();
}
export function grad(c, a, b, h = H) {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  return g;
}
export function rand(seed) {
  return () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export function layer(paint, scale = 1) {
  const el = document.createElement("canvas");
  el.width = Math.round(W * scale);
  el.height = Math.round(H * scale);
  const ctx = el.getContext("2d");
  if (scale !== 1) ctx.scale(scale, scale);
  paint(ctx);
  return el;
}
export function pointerCursor(c, p) {
  ring(c, "#fff9d7", p.x, p.y, 9, 2);
  line(c, "#172e2a", 1.5, [p.x - 14, p.y, p.x + 14, p.y]);
  line(c, "#172e2a", 1.5, [p.x, p.y - 14, p.x, p.y + 14]);
}
export function moveCursor(p, key, step = 18) {
  const dirs = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  };
  if (!dirs[key]) return false;
  p.x = clamp(p.x + dirs[key][0] * step, 2, W - 2);
  p.y = clamp(p.y + dirs[key][1] * step, 2, H - 2);
  return true;
}
// Scenic plates are local and fetched only when their game is opened.
export function scenery(name, invalidate) {
  const im = new Image();
  im.decoding = "async";
  im.onload = invalidate;
  im.src = new URL("../assets/scenes/" + name + ".webp", import.meta.url).href;
  return im;
}
