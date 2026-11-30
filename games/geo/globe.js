import land from "./data/land.js";
import { rad } from "./atlas.js";

export function sphere(lon, lat) {
  const a = lon * rad,
    b = lat * rad;
  return [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)];
}
export function globeView(lon, lat) {
  const a = lon * rad,
    b = lat * rad,
    center = sphere(lon, lat);
  const east = [-Math.sin(a), Math.cos(a), 0],
    north = [
      -Math.sin(b) * Math.cos(a),
      -Math.sin(b) * Math.sin(a),
      Math.cos(b),
    ];
  function project(x, y, r = 1) {
    const v = sphere(x, y),
      dot = (w) => v[0] * w[0] + v[1] * w[1] + v[2] * w[2],
      depth = dot(center);
    return {
      x: 347 + 198 * r * dot(east),
      y: 265 - 198 * r * dot(north),
      visible: depth >= 0 || r * r * (1 - depth * depth) > 1,
      depth,
    };
  }
  return { east, north, center, project };
}
let mask;
function landMask() {
  if (mask) return mask;
  const canvas = document.createElement("canvas");
  canvas.width = 720;
  canvas.height = 360;
  const c = canvas.getContext("2d", { willReadFrequently: true });
  c.fillStyle = "#fff";
  for (const r of land) {
    c.beginPath();
    for (let i = 0; i < r.length; i += 2) {
      const x = (r[i] + 180) * 2,
        y = (90 - r[i + 1]) * 2;
      if (!i) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.closePath();
    c.fill();
  }
  return (mask = c.getImageData(0, 0, 720, 360).data);
}
export function globeTexture(view) {
  const res = 394,
    el = document.createElement("canvas");
  el.width = el.height = res;
  const ctx = el.getContext("2d"),
    im = ctx.createImageData(res, res),
    data = im.data,
    mask = landMask();
  for (let y = 0; y < res; y++)
    for (let x = 0; x < res; x++) {
      const ex = (x + 0.5 - res / 2) / (res / 2),
        ny = (res / 2 - y - 0.5) / (res / 2),
        r2 = ex * ex + ny * ny;
      if (r2 >= 1) continue;
      const cz = Math.sqrt(1 - r2);
      const vx = view.east[0] * ex + view.north[0] * ny + view.center[0] * cz,
        vy = view.east[1] * ex + view.north[1] * ny + view.center[1] * cz,
        vz = view.north[2] * ny + view.center[2] * cz;
      const lon = Math.atan2(vy, vx) / rad,
        lat = Math.asin(Math.max(-1, Math.min(1, vz))) / rad;
      const ix = (Math.floor((lon + 180) * 2) + 720) % 720,
        iy = Math.min(359, Math.floor((90 - lat) * 2)),
        terrain = mask[(iy * 720 + ix) * 4 + 3] / 255;
      const light = Math.max(0, -ex * 0.72 + ny * 0.47 + cz * 0.51),
        rim = (1 - cz) ** 3,
        night = 0.22 + light * 0.78;
      const swirls =
        Math.sin(lon * 0.11 + Math.sin(lat * 0.11) * 3) +
        Math.sin(lat * 0.34 + lon * 0.08 + Math.sin(lon * 0.12) * 4) +
        Math.sin(lon * 0.23 + lat * 0.31);
      const clouds = Math.max(0, swirls - 1.37) * 0.27;
      const grid =
        Math.min(
          Math.abs(lon - Math.round(lon / 15) * 15),
          Math.abs(lat - Math.round(lat / 15) * 15),
        ) < 0.24
          ? 0.1
          : 0;
      const arid = 0.5 + 0.5 * Math.sin(lat * 0.105 + lon * 0.035);
      const red = 16 + terrain * (88 + arid * 58),
        green = 74 + terrain * (77 + arid * 12),
        blue = 110 + terrain * (3 - arid * 16);
      const i = 4 * (y * res + x);
      data[i] =
        red * night + clouds * (130 + light * 36) + rim * 36 + grid * 100;
      data[i + 1] =
        green * night + clouds * (132 + light * 35) + rim * 107 + grid * 105;
      data[i + 2] =
        blue * (0.4 + light * 0.69) +
        clouds * (120 + light * 30) +
        rim * 130 +
        grid * 100;
      data[i + 3] = Math.min(255, Math.round((1 - Math.sqrt(r2)) * res * 180));
    }
  ctx.putImageData(im, 0, 0);
  return el;
}
const radius = 6371,
  height = 540;
export const signalLimit = radius * Math.acos(radius / (radius + height));
// A circular two-body orbit and rotating Earth. Each training pass shares the
// same ascending node across its candidate planes.
export function passFor([lon, lat], inclination) {
  const u = Math.asin(Math.sin(lat * rad) / Math.sin(inclination * rad));
  return {
    u,
    node:
      lon * rad -
      Math.atan2(Math.cos(inclination * rad) * Math.sin(u), Math.cos(u)),
  };
}
export function orbitPoint(pass, inclination, time) {
  const i = inclination * rad,
    u = pass.u + time * Math.sqrt(398600.4418 / (radius + height) ** 3);
  const lat = Math.asin(Math.sin(i) * Math.sin(u));
  const lon =
    pass.node +
    Math.atan2(Math.cos(i) * Math.sin(u), Math.cos(u)) -
    (time * 2 * Math.PI) / 86164.09;
  return [((lon / rad + 540) % 360) - 180, lat / rad];
}
