import { building, tree } from "../city.js";
import {
  box,
  line,
  poly,
  circle,
  ring,
  label,
  layer,
  clamp,
  scenery,
  pointerCursor,
  moveCursor,
} from "../draw.js";
const buildings = [];
for (let row = 0; row < 3; row++)
  for (let col = 0; col < 6; col++) {
    const x = 124 + col * 101 + (row % 2) * 12,
      y = 113 + row * 97;
    buildings.push({
      x,
      y,
      w: 50 + (col % 3) * 5,
      h: 40 + ((row + col) % 3) * 8,
    });
  }
const clear = (x, y) =>
  x >= 38 &&
  x <= 865 &&
  y >= 99 &&
  y <= 465 &&
  !buildings.some(
    (b) => x > b.x - 8 && x < b.x + b.w + 8 && y > b.y - 8 && y < b.y + b.h + 8,
  );
export function create(e) {
  const feet = [
    { x: 57, y: 419 },
    { x: 88, y: 430 },
  ];
  let next = 0,
    steps = 0,
    wobble = 0,
    motion = 0,
    phase = 0,
    from = null,
    keyboard = false,
    cur = { x: 138, y: 420 };
  const mascot = scenery("kaiju", e.invalidate);
  const bg = layer((c) => {
    box(c, "#ebcd9f", 0, 0, 900, 510);
    box(c, "#b1c797", 738, 78, 147, 393, 35);
    for (let i = 0; i < 28; i++) {
      const x = 751 + ((i * 43) % 121),
        y = 94 + ((i * 57) % 335);
      circle(c, "#8ab08f", x, y, 5 + (i % 4));
      circle(c, "#b9cf9f", x - 2, y - 2, 4);
    }
    label(c, "PICNIC PARK", 808, 451, {
      size: 12,
      mono: true,
      align: "center",
    });
    label(c, "S U G A R   D I S T R I C T", 24, 32, { mono: true, size: 13 });
    for (let j = 0; j < 4; j++) {
      const y = 91 + j * 98;
      line(c, "#f7e3b7", 12, [0, y, 740, y]);
      c.setLineDash([8, 11]);
      line(c, "#bba784", 1, [0, y, 740, y]);
      c.setLineDash([]);
    }
    for (let j = 0; j < 3; j++) {
      const y = 192 + j * 96;
      for (let i = 0; i < 5; i++) {
        const x = 92 + i * 119;
        for (let k = 0; k < 4; k++) box(c, "#fff0c8", x + k * 4, y, 2, 9);
      }
    }
    for (let k = 0; k < 31; k++) {
      const x = 57 + ((k * 137) % 663),
        y = 105 + Math.floor(k / 10) * 97;
      circle(c, "#b4a47d", x + 2, y + 3, 4);
      circle(c, "#86a77e", x, y, 4);
    }
    buildings.forEach((b, i) => {
      const { x, y, w, h } = b;
      box(c, "#eedeb8", x - 4, y - 4, w + 8, h + 8, 3);
      building(c, x, y, w, h, 16 + ((i * 11) % 28), i);
      if (i % 3 === 0) tree(c, x - 6, y + h - 2, 4);
    });
    for (let i = 0; i < 4; i++) {
      const x = 762 + (i % 2) * 59,
        y = 175 + Math.floor(i / 2) * 80;
      box(c, "#a78464", x, y, 22, 6, 2);
      box(c, "#8d775f", x - 1, y + 8, 24, 3, 1);
    }
    for (let i = 0; i < 8; i++) {
      const x = 46 + i * 91,
        y = 92 + (i % 3) * 98;
      box(c, "#796658", x + 1, y + 2, 15, 6, 3);
      box(c, i % 2 ? "#6a9ea1" : "#db8765", x, y, 15, 6, 3);
      box(c, "#d8e4ca", x + 4, y + 1, 6, 3, 1);
    }
  });
  function info() {
    e.stats({
      Step: steps + 1,
      Foot: next ? "Right" : "Left",
      Wobble: Math.round(wobble) + "%",
    });
  }
  function stepTo(x, y) {
    if (motion > 0) return;
    const fixed = feet[1 - next],
      reach = Math.hypot(fixed.x - x, fixed.y - y),
      stride = Math.hypot(feet[next].x - x, feet[next].y - y);
    if (!clear(x, y) || reach > 112 || reach < 15) {
      e.note("Plant your foot on an open street inside the reach circle.");
      return;
    }
    from = { ...feet[next] };
    feet[next] = { x, y };
    motion = 0.32;
    phase = next;
    next = 1 - next;
    steps++;
    wobble = clamp(
      wobble * 0.82 +
        Math.max(0, stride - 95) * 0.63 +
        Math.max(0, reach - 89) * 0.33 -
        6,
      0,
      115,
    );
    info();
    e.tone(155 + (steps % 2) * 32, 0.08);
    if (wobble >= 100)
      e.finish(
        "Cake down!",
        "A long stride sent the cake sliding. Try shorter recovery steps.",
        steps,
      );
    else if (feet.every((f) => f.x >= 740)) {
      e.finish(
        "Cake delivered!",
        steps + " steps · " + Math.round(wobble) + "% wobble",
        Math.max(100, 1500 - steps * 15 - wobble * 2),
      );
    } else
      e.note(
        next
          ? "Right foot next. Keep the frosting level."
          : "Left foot next. The picnic is in the park to the east.",
      );
  }
  info();
  e.note(
    "Get both feet to the green park. The circle shows your next foot’s reach.",
  );
  return {
    animating: () => motion > 0,
    step(dt) {
      motion = Math.max(0, motion - dt);
    },
    draw(c) {
      c.drawImage(bg, 0, 0);
      const fixed = feet[1 - next];
      c.setLineDash([5, 7]);
      ring(c, "#497d64ad", fixed.x, fixed.y, 112, 2);
      c.setLineDash([]);
      const f = feet.map((p) => ({ ...p }));
      if (motion && from) {
        const a = motion / 0.32;
        f[phase].x += (from.x - f[phase].x) * a;
        f[phase].y += (from.y - f[phase].y) * a - Math.sin(Math.PI * a) * 16;
      }
      const x = (f[0].x + f[1].x) / 2,
        y = (f[0].y + f[1].y) / 2 - 24;
      const shadow = "#56584342";
      c.save();
      c.translate(x, y);
      c.scale(1, 0.38);
      circle(c, shadow, 4, 54, 39);
      c.restore();
      poly(c, "#55917d", [
        x - 12,
        y - 7,
        x - 31,
        y + 2,
        x - 63,
        y - 8,
        x - 49,
        y + 5,
        x - 24,
        y + 16,
        x + 1,
        y + 11,
      ]);
      f.forEach((p, i) => {
        const kx = (p.x + x) / 2 + (i ? 11 : -13),
          ky = (p.y + y) / 2 - 4;
        line(c, "#477f71", 12, [x + (i ? 8 : -8), y, kx, ky, p.x, p.y]);
        box(c, i ? "#65ac8d" : "#76b89b", p.x - 10, p.y - 6, 23, 12, 6);
      });
      if (mascot.naturalWidth) {
        c.drawImage(mascot, x - 42, y - 76, 92, 83);
      } else {
        circle(c, "#7ebd9d", x, y - 20, 27);
        circle(c, "#87c9a5", x + 6, y - 47, 23);
        box(c, "#8acba4", x + 6, y - 55, 30, 18, 8);
        circle(c, "#28493f", x + 17, y - 55, 3);
        line(c, "#759e7b", 9, [x + 13, y - 21, x + 26, y - 13, x + 40, y - 23]);
      }
      c.save();
      c.translate(x + 42, y - 39);
      c.rotate(
        (next ? 1 : -1) * wobble * 0.003 +
          Math.sin(motion * 18) * motion * 0.22,
      );
      box(c, "#e8e2b7", -21, 0, 43, 4, 2);
      box(c, "#ed9db3", -14, -12, 29, 12, 3);
      box(c, "#fff2ce", -14, -13, 29, 4, 2);
      box(c, "#eeafaa", -9, -22, 19, 10, 3);
      box(c, "#fff1ca", -9, -23, 19, 4, 2);
      box(c, "#f69661", 0, -29, 2, 7);
      circle(c, "#f3c13f", 1, -31, 2);
      c.restore();
      if (keyboard) pointerCursor(c, cur);
    },
    pointer(t, x, y) {
      if (t === "down") {
        keyboard = false;
        stepTo(x, y);
      }
    },
    key(k, on, r) {
      if (!on) return;
      if (moveCursor(cur, k, 12)) keyboard = true;
      if (!r && ["Space", "Enter"].includes(k)) stepTo(cur.x, cur.y);
    },
  };
}
