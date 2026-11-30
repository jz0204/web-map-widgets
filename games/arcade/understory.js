import {
  box,
  circle,
  ring,
  line,
  poly,
  label,
  grad,
  layer,
  clamp,
  scenery,
} from "../draw.js";
const nx = 10,
  ny = 5,
  ox = 75,
  oy = 182,
  dx = 83,
  dy = 62,
  trees = [2, 5, 8];
const xy = (i) => [ox + (i % nx) * dx, oy + Math.floor(i / nx) * dy];
const adj = (i) =>
  [
    ...(i % nx ? [i - 1] : []),
    ...(i % nx < nx - 1 ? [i + 1] : []),
    i - nx,
    i + nx,
  ].filter((k) => k >= 0 && k < nx * ny);
// Shallow hollows retain water after the rain front passes.
const soilDepth = Array.from(
  { length: nx * ny },
  (_, i) =>
    0.7 * Math.cos((i % nx) * 0.74) +
    0.5 * Math.sin(Math.floor(i / nx) * 1.1 - (i % nx) * 0.38),
);
const wet = (i, turn) => {
  const x = i % nx,
    y = Math.floor(i / nx),
    rain = turn < 5 ? 2 : turn < 10 ? 5 : 8;
  return (
    (Math.abs(x - rain) <= 1 && y >= 1) ||
    (x * 3 + y * 5) % 11 === 0 ||
    (x < rain && y > 1 && soilDepth[i] < -0.68)
  );
};
export function create(e) {
  let network = new Set([21]),
    links = [],
    turn = 0,
    water = 8,
    pulse = 0,
    cur = 21;
  const connected = () => trees.filter((t) => network.has(t)).length;
  const soil = scenery("soil", e.invalidate);
  const bg = layer((c) => {
    box(c, grad(c, "#203f4b", "#87a792", 145), 0, 0, 900, 150);
    for (let i = 0; i < 37; i++) {
      const x = i * 26 - 7,
        h = 36 + ((i * 31) % 68);
      poly(c, i % 3 ? "#31575a" : "#44706b", [
        x - 20,
        143,
        x,
        142 - h,
        x + 22,
        143,
      ]);
    }
    box(c, grad(c, "#473746", "#252c3e"), 0, 143, 900, 367);
    const ridge = [0, 142];
    for (let x = 0; x <= 900; x += 10)
      ridge.push(x, 144 + 5 * Math.sin(x / 36));
    ridge.push(900, 159, 0, 159);
    poly(c, "#89715c", ridge);
    for (let i = 0; i < 125; i++) {
      const x = (i * 61) % 900,
        y = 165 + ((i * 103) % 335);
      line(c, "#76586b78", 1, [x, y, x - 7, y + 6, x + 4, y + 13]);
    }
    label(c, "F O R E S T   F L O O R", 20, 24, {
      color: "#edf3d4",
      mono: true,
      size: 12,
    });
  });
  function refresh() {
    e.stats({
      Water: water,
      Day: Math.min(14, turn + 1) + " / 14",
      Saplings: connected() + " / 3",
    });
    e.note(
      "Grow into a neighboring patch. Wet patches give 2 water, dry patches cost 2. " +
        (turn < 5
          ? "Rain moves to the middle on day 6."
          : turn < 10
            ? "Rain moves east on day 11."
            : "The final rain is in the east."),
    );
  }
  function grow(i) {
    if (network.has(i) || i < 0 || i >= 50) return;
    const from = adj(i).find((v) => network.has(v));
    if (from === undefined) return;
    links.push([from, i]);
    network.add(i);
    cur = i;
    pulse = 0.43;
    water = clamp(water + (wet(i, turn) ? 2 : -2), 0, 15);
    turn++;
    refresh();
    e.tone(280 + (i % 10) * 35, 0.12);
    if (connected() === 3)
      e.finish(
        "The forest blooms",
        "All three saplings are connected on day " + turn + ".",
        water * 35 + (15 - turn) * 60 + 300,
      );
    else if (water === 0 || turn >= 14)
      e.finish(
        "The dry season arrives",
        connected() +
          " of 3 saplings connected. Follow the wet patches to conserve water.",
        connected() * 90,
      );
  }
  refresh();
  return {
    animating: () => pulse > 0,
    step(dt) {
      pulse = Math.max(0, pulse - dt);
    },
    draw(c) {
      c.drawImage(bg, 0, 0);
      if (soil.naturalWidth) {
        c.drawImage(soil, 0, 0, 900, 510);
        box(c, "#23192d2b", 0, 150, 900, 360);
      }
      for (const t of trees) {
        const [x] = xy(t),
          ok = network.has(t);
        line(c, ok ? "#b0cf91" : "#917d72", 6, [x, 180, x, 129, x - 5, 101]);
        poly(c, ok ? "#8cca9d" : "#92967d", [
          x - 3,
          132,
          x - 33,
          106,
          x - 18,
          103,
          x,
          116,
        ]);
        poly(c, ok ? "#b0dea7" : "#a4a28a", [
          x,
          118,
          x + 12,
          91,
          x + 31,
          83,
          x + 22,
          109,
        ]);
        if (ok) circle(c, "#f1ba9c", x - 4, 99, 6);
      }
      for (let i = 0; i < 50; i++) {
        const [x, y] = xy(i);
        for (const n of adj(i))
          if (n > i) {
            const [a, b] = xy(n);
            line(c, "#77637685", 1, [
              x,
              y,
              (x + a) / 2 + 4,
              (y + b) / 2 - 4,
              a,
              b,
            ]);
          }
      }
      for (const [a, b] of links) {
        const [x, y] = xy(a),
          [u, v] = xy(b);
        line(c, "#b994b64d", 9, [x, y, (x + u) / 2 + 4, (y + v) / 2 - 4, u, v]);
        c.beginPath();
        c.moveTo(x, y);
        c.bezierCurveTo(x + (u - x) * 0.4 + 6, y + 4, u - 10, v - 7, u, v);
        c.strokeStyle = "#ffcbdb";
        c.lineWidth = 3;
        c.stroke();
        line(c, "#e7b2c0", 1.4, [
          (x + u) / 2,
          (y + v) / 2,
          (x + u) / 2 + 9,
          (y + v) / 2 - 13,
          (x + u) / 2 + 16,
          (y + v) / 2 - 15,
        ]);
      }
      for (let i = 0; i < 50; i++) {
        const [x, y] = xy(i),
          inNet = network.has(i),
          isWet = wet(i, turn),
          front = !inNet && adj(i).some((n) => network.has(n));
        if (front) ring(c, "#eedfb598", x, y, 15, 1.5);
        circle(
          c,
          inNet ? "#f4c9c8" : isWet ? "#7ebfb1" : "#9a8394",
          x,
          y,
          inNet ? 6 : isWet ? 6 : 4,
        );
        if (isWet && !inNet)
          poly(c, "#8fd1be", [x - 4, y - 3, x, y - 11, x + 4, y - 3]);
      }
      if (links.length && pulse) {
        const [a, b] = links.at(-1),
          [x, y] = xy(a),
          [u, v] = xy(b),
          t = 1 - pulse / 0.43;
        circle(c, "#fff59e", x + (u - x) * t, y + (v - y) * t, 6);
      }
      const [cx, cy] = xy(cur);
      ring(c, "#edd59f", cx, cy, 10, 1);
    },
    pointer(t, x, y) {
      if (t !== "down") return;
      const col = Math.round((x - ox) / dx),
        row = Math.round((y - oy) / dy);
      if (col >= 0 && col < nx && row >= 0 && row < ny) grow(row * nx + col);
    },
    key(k, on, r) {
      if (!on) return;
      const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -nx, ArrowDown: nx }[
        k
      ];
      if (d) cur = clamp(cur + d, 0, 49);
      if (!r && ["Space", "Enter"].includes(k)) grow(cur);
    },
  };
}
