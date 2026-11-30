import { relief } from "./relief.js";
import {
  box,
  circle,
  ring,
  line,
  poly,
  label,
  layer,
  clamp,
  pointerCursor,
  moveCursor,
} from "../draw.js";
function ground(x, y) {
  const a = clamp((x / 900) * 39, 0, 38.999),
    b = clamp((y / 510) * 31, 0, 30.999),
    i = Math.floor(a),
    j = Math.floor(b),
    u = a - i,
    v = b - j;
  return (
    (1 - v) * ((1 - u) * relief[j][i] + u * relief[j][i + 1]) +
    v * ((1 - u) * relief[j + 1][i] + u * relief[j + 1][i + 1])
  );
}
const bells = [
    { x: 323, y: 280 },
    { x: 603, y: 204 },
  ],
  cup = { x: 824, y: 264 };
export function create(e) {
  let pegs = [],
    trail = [],
    ghost = [],
    ball = null,
    rolling = false,
    attempt = 0,
    hit = [false, false],
    time = 0,
    cursor = { x: 420, y: 245 },
    keyboard = false;
  const bg = layer((c) => {
    const colors = [
      "#31675e",
      "#397469",
      "#467e70",
      "#598c79",
      "#739983",
      "#8aa88c",
      "#9bb396",
      "#aec09c",
    ];
    box(c, colors[0], 0, 0, 900, 510);
    for (let y = 0; y < 510; y += 4)
      for (let x = 0; x < 900; x += 4) {
        const z = ground(x, y);
        const k = Math.floor(z * 0.64);
        c.fillStyle = colors[clamp(k, 0, 7)];
        c.fillRect(x, y, 4, 4);
        const shade = clamp(
          (ground(x + 4, y + 4) - ground(x - 4, y - 4)) * 0.23,
          -0.32,
          0.32,
        );
        c.fillStyle =
          shade < 0
            ? "rgba(18,49,47," + -shade + ")"
            : "rgba(255,235,174," + shade + ")";
        c.fillRect(x, y, 4, 4);
      }
    // Marching squares over the sampled elevation surface.
    c.strokeStyle = "#e0e6bca3";
    c.lineWidth = 1;
    c.beginPath();
    for (let y = 0; y < 510; y += 9)
      for (let x = 0; x < 900; x += 9) {
        const p = [
            [x, y],
            [x + 9, y],
            [x + 9, y + 9],
            [x, y + 9],
          ],
          v = p.map(([a, b]) => ground(a, b));
        for (
          let k = Math.ceil(Math.min(...v) * 1.5);
          k <= Math.floor(Math.max(...v) * 1.5);
          k++
        ) {
          const z = k / 1.5,
            cut = [];
          for (let i = 0; i < 4; i++) {
            const j = (i + 1) % 4;
            if (v[i] < z === v[j] < z) continue;
            const t = (z - v[i]) / (v[j] - v[i]);
            cut.push([
              p[i][0] + (p[j][0] - p[i][0]) * t,
              p[i][1] + (p[j][1] - p[i][1]) * t,
            ]);
          }
          for (let i = 1; i < cut.length; i += 2) {
            c.moveTo(...cut[i - 1]);
            c.lineTo(...cut[i]);
          }
        }
      }
    c.stroke();
    box(c, "#193d35df", 19, 17, 224, 31, 5);
    label(c, "ALEXANDRIA  /  TERRAIN TABLE", 31, 33, {
      size: 11,
      mono: true,
      color: "#e7e6bc",
    });
    for (const y of [62, 465]) {
      line(c, "#274f44", 9, [25, y, 875, y]);
      line(c, "#e2d9a9", 3, [25, y - 3, 875, y - 3]);
    }
    circle(c, "#244f4c", cup.x, cup.y, 37);
    ring(c, "#c9d8bd", cup.x, cup.y, 32, 5);
    circle(c, "#7dc4bb", cup.x, cup.y, 24);
    ring(c, "#c7ecda", cup.x, cup.y, 15, 2);
    label(c, "FOUNTAIN", cup.x, cup.y + 48, {
      color: "#fff6ce",
      mono: true,
      size: 11,
      align: "center",
    });
  });
  function update() {
    e.stats({
      Bumpers: pegs.length + " / 3",
      Bells: hit.filter(Boolean).length + " / 2",
      Launches: attempt,
    });
    e.actions([
      {
        label: "Launch marble",
        disabled: rolling,
        run() {
          ghost = trail;
          trail = [];
          hit = [false, false];
          time = 0;
          ball = { x: 70, y: 270, vx: 118, vy: -2 };
          rolling = true;
          attempt++;
          update();
          e.tone(450);
        },
      },
      {
        label: "Undo bumper",
        disabled: rolling || !pegs.length,
        run() {
          pegs.pop();
          update();
        },
      },
      {
        label: "Clear bumpers",
        disabled: rolling || !pegs.length,
        run() {
          pegs = [];
          update();
        },
      },
    ]);
  }
  function add(x, y) {
    if (
      rolling ||
      pegs.length >= 3 ||
      x < 95 ||
      x > 800 ||
      y < 80 ||
      y > 444 ||
      bells.some((p) => Math.hypot(p.x - x, p.y - y) < 42) ||
      pegs.some((p) => Math.hypot(p.x - x, p.y - y) < 42)
    )
      return;
    pegs.push({ x, y });
    update();
  }
  function fail() {
    rolling = false;
    e.note("The last trail is visible. Adjust your bumpers and launch again.");
    update();
  }
  update();
  e.note(
    "Ring both brass bells, then reach the blue fountain. Tap open terrain to add bumpers.",
  );
  return {
    animating: () => rolling,
    step(dt) {
      time += dt;
      const b = ball,
        gx = (ground(b.x + 5, b.y) - ground(b.x - 5, b.y)) / 10,
        gy = (ground(b.x, b.y + 5) - ground(b.x, b.y - 5)) / 10;
      b.vx += (43 - 95 * gx - b.vx * 0.23) * dt;
      b.vy += (-105 * gy - b.vy * 0.23 + (264 - b.y) * 0.035) * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < 74 || b.y > 453) {
        b.y = clamp(b.y, 74, 453);
        b.vy *= -0.79;
      }
      if (b.x < 29) {
        b.x = 29;
        b.vx = Math.abs(b.vx);
      }
      for (const p of pegs) {
        const dx = b.x - p.x,
          dy = b.y - p.y,
          d = Math.hypot(dx, dy) || 1;
        if (d >= 23) continue;
        const nx = dx / d,
          ny = dy / d,
          v = b.vx * nx + b.vy * ny;
        b.x = p.x + nx * 23;
        b.y = p.y + ny * 23;
        if (v < 0) {
          b.vx -= 1.65 * v * nx;
          b.vy -= 1.65 * v * ny;
          e.tone(340, 0.07);
        }
      }
      bells.forEach((bell, i) => {
        if (!hit[i] && Math.hypot(b.x - bell.x, b.y - bell.y) < 36) {
          hit[i] = true;
          update();
          e.tone(600 + i * 200, 0.15);
        }
      });
      if (
        !trail.length ||
        Math.hypot(b.x - trail.at(-2), b.y - trail.at(-1)) > 5
      )
        trail.push(b.x, b.y);
      if (Math.hypot(b.x - cup.x, b.y - cup.y) < 37 && hit.every(Boolean)) {
        rolling = false;
        e.finish(
          "Both bells ringing!",
          attempt + " launches · " + pegs.length + " bumpers",
          Math.max(80, 1200 - attempt * 35 - pegs.length * 20),
        );
      } else if (b.x > 905 || time > 20) fail();
    },
    draw(c) {
      c.drawImage(bg, 0, 0);
      if (ghost.length > 2) line(c, "#eaf0c27a", 2, ghost);
      if (trail.length > 2) line(c, "#fff1ad", 2, trail);
      for (let i = 0; i < bells.length; i++) {
        const b = bells[i];
        ring(c, hit[i] ? "#d2ff9f" : "#fdd876", b.x, b.y, 26, 2);
        poly(c, "#e6ac4d", [
          b.x - 13,
          b.y + 8,
          b.x - 9,
          b.y + 1,
          b.x - 7,
          b.y - 10,
          b.x,
          b.y - 15,
          b.x + 7,
          b.y - 10,
          b.x + 9,
          b.y + 1,
          b.x + 13,
          b.y + 8,
        ]);
        circle(c, "#fff1a9", b.x, b.y + 11, 3);
      }
      for (const p of pegs) {
        circle(c, "#365d4b", p.x + 3, p.y + 5, 18);
        circle(c, "#d7643e", p.x, p.y, 17);
        ring(c, "#ffe0a0", p.x, p.y, 13, 3);
      }
      const b = ball || { x: 70, y: 270 };
      circle(c, "#28493f7a", b.x + 4, b.y + 6, 10);
      const metal = c.createRadialGradient(
        b.x - 4,
        b.y - 5,
        0,
        b.x + 1,
        b.y + 2,
        13,
      );
      metal.addColorStop(0, "#fff6c1");
      metal.addColorStop(0.24, "#ffd078");
      metal.addColorStop(0.54, "#db792c");
      metal.addColorStop(0.76, "#9b542f");
      metal.addColorStop(1, "#eebc74");
      circle(c, metal, b.x, b.y, 11);
      circle(c, "#fff3c5", b.x - 4, b.y - 5, 2.5);
      if (keyboard) pointerCursor(c, cursor);
    },
    pointer(t, x, y) {
      if (t === "down") {
        keyboard = false;
        add(x, y);
      }
    },
    key(k, on, r) {
      if (!on) return;
      if (moveCursor(cursor, k)) keyboard = true;
      if (!r && ["Enter", "Space"].includes(k)) add(cursor.x, cursor.y);
    },
  };
}
