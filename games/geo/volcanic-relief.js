import grid from "./data/maungawhau.js";
import { clamp, rand } from "../draw.js";
import { sample } from "./atlas.js";

const spacing = 2,
  left = -130,
  near = -170,
  nx = 431,
  nz = 601;
const width = 544,
  height = 308,
  worldWidth = 900,
  worldHeight = 510,
  focal = 455,
  horizon = 137;
let atlas;
export function surveyHeight(x, z, reverse = false) {
  return sample(
    grid,
    (reverse ? 600 - x : x) / 10,
    (reverse ? 860 - z : z) / 10,
  );
}
function terrainAtlas() {
  if (atlas) return atlas;
  const h = new Float32Array(nx * nz),
    rgb = new Uint32Array(nx * nz),
    rng = rand(98);
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const x = left + i * spacing,
        z = near + j * spacing;
      // Taper the scenic apron outside the measured rectangle into the distant foothills.
      const outside = Math.max(0, -x, x - 600, -z, z - 860);
      h[j * nx + i] = surveyHeight(x, z) - outside * 0.15;
    }
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const n = j * nx + i,
        x = left + i * spacing,
        z = near + j * spacing,
        v = h[n];
      const dx =
        (h[j * nx + Math.min(nx - 1, i + 1)] - h[j * nx + Math.max(0, i - 1)]) *
        0.25;
      const dz =
        (h[Math.min(nz - 1, j + 1) * nx + i] - h[Math.max(0, j - 1) * nx + i]) *
        0.25;
      const light = clamp(
        (0.68 - dx * 0.64 - dz * 0.33) / Math.sqrt(1 + dx * dx + dz * dz),
        0.08,
        1.08,
      );
      const patch =
        0.46 * Math.sin(x * 0.037 + 1.4 * Math.sin(z * 0.025)) +
        0.4 * Math.sin(z * 0.091 + x * 0.047);
      const grain = (rng() - 0.49) * 15,
        streak = Math.sin(z * 0.46 + x * 0.18 + Math.sin(x * 0.081) * 2) * 1.8;
      const dry = clamp((v - 114) * 0.009 + patch * 0.2, 0, 1),
        slope = Math.hypot(dx, dz);
      let r = 44 + 91 * light + 29 * dry,
        g = 82 + 86 * light + 9 * dry,
        b = 57 + 35 * light - 21 * dry;
      const terrace =
        Math.sin(v * 1.42 + x * 0.009) > 0.78 && slope > 0.2 && slope < 0.63;
      if (terrace) {
        r += 6;
        g += 4;
        b += 1;
      }
      const trail =
        (Math.abs(v - 151 - 5 * Math.sin(z * 0.021)) < 0.72 &&
          x > 70 &&
          x < 535) ||
        Math.abs(
          x - 258 - 63 * Math.sin(z * 0.009) - 17 * Math.sin(z * 0.024),
        ) < 2.4;
      if (trail) {
        r = r * 0.52 + 89;
        g = g * 0.58 + 68;
        b = b * 0.58 + 48;
      }
      const grainLight = grain + streak + patch * 7;
      const R = clamp(Math.round(r + grainLight), 0, 255),
        G = clamp(Math.round(g + grainLight), 0, 255),
        B = clamp(Math.round(b + grainLight * 0.65), 0, 255);
      rgb[n] = R | (G << 8) | (B << 16);
    }
  const trees = [];
  for (let n = 0; n < 1850; n++) {
    const x = rng() * 780 - 90,
      z = rng() * 1050 - 80,
      y = surveyHeight(x, z);
    if (
      y > 144 ||
      Math.sin(x * 0.042 + Math.sin(z * 0.028) * 2.4) +
        Math.cos(z * 0.032 + x * 0.015) <
        0.62
    )
      continue;
    trees.push([x, y, z, 2.8 + rng() * 6.5, rng()]);
  }
  return (atlas = { h, rgb, trees });
}
// Front-to-back heightfield rendering visits only the newly visible vertical
// span in each screen column. The survey and color texture are shared by all legs.
export function volcanicRelief(treesImage) {
  const { h, rgb, trees } = terrainAtlas(),
    el = document.createElement("canvas");
  el.width = width;
  el.height = height;
  const ctx = el.getContext("2d"),
    im = ctx.createImageData(width, height),
    pixels = new Uint32Array(im.data.buffer);
  const visible = new Int16Array(width),
    depths = new Uint16Array(width * height);
  const sw = width / worldWidth,
    sh = height / worldHeight;
  function paint(c, cx, ch, cz, reverse) {
    visible.fill(height);
    pixels.fill(0);
    depths.fill(65535);
    for (let d = 9; d < 1140; d += Math.min(10, 0.72 + d * 0.013)) {
      const z = cz + d,
        actualZ = reverse ? 860 - z : z,
        rowPos = (actualZ - near) / spacing,
        j = Math.floor(rowPos),
        fy = rowPos - j;
      if (j < 0 || j >= nz - 1) continue;
      const row = j * nx,
        worldPerPixel = d / (focal * sw),
        direction = reverse ? -1 : 1;
      const initialX = cx - (worldPerPixel * width) / 2,
        first = ((reverse ? 600 - initialX : initialX) - left) / spacing;
      const inc = (direction * worldPerPixel) / spacing,
        fog = clamp((d - 180) / 1150, 0, 0.71),
        inv = 1 - fog;
      const k = (focal * sh) / d,
        base = horizon * sh;
      for (let col = 0, offset = first; col < width; col++, offset += inc) {
        const i = Math.floor(offset);
        if (i < 0 || i >= nx - 1) continue;
        const n = row + i,
          fx = offset - i,
          ax = 1 - fx,
          ay = 1 - fy;
        const aa = ax * ay,
          ba = fx * ay,
          ab = ax * fy,
          bb = fx * fy;
        const ground =
          h[n] * aa + h[n + 1] * ba + h[n + nx] * ab + h[n + nx + 1] * bb;
        const top = Math.max(0, Math.floor(base - (ground - ch) * k)),
          old = visible[col];
        if (top >= old) continue;
        const v = rgb[n],
          w = rgb[n + 1],
          y = rgb[n + nx],
          z = rgb[n + nx + 1];
        const r =
          ((v & 255) * aa + (w & 255) * ba + (y & 255) * ab + (z & 255) * bb) *
            inv +
          172 * fog;
        const g =
          (((v >> 8) & 255) * aa +
            ((w >> 8) & 255) * ba +
            ((y >> 8) & 255) * ab +
            ((z >> 8) & 255) * bb) *
            inv +
          196 * fog;
        const b =
          ((v >> 16) * aa + (w >> 16) * ba + (y >> 16) * ab + (z >> 16) * bb) *
            inv +
          166 * fog;
        const rgba = 0xff000000 | ((b | 0) << 16) | ((g | 0) << 8) | (r | 0);
        for (
          let k = top * width + col, end = old * width + col;
          k < end;
          k += width
        ) {
          pixels[k] = rgba;
          depths[k] = d;
        }
        visible[col] = top;
      }
    }
    ctx.putImageData(im, 0, 0);
    c.drawImage(el, 0, 0, worldWidth, worldHeight);
    for (const [tx, ty, tz, size, tint] of trees) {
      const x = reverse ? 600 - tx : tx,
        z = reverse ? 860 - tz : tz,
        d = z - cz;
      if (d < 24 || d > 820) continue;
      const px = 450 + ((x - cx) * focal) / d,
        py = horizon - ((ty - ch) * focal) / d,
        sz = (size * focal) / d;
      if (px < 0 || px > 899 || py < -10 || py > 522) continue;
      const ix = Math.floor(px * sw),
        iy = clamp(Math.floor((py - sz * 0.62) * sh), 0, height - 1);
      if (depths[iy * width + ix] < d - 9) continue;
      if (treesImage?.naturalWidth) {
        const sw = treesImage.width / 2,
          sh = treesImage.height,
          tw = sz * (0.93 + tint * 0.21),
          th = sz * 1.23;
        c.drawImage(
          treesImage,
          tint > 0.5 ? sw : 0,
          0,
          sw,
          sh,
          px - tw / 2,
          py - th,
          tw,
          th,
        );
        continue;
      }
      c.fillStyle = tint > 0.5 ? "#547956" : "#416d55";
      c.beginPath();
      c.ellipse(
        px,
        py - sz * 0.54,
        sz * 0.46,
        sz * 0.68,
        -0.19 + tint * 0.38,
        0,
        Math.PI * 2,
      );
      c.fill();
      if (sz > 4) {
        c.fillStyle = "#8da568";
        c.beginPath();
        c.ellipse(
          px - sz * 0.14,
          py - sz * 0.78,
          sz * 0.28,
          sz * 0.33,
          -0.4,
          0,
          Math.PI * 2,
        );
        c.fill();
      }
    }
  }
  return {
    paint,
    visibleAt(x, y, distance) {
      const col = Math.floor(x * sw),
        row = Math.floor(y * sh);
      return (
        col < 0 ||
        col >= width ||
        row < 0 ||
        row >= height ||
        depths[row * width + col] + 12 >= distance
      );
    },
    project(x, h, z, cx, ch, cz) {
      const k = focal / Math.max(1, z - cz);
      return [450 + (x - cx) * k, horizon - (h - ch) * k];
    },
  };
}
