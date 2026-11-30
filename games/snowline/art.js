import { noise } from "./world.js";

export function poly(c, color, ...xy) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(xy[0], xy[1]);
  for (let i = 2; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1]);
  c.closePath();
  c.fill();
}
function circle(c, color, x, y, r) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

function massif(c, x, y, left, right, height, seed, p) {
  c.save();
  c.translate(x, y);
  c.scale(1, height);
  const point = (u, v) => [u * (u < 0 ? left : right), v];
  const outline = [...point(-1, 1.04)];
  for (let j = -17; j <= 17; j++) {
    const t = Math.abs(j) / 17,
      u = j / 17;
    const shoulder =
      t === 0 || t === 1 ? 0 : (noise(j + 30, seed) - 0.48) * 0.105;
    outline.push(...point(u, Math.pow(t, 0.9) * 0.98 + shoulder));
  }
  outline.push(...point(1, 1.08), ...point(-1, 1.08));
  poly(c, p.snow, ...outline);
  c.clip();
  const face = (color, ...uv) => {
    const xy = [];
    for (let i = 0; i < uv.length; i += 2) xy.push(...point(uv[i], uv[i + 1]));
    poly(c, color, ...xy);
  };
  // The broken spine separates the sunlit cirque from the north face.
  const spine = [
    0, 0, -0.035, 0.1, 0.03, 0.2, -0.014, 0.29, 0.078, 0.4, 0.059, 0.52, 0.15,
    0.67, 0.115, 0.76, 0.25, 1.06,
  ];
  face(p.shade, ...spine, 1.12, 1.08, 1.05, -0.05);
  face(
    p.mid,
    0,
    0,
    0.13,
    0.2,
    0.1,
    0.22,
    0.23,
    0.4,
    0.35,
    0.49,
    0.5,
    0.76,
    0.67,
    0.91,
    0.76,
    1.04,
    0.46,
    0.92,
    0.24,
    0.64,
    0.16,
    0.6,
    0.04,
    0.34,
  );
  face(
    p.deep,
    0.038,
    0.22,
    0.1,
    0.3,
    0.11,
    0.36,
    0.2,
    0.44,
    0.26,
    0.59,
    0.34,
    0.7,
    0.48,
    1.05,
    0.28,
    0.94,
    0.19,
    0.71,
    0.13,
    0.64,
    0.06,
    0.45,
    0.02,
    0.37,
  );
  face(
    p.ice,
    -0.036,
    0.1,
    -0.1,
    0.22,
    -0.09,
    0.21,
    -0.18,
    0.38,
    -0.32,
    0.51,
    -0.43,
    0.74,
    -0.62,
    0.92,
    -0.52,
    0.71,
    -0.38,
    0.52,
    -0.26,
    0.36,
    -0.21,
    0.32,
    -0.12,
    0.19,
  );
  face(
    p.mid,
    0.059,
    0.52,
    -0.043,
    0.57,
    -0.11,
    0.64,
    -0.16,
    0.67,
    -0.26,
    0.82,
    -0.39,
    0.93,
    -0.22,
    0.85,
    -0.09,
    0.72,
    -0.04,
    0.7,
    0.04,
    0.62,
  );
  face(
    p.deep,
    0.29,
    0.38,
    0.41,
    0.46,
    0.53,
    0.57,
    0.61,
    0.7,
    0.78,
    0.82,
    0.98,
    1.03,
    0.71,
    0.88,
    0.56,
    0.72,
    0.45,
    0.64,
    0.4,
    0.56,
  );
  // Alpine rock ribs branch downhill. Snow remains continuous between them.
  for (let i = 0; i < 27; i++) {
    const side = i % 3 === 0 ? 1 : -1;
    const t = 0.08 + noise(i, seed + 3) * 0.73;
    const u = side * (0.016 + noise(i, seed + 11) * t * 0.87);
    const len = 0.047 + noise(i, seed + 7) * 0.23;
    const end = u + side * len * (0.4 + noise(i, seed + 20) * 0.9);
    const w = 0.009 + 0.034 * noise(i, seed + 8);
    const col =
      side < 0 ? (i % 5 === 0 ? p.shade : p.ice) : i % 4 === 0 ? p.snow : p.mid;
    face(
      col,
      u,
      t,
      u + (end - u) * 0.23 - w * 0.4,
      t + len * 0.31,
      u + (end - u) * 0.44 - w * 0.2,
      t + len * 0.43,
      end - w,
      t + len,
      end,
      t + len * 0.91,
      u + (end - u) * 0.54 + w * 0.3,
      t + len * 0.49,
      u + (end - u) * 0.3 + w * 0.4,
      t + len * 0.32,
    );
  }
  c.restore();
}

