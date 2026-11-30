import { building, tree } from "../city.js";
import { box, poly, label, line, circle, ring, layer, rand } from "../draw.js";
const nx = 9,
  ny = 5,
  x0 = 44,
  y0 = 66,
  dx = 90,
  dy = 77;
const bank = (i) => i % nx !== 4 || [1, 3].includes(Math.floor(i / nx));
const near = (i) =>
  [
    i - nx,
    i + nx,
    ...(i % nx ? [i - 1] : []),
    ...(i % nx < nx - 1 ? [i + 1] : []),
  ].filter((v) => v >= 0 && v < nx * ny && bank(v));
const palette = ["#e86946", "#4788aa"],
  names = ["Tomato", "Basil Blue"],
  stadium = 2 * nx + 6;
const val = (i) =>
  i === stadium ? 5 : 1 + ((i * 13 + Math.floor(i / nx) * 3) % 4);
export function create(e) {
  const owner = new Int8Array(nx * ny).fill(-1);
  owner[18] = 0;
  owner[26] = 1;
  let turn = 0,
    cursor = 18,
    bonus = [0, 0];
  const board = layer((c) => {
    box(c, "#f2d9a9", 0, 0, 900, 510);
    const rng = rand(712);
    box(c, "#7bb7b6", x0 + 4 * dx - 7, 0, dx + 13, 510);
    for (let j = 0; j < 90; j++) {
      const x = x0 + dx * 4 + rng() * dx,
        y = rng() * 510;
      line(c, "#add3bf", 1, [x, y, x + 8, y]);
    }
    label(c, "L I T T L E   B A S I N", 30, 28, {
      size: 13,
      mono: true,
      color: "#684a39",
    });
    label(c, "PIZZERIA DISTRICTS", 871, 28, {
      align: "right",
      size: 12,
      mono: true,
      color: "#684a39",
    });
    for (let i = 0; i < nx * ny; i++) {
      if (!bank(i)) continue;
      const x = x0 + (i % nx) * dx,
        y = y0 + Math.floor(i / nx) * dy;
      if (i % nx === 4) {
        box(c, "#d3b189", x - 5, y + 13, dx + 10, 39, 2);
        for (let k = 2; k < dx; k += 8) box(c, "#a88061", x + k, y + 15, 2, 35);
        continue;
      }
      box(c, "#bfaf82", x + 1, y + 3, dx - 8, dy - 8, 7);
      box(c, "#d8c799", x, y, dx - 8, dy - 8, 7);
      if (i !== stadium) {
        const v = val(i);
        if (v === 2) {
          building(c, x + 9, y + 14, 25, 19, 12, i);
          building(c, x + 43, y + 39, 24, 17, 16, i + 1);
        }
        if (v === 3) {
          building(c, x + 10, y + 15, 51, 24, 16, i + 1);
          tree(c, x + 17, y + 55, 5);
          tree(c, x + 40, y + 55, 5);
        }
        if (v === 4) {
          building(c, x + 8, y + 12, 25, 38, 15, i);
          building(c, x + 42, y + 19, 25, 29, 22, i + 2);
        }
      }
      if (i === stadium) {
        box(c, "#b38d76", x + 5, y + 5, 69, 54, 20);
        box(c, "#e3cab0", x + 10, y + 10, 59, 44, 16);
        box(c, "#6d986a", x + 16, y + 15, 47, 33, 7);
        line(c, "#e6e8bf", 1, [x + 40, y + 16, x + 40, y + 47]);
        ring(c, "#e5e5bb", x + 40, y + 31, 6, 1);
      } else if (val(i) === 1) {
        for (let n = 0; n < 4; n++) {
          const tx = x + 9 + ((n * 13 + i * 7) % 62),
            ty = y + 12 + ((n * 17 + i * 11) % 42);
          circle(c, "#808d67", tx + 2, ty + 3, 6);
          circle(c, "#91a879", tx, ty, 6);
        }
      } else if (val(i) === 4) {
        for (let n = 0; n < 6; n++) {
          box(c, n % 2 ? "#ece2bf" : "#c86e55", x + 8 + n * 6, y + 29, 6, 7);
        }
      }
    }
    label(c, "Orders per block are printed on the map.", 30, 485, {
      color: "#74583e",
      size: 13,
    });
  });
  const legal = (p) =>
    Array.from(owner.keys()).filter(
      (i) => bank(i) && owner[i] === -1 && near(i).some((n) => owner[n] === p),
    );
  const score = (p) =>
    owner.reduce((n, o, i) => n + (o === p ? val(i) : 0), bonus[p]);
  function update() {
    e.stats({
      Tomato: score(0),
      "Basil Blue": score(1),
      Turn: Math.min(20, turn + 1) + " / 20",
    });
    e.note(
      names[turn % 2] +
        ", claim a highlighted block. The stadium pays five extra orders at halftime.",
    );
  }
  function place(i) {
    const p = turn % 2;
    if (!legal(p).includes(i)) return;
    owner[i] = p;
    cursor = i;
    turn++;
    e.tone(p ? 370 : 525);
    if (turn === 10 && owner[stadium] >= 0) bonus[owner[stadium]] += 5;
    if (turn < 20 && !legal(turn % 2).length && legal(p).length) turn++;
    update();
    if (turn >= 20 || !legal(turn % 2).length) {
      const a = score(0),
        b = score(1);
      e.finish(
        a === b ? "A delicious draw" : names[a > b ? 0 : 1] + " wins!",
        a + " tomato orders · " + b + " basil orders",
        Math.max(a, b),
      );
    }
  }
  update();
  return {
    draw(c) {
      c.drawImage(board, 0, 0);
      const valid = legal(turn % 2);
      for (let i = 0; i < owner.length; i++) {
        if (!bank(i)) continue;
        const x = x0 + (i % nx) * dx,
          y = y0 + Math.floor(i / nx) * dy;
        if (owner[i] >= 0)
          box(c, palette[owner[i]] + "b3", x, y, dx - 8, dy - 8, 7);
        if (valid.includes(i)) {
          c.strokeStyle = palette[turn % 2];
          c.lineWidth = 4;
          c.strokeRect(x + 2, y + 2, dx - 12, dy - 12);
        }
        const labelText =
          i === 18 || i === 26
            ? "OVEN"
            : i === stadium
              ? "ARENA"
              : i % nx === 4
                ? "BRIDGE"
                : "";
        if (labelText) {
          box(c, "#3e4b3ee6", x + 3, y + 3, 51, 14, 3);
          label(c, labelText, x + 29, y + 10, {
            color: "#fff0c4",
            size: 9,
            mono: true,
            align: "center",
          });
        }
        circle(c, "#fff1ca", x + dx - 25, y + dy - 25, 11);
        label(c, String(val(i)), x + dx - 25, y + dy - 25, {
          size: 13,
          align: "center",
        });
      }
      const cx = x0 + (cursor % nx) * dx,
        cy = y0 + Math.floor(cursor / nx) * dy;
      c.strokeStyle = "#342e2a";
      c.lineWidth = 2;
      c.strokeRect(cx + 5, cy + 5, dx - 18, dy - 18);
    },
    pointer(t, x, y) {
      if (t !== "down") return;
      const col = Math.floor((x - x0) / dx),
        row = Math.floor((y - y0) / dy);
      if (col >= 0 && col < nx && row >= 0 && row < ny) place(row * nx + col);
    },
    key(k, on, rep) {
      if (!on) return;
      const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -nx, ArrowDown: nx }[
        k
      ];
      if (d) cursor = Math.max(0, Math.min(owner.length - 1, cursor + d));
      if (!rep && ["Space", "Enter"].includes(k)) place(cursor);
    },
  };
}
