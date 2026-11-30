import { elevation, courseCenter, clamp, noise } from "./world.js";
const palette = new Map();
function rgb(hex) {
  if (!palette.has(hex))
    palette.set(
      hex,
      [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255),
    );
  return palette.get(hex);
}
export class Mesh {
  constructor() {
    this.data = [];
  }
  face(a, b, c, col, shade = 1) {
    const color = rgb(col);
    for (const p of [a, b, c])
      this.data.push(
        p[0],
        p[1],
        p[2],
        color[0] * shade,
        color[1] * shade,
        color[2] * shade,
      );
  }
  quad(a, b, c, d, col, shade = 1) {
    this.face(a, b, c, col, shade);
    this.face(a, c, d, col, shade);
  }
  block(x, y, z, w, h, d, col) {
    const a = [x - w, y, z - d],
      b = [x + w, y, z - d],
      c = [x + w, y, z + d],
      v = [x - w, y, z + d];
    const top = [a, b, c, v].map((p) => [p[0], y + h, p[2]]);
    this.quad(...top, col, 1.06);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this.quad(
        [a, b, c, v][i],
        [a, b, c, v][j],
        top[j],
        top[i],
        col,
        [0.94, 0.78, 0.86, 1][i],
      );
    }
  }
  cone(x, y, z, r, h, sides, col, phase = 0) {
    const top = [x, y + h, z];
    for (let i = 0; i < sides; i++) {
      const u = phase + (i * Math.PI * 2) / sides,
        v = u + (Math.PI * 2) / sides;
      this.face(
        [x + r * Math.cos(u), y, z + r * Math.sin(u)],
        [x + r * Math.cos(v), y, z + r * Math.sin(v)],
        top,
        col,
        0.85 + 0.16 * Math.cos(u + 2),
      );
    }
  }
  solid(x, y, z, levels, col) {
    const n = 8;
    for (let j = 1; j < levels.length; j++) {
      const a = levels[j - 1],
        b = levels[j];
      for (let i = 0; i < n; i++) {
        const u = (i * Math.PI * 2) / n,
          v = ((i + 1) * Math.PI * 2) / n;
        const point = (q, t) => [
          x + q[1] * Math.cos(t),
          y + q[0],
          z + q[2] * Math.sin(t),
        ];
        this.quad(
          point(a, u),
          point(a, v),
          point(b, v),
          point(b, u),
          col,
          0.93 + 0.11 * Math.cos(u + 2),
        );
      }
    }
  }
  // Square-section struts connect both ends of poles and limbs in 3D.
  strut(a, b, r, col) {
    const ends = [a, b].map(([x, y, z]) => [
      [x - r, y, z - r],
      [x + r, y, z - r],
      [x + r, y, z + r],
      [x - r, y, z + r],
    ]);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this.quad(
        ends[0][i],
        ends[0][j],
        ends[1][j],
        ends[1][i],
        col,
        1 - 0.055 * i,
      );
    }
  }
  packed() {
    return new Float32Array(this.data);
  }
}
export const TILE = 32;
export function tileMesh(id, world, lite = false, sprites = false) {
  const m = new Mesh(),
    origin = id * TILE,
    seed = world.seed,
    base = elevation(0, origin, seed);
  const at = (x, z, dy = 0) => [
    x,
    elevation(x, origin + z, seed) - base + dy,
    z,
  ];
  const xs = [];
  for (let x = -126; x < 126; ) {
    xs.push(x);
    x += Math.abs(x) > 60 ? 10 : Math.abs(x) > 32 ? 5 : lite ? 4 : 2.75;
  }
  xs.push(126);
  const rows = lite ? 5 : 10;
  const vertex = (x, z) => {
    const wz = origin + z,
      pt = at(x, z),
      dx = (elevation(x + 0.8, wz, seed) - elevation(x - 0.8, wz, seed)) / 1.6;
    const dz =
      (elevation(x, wz + 0.8, seed) - elevation(x, wz - 0.8, seed)) / 1.6;
    const sunlight = clamp(
      (0.56 + 0.76 * dx + 0.21 * dz) / Math.hypot(dx, 1, dz),
      0,
      1,
    );
    const edge = clamp((Math.abs(x - courseCenter(wz, seed)) - 10) / 34, 0, 1);
    const light = clamp(
      sunlight * 1.22 +
        0.12 +
        0.034 * Math.sin(x * 0.32 + wz * 0.1) -
        edge * 0.06,
      0,
      1,
    );
    const steep = Math.hypot(dx, dz);
    const rock = edge * clamp((steep - 0.67) * 3.7, 0, 1);
    return [
      ...pt,
      (0.52 + 0.48 * light) * (1 - rock * 0.46),
      (0.68 + 0.31 * light) * (1 - rock * 0.42),
      (0.79 + 0.19 * light) * (1 - rock * 0.39),
    ];
  };
  let near = xs.map((x) => vertex(x, 0));
  for (let j = 0; j < rows; j++) {
    const far = xs.map((x) => vertex(x, ((j + 1) * TILE) / rows));
    for (let k = 1; k < xs.length; k++)
      m.data.push(
        ...near[k - 1],
        ...near[k],
        ...far[k],
        ...near[k - 1],
        ...far[k],
        ...far[k - 1],
      );
    near = far;
  }
  for (const o of world.objects) {
    const z = o.z - origin;
    if (z < 0 || z >= TILE) continue;
    const x = o.x,
      y = elevation(x, o.z, seed) - base,
      s = o.size;
    if (o.type === "pine") {
      m.face(
        at(x - 0.3, z, 0.05),
        at(x + 0.33, z, 0.05),
        at(x + s * 0.6, z - s * 0.5, 0.05),
        "#aec9ce",
      );
      if (sprites) continue;
      m.block(x, y, z, 0.09, s * 0.25, 0.09, "#6d6660");
      const color = ["#365f60", "#476d64", "#305b61", "#507470", "#30595a"][
        o.variant
      ];
      const tiers = lite ? 2 : 3;
      for (let i = 0; i < tiers; i++) {
        const t = i / tiers,
          by = y + s * (0.12 + t * 0.8),
          height = s * (1 - t) * 0.66,
          r = s * (0.28 - t * 0.17);
        m.cone(
          x,
          by,
          z,
          r,
          height,
          lite ? 4 : 6,
          color,
          o.variant * 0.55 + i * 0.28,
        );
        m.cone(
          x,
          by + height * 0.45,
          z,
          r * 0.58,
          height * 0.57,
          lite ? 4 : 6,
          "#e0ebea",
          o.variant * 0.55 + i * 0.28,
        );
      }
    } else if (o.type === "rock") {
      m.cone(x, y, z, s * 0.7, s * 0.55, 5, "#788e99", o.variant);
      m.cone(
        x + s * 0.32,
        y,
        z + s * 0.06,
        s * 0.41,
        s * 0.32,
        5,
        "#8c9da2",
        o.variant + 0.7,
      );
      m.cone(x, y + s * 0.24, z, s * 0.44, s * 0.33, 6, "#e5edeb", o.variant);
    } else {
      for (const side of [-1, 1]) {
        const px = x + side * s,
          py = elevation(px, o.z, seed) - base;
        m.block(px, py, z, 0.055, 2.6, 0.055, "#465c63");
        m.quad(
          [px, py + 2.64, z],
          [px - side * 1.22, py + 2.48, z + 0.1],
          [px - side * 1.18, py + 1.76, z + 0.14],
          [px, py + 1.89, z],
          "#f46a37",
        );
        m.quad(
          [px - side * 0.27, py + 2.56, z - 0.01],
          [px - side * 0.42, py + 2.53, z],
          [px - side * 0.63, py + 1.89, z + 0.02],
          [px - side * 0.48, py + 1.92, z + 0.01],
          "#ffe5aa",
        );
      }
    }
  }
  return m.packed();
}
export function skierMesh() {
  const m = new Mesh();
  for (const side of [-1, 1]) {
    const x = side * 0.23;
    m.block(x, 0.04, 0, 0.07, 0.05, 0.82, "#ed6230");
    m.quad(
      [x - 0.07, 0.09, 0.79],
      [x + 0.07, 0.09, 0.79],
      [x + 0.05, 0.19, 1.01],
      [x - 0.05, 0.19, 1.01],
      "#fc9d55",
    );
    m.block(x, 0.1, -0.04, 0.11, 0.16, 0.18, "#243a48");
    m.strut([x, 0.24, -0.06], [side * 0.28, 0.52, 0.12], 0.105, "#304955");
    m.strut(
      [side * 0.28, 0.52, 0.12],
      [side * 0.18, 0.77, -0.07],
      0.135,
      "#243c49",
    );
    m.strut(
      [side * 0.25, 1.23, -0.04],
      [side * 0.38, 0.99, -0.12],
      0.09,
      "#ee6934",
    );
    m.strut(
      [side * 0.38, 0.99, -0.12],
      [side * 0.48, 0.94, 0.14],
      0.077,
      "#f07c41",
    );
    m.block(side * 0.48, 0.86, 0.1, 0.08, 0.14, 0.08, "#233b46");
    m.strut(
      [side * 0.48, 0.96, 0.11],
      [side * 0.7, 0.02, -0.69],
      0.015,
      "#4a6670",
    );
  }
  m.solid(
    0,
    0.69,
    -0.04,
    [
      [0, 0.21, 0.15],
      [0.12, 0.23, 0.16],
      [0.43, 0.31, 0.19],
      [0.54, 0.27, 0.17],
      [0.62, 0.13, 0.12],
      [0.63, 0, 0],
    ],
    "#eb602e",
  );
  m.block(0, 0.86, -0.225, 0.17, 0.36, 0.082, "#e6a34a");
  m.block(0, 0.85, -0.29, 0.16, 0.12, 0.053, "#b96d30");
  for (const side of [-1, 1])
    m.block(side * 0.16, 0.87, -0.274, 0.022, 0.37, 0.024, "#44504c");
  m.solid(
    0,
    1.29,
    0.04,
    [
      [0, 0.1, 0.1],
      [0.07, 0.14, 0.13],
      [0.2, 0.15, 0.15],
    ],
    "#344c55",
  );
  m.solid(
    0,
    1.46,
    0.02,
    [
      [0, 0.17, 0.16],
      [0.1, 0.172, 0.16],
      [0.17, 0.13, 0.12],
      [0.21, 0.05, 0.05],
      [0.215, 0, 0],
    ],
    "#f8793e",
  );
  m.block(0, 1.47, 0.035, 0.174, 0.055, 0.169, "#293f48");
  m.block(0, 1.49, 0.18, 0.156, 0.067, 0.035, "#8dc3cb");
  return m.packed();
}