export function panorama(c, w, h) {
  const sky = c.createLinearGradient(0, 0, 0, h * 0.53);
  sky.addColorStop(0, "#88c5df");
  sky.addColorStop(0.62, "#c3e2e9");
  sky.addColorStop(1, "#edf1e9");
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  const sunX = w * 0.67,
    sunY = h * 0.116;
  const glow = c.createRadialGradient(sunX, sunY, 2, sunX, sunY, h * 0.19);
  glow.addColorStop(0, "#fff4cb8c");
  glow.addColorStop(1, "#fff4cb00");
  c.fillStyle = glow;
  c.fillRect(sunX - h * 0.2, sunY - h * 0.2, h * 0.4, h * 0.4);
  circle(c, "#fff3ce", sunX, sunY, h * 0.036);
  const cloud = (x, y, s) => {
    c.save();
    c.translate(w * x, h * y);
    c.scale(s, s);
    poly(
      c,
      "#f3f5eac9",
      -63,
      0,
      -49,
      -3,
      -31,
      -3,
      -19,
      -7,
      7,
      -7,
      20,
      -4,
      38,
      -5,
      58,
      -1,
      42,
      1,
      -41,
      2,
    );
    poly(c, "#f3f5ea85", -24, 5, -12, 3, 46, 3, 68, 5, 43, 6);
    c.restore();
  };
  cloud(0.34, 0.11, h / 520);
  cloud(0.79, 0.074, h / 760);
  cloud(0.06, 0.16, h / 650);
  const far = {
    snow: "#d5e8ed",
    ice: "#bfd8e4",
    mid: "#b6d3e1",
    shade: "#abcbdc",
    deep: "#a2c4d7",
  };
  const mid = {
    snow: "#f1f6f5",
    ice: "#d1e1e8",
    mid: "#b8d1de",
    shade: "#a0c0d2",
    deep: "#85abbe",
  };
  const fore = {
    snow: "#f9faf4",
    ice: "#cadce4",
    mid: "#adcad9",
    shade: "#91b3c8",
    deep: "#7099b1",
  };
  // A wide virtual painting crops naturally on portrait screens.
  const wide = Math.max(w, h * 1.82),
    ox = (w - wide) / 2;
  const peak = (x, y, l, r, b, seed, p) =>
    massif(c, ox + x * wide, y * h, l * wide, r * wide, (b - y) * h, seed, p);
  peak(0.44, 0.156, 0.26, 0.25, 0.486, 12, far);
  peak(0.56, 0.217, 0.14, 0.21, 0.465, 24, far);
  peak(0.058, 0.135, 0.12, 0.27, 0.478, 44, mid);
  peak(0.904, 0.128, 0.2, 0.18, 0.48, 29, mid);
  peak(0.349, 0.193, 0.17, 0.16, 0.46, 64, mid);
  peak(0.605, 0.191, 0.14, 0.16, 0.456, 52, mid);
  peak(0.168, 0.075, 0.25, 0.22, 0.483, 13, fore);
  peak(0.267, 0.132, 0.105, 0.174, 0.472, 30, fore);
  peak(0.778, 0.081, 0.244, 0.222, 0.483, 27, fore);
  peak(1.016, 0.151, 0.23, 0.18, 0.475, 38, fore);
  const ridgeY = (x, layer) => {
    const u = (x - ox) / wide;
    return (
      h *
      (0.409 +
        0.042 * layer -
        (0.078 - 0.015 * layer) * Math.min(1, Math.abs((u - 0.52) * 2.15)) +
        0.017 * Math.sin(u * 11 + layer * 2) +
        0.009 * Math.sin(u * 29 + layer))
    );
  };
  for (let layer = 0; layer < 2; layer++) {
    const col = layer ? "#6e9ca8" : "#95b8c2";
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(0, h * 0.51);
    for (let x = 0; x <= w + 4; x += 4) c.lineTo(x, ridgeY(x, layer));
    c.lineTo(w, h * 0.52);
    c.closePath();
    c.fill();
    for (let i = 0; i < w / 3; i++) {
      const x = i * 3 + noise(i, layer) * 3,
        y = ridgeY(x, layer) + 1,
        th = ((1 + noise(i + 20, layer) * 3.1) * h) / 500;
      poly(c, col, x - th * 0.32, y + 1, x, y - th, x + th * 0.35, y + 1);
    }
  }
  // The far snowfield rises at either side of the valley.
  const snow = c.createLinearGradient(0, h * 0.407, 0, h);
  snow.addColorStop(0, "#bfd8e2");
  snow.addColorStop(0.31, "#e1ecf1");
  snow.addColorStop(0.76, "#edf3f4");
  snow.addColorStop(1, "#f4f7f5");
  c.fillStyle = snow;
  c.beginPath();
  c.moveTo(0, h);
  for (let x = 0; x <= w + 4; x += 4) {
    const u = (x - ox) / wide;
    c.lineTo(
      x,
      h * (0.465 - 0.049 * Math.abs(2 * u - 1) + 0.006 * Math.sin(u * 16)),
    );
  }
  c.lineTo(w, h);
  c.closePath();
  c.fill();
}
