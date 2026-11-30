import { box, circle, grad, layer, line, poly, rand } from "../draw.js";
import { glow, path, starField } from "./atlas.js";
import { districtHeight, projectStreet as project } from "./district.js";

const palettes = [
  ["#597588", "#354756", "#263649"],
  ["#586c76", "#384a54", "#263b49"],
  ["#507984", "#315561", "#24404e"],
  ["#8a787c", "#554b5c", "#3d3b50"],
  ["#748188", "#455562", "#344451"],
  ["#497879", "#34545c", "#273e4d"],
];
function ring3d(r, h = 0) {
  const out = [];
  for (let i = 0; i < r.length; i += 2) out.push(project(r[i], r[i + 1], h));
  return out;
}
function appendRing(c, ring) {
  c.moveTo(...ring[0]);
  for (let i = 1; i < ring.length; i++) c.lineTo(...ring[i]);
  c.closePath();
}
export function paintDistrict(district, scene) {
  return layer((c) => {
    c.fillStyle = grad(c, "#12283d", "#1b414d");
    c.fillRect(0, 0, 900, 510);
    if (scene?.naturalWidth) {
      c.globalAlpha = 0.66;
      c.drawImage(scene, 0, -4, 900, 238);
      c.globalAlpha = 1;
      const mist = c.createLinearGradient(0, 109, 0, 242);
      mist.addColorStop(0, "#16314700");
      mist.addColorStop(1, "#1a3b47");
      c.fillStyle = mist;
      c.fillRect(0, 109, 900, 134);
    } else starField(c, 617, 185);
    glow(c, 530, 160, 450, "68,129,135", 0.23);
    const corners = [
      [-285, -270],
      [285, -270],
      [285, 270],
      [-285, 270],
    ];
    const floor = corners.map((p) => project(...p));
    path(
      c,
      floor.map(([x, y]) => [x, y + 8]),
    );
    c.fillStyle = "#112834";
    c.fill();
    path(c, floor);
    c.fillStyle = "#354f52";
    c.fill();
    c.strokeStyle = "#739493";
    c.lineWidth = 1;
    c.stroke();
    for (const [major, road] of district.roads) {
      const xy = ring3d(road);
      path(c, xy, false);
      c.lineWidth = major ? 6 : 2.5;
      c.strokeStyle = major ? "#1b303d" : "#2b4049";
      c.stroke();
      if (major) {
        c.setLineDash([3, 6]);
        c.lineWidth = 0.65;
        c.strokeStyle = "#9d895e";
        c.stroke();
        c.setLineDash([]);
      }
    }
    const blocks = district.buildings
      .map(([ht, ...rings], i) => {
        const r = rings[0],
          xy = ring3d(r);
        return {
          rings,
          xy,
          h: districtHeight(ht, i),
          i,
          depth: Math.max(...xy.map((p) => p[1])),
        };
      })
      .sort((a, b) => a.depth - b.depth);
    for (const { xy, h } of blocks) {
      path(
        c,
        xy.map(([x, y]) => [x + h * 0.35, y + h * 0.19]),
      );
      c.fillStyle = "#10232e6b";
      c.fill();
    }
    for (const { rings, xy, h, i } of blocks) {
      const r = rings[0],
        upper = ring3d(r, h),
        cols = palettes[i % palettes.length];
      const faces = [];
      for (let j = 0; j < xy.length; j++) faces.push(j);
      faces.sort(
        (a, b) =>
          xy[a][1] +
          xy[(a + 1) % xy.length][1] -
          xy[b][1] -
          xy[(b + 1) % xy.length][1],
      );
      for (const j of faces) {
        const k = (j + 1) % xy.length,
          a = xy[j],
          b = xy[k],
          u = upper[j],
          v = upper[k],
          dx = b[0] - a[0];
        path(c, [a, b, v, u]);
        c.fillStyle = dx > 0 ? cols[2] : cols[1];
        c.fill();
        c.strokeStyle = c.fillStyle;
        c.lineWidth = 0.7;
        c.stroke();
        const n = Math.min(15, Math.floor(Math.abs(dx) / 5.8));
        if (n < 2) continue;
        for (let row = 5; row < h * 0.85; row += 6)
          for (let col = 1; col < n; col++) {
            const t = col / n,
              k = (i * 11 + j * 3 + row + col * 7) % 9;
            c.fillStyle = k < 2 ? "#e9bc78" : k === 3 ? "#93c4be" : "#263c4c";
            c.fillRect(a[0] + dx * t, a[1] + (b[1] - a[1]) * t - row, 2.2, 1.8);
          }
      }
      c.beginPath();
      appendRing(c, upper);
      for (const hole of rings.slice(1)) appendRing(c, ring3d(hole, h));
      c.fillStyle = cols[0];
      c.fill("evenodd");
      c.strokeStyle = "#9bb0aa99";
      c.lineWidth = 0.75;
      c.stroke();
      if (upper.length >= 4 && i % 2 === 0) {
        // Small vents and skylights lend a scale reference to a roof. Clip them to its actual outline.
        c.save();
        c.clip("evenodd");
        const sx = upper.reduce((v, p) => v + p[0], 0) / upper.length,
          sy = upper.reduce((v, p) => v + p[1], 0) / upper.length;
        const roofRandom = rand(i * 91 + 32);
        for (let v = 0; v < 2 + (i % 4); v++) {
          const xx = sx + (roofRandom() - 0.5) * 24,
            yy = sy + (roofRandom() - 0.5) * 12,
            w = 1 + roofRandom() * 3;
          poly(c, "#3b525f", [
            xx,
            yy,
            xx + w,
            yy + 1,
            xx + w - 1,
            yy + 3,
            xx - 1,
            yy + 2,
          ]);
          line(c, "#b3b5a8", 0.7, [xx, yy, xx + w, yy + 1]);
        }
        c.restore();
      }
      if (upper.length > 3 && i % 3 === 0) {
        const mx = (upper[0][0] + upper[1][0]) / 2,
          my = (upper[0][1] + upper[1][1]) / 2;
        line(c, "#b0b6a63d", 1, [mx, my, upper[2][0], upper[2][1]]);
      }
    }
    const rng = rand(72);
    for (const [major, road] of district.roads)
      if (major && rng() > 0.69) {
        const [x, y] = project(road[0], road[1]);
        glow(c, x, y, 4.7, "255,182,98", 0.5);
        circle(c, "#e7b878", x, y, 1.1);
      }
  }, 1.5);
}
export function figure(c, x, y, t, infected = false) {
  c.save();
  c.translate(x, y);
  c.fillStyle = "#071a2866";
  c.beginPath();
  c.ellipse(1, 1, 6, 2, 0, 0, Math.PI * 2);
  c.fill();
  const step = Math.sin(t) * 1.7,
    body = infected ? "#a4c8a5" : "#ffcf56";
  line(c, "#1d2837", 2.1, [-1, -5, -2 - step, 0]);
  line(c, "#203444", 2.1, [1, -5, 2 + step, 0]);
  poly(c, body, [-2.5, -11, 2.5, -11, 4, -4, -3.5, -4]);
  circle(c, infected ? "#bdcead" : "#ffdd92", 0, -13, 2.8);
  if (infected) line(c, body, 1.8, [2, -10, 4, -8, 7, -10]);
  else {
    line(c, "#454554", 1.8, [-2, -9, -5, -5]);
    box(c, "#fb8d4c", -5, -6, 2, 4, 1);
    glow(c, -5, -4, 8, "255,202,89", 0.4);
  }
  c.restore();
}
