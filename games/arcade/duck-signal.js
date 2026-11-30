import {
  W,
  H,
  box,
  circle,
  ring,
  line,
  poly,
  label,
  rand,
  layer,
  pointerCursor,
  moveCursor,
  clamp,
} from "../draw.js";
const shore = (x) => 258 + 55 * Math.sin(x / 146) + 23 * Math.sin(x / 64);
function duck(c, x, y, s) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.fillStyle = "#efb431";
  c.beginPath();
  c.ellipse(0, 3, 16, 10, -0.08, 0, 7);
  c.fill();
  poly(c, "#f7c745", -10, 3, -23, -7, -16, 8);
  circle(c, "#ffda44", 9, -7, 9);
  poly(c, "#ee7333", 15, -8, 24, -5, 15, -3);
  circle(c, "#26392d", 12, -9, 1.8);
  c.restore();
}
export function create(e) {
  const day = new Date().toISOString().slice(0, 10),
    random = rand(Number(day.replaceAll("-", "")));
  const tx = 100 + random() * 695,
    target = { x: tx, y: shore(tx) + (random() - 0.5) * 140 };
  const pings = [],
    cursor = { x: 450, y: 250 };
  let guess = false,
    mark = null,
    keyboard = false;
  const base = layer((c) => {
    box(c, "#17636b", 0, 0, W, H);
    const rng = rand(182);
    for (const side of [-1, 1])
      for (let k = 0; k < 4; k++) {
        const band = [];
        for (let x = -5; x <= 905; x += 5)
          band.push(x, shore(x) + side * (90 - k * 12));
        for (let x = 905; x >= -5; x -= 5)
          band.push(x, shore(x) + side * (78 - k * 12));
        poly(c, ["#438e88", "#378580", "#2e7b79", "#237170"][k], band);
      }
    for (let i = 0; i < 260; i++) {
      const x = rng() * W,
        y = rng() * H;
      line(c, "#52918a6b", 1, [x, y, x + 5, y - 1, x + 12, y]);
    }
    for (const side of [-1, 1]) {
      const path = [];
      for (let x = -5; x <= W + 5; x += 5)
        path.push(x, shore(x) + side * (89 + 9 * Math.cos(x / 39)));
      c.save();
      c.beginPath();
      c.moveTo(path[0], path[1]);
      for (let i = 2; i < path.length; i += 2) c.lineTo(path[i], path[i + 1]);
      c.lineTo(W, side < 0 ? -5 : H + 5);
      c.lineTo(0, side < 0 ? -5 : H + 5);
      c.closePath();
      c.fillStyle = "#a8b799";
      c.fill();
      c.clip();
      for (let row = -2; row < 18; row++)
        for (let col = -2; col < 30; col++) {
          const x = col * 37 + row * 6,
            y = row * 33;
          poly(c, "#d7d1a9", [
            x + 2,
            y + 2,
            x + 29,
            y + 2,
            x + 34,
            y + 26,
            x + 7,
            y + 26,
          ]);
          const colr = rng() > 0.3 ? "#829989" : "#6d8d7c";
          poly(c, colr, [
            x + 6,
            y + 6,
            x + 19,
            y + 6,
            x + 22,
            y + 17,
            x + 9,
            y + 17,
          ]);
          box(c, "#ad9f82", x + 20, y + 17, 6, 6);
        }
      c.restore();
      line(c, "#ece1ad", 3, path);
    }
    for (const x of [106, 143, 184, 603, 639, 675]) {
      const y = shore(x) - 95;
      box(c, "#e3c995", x, y - 12, 7, 36);
      box(c, "#987f62", x + 1, y + 5, 5, 19);
    }
    for (let i = 0; i < 8; i++) {
      const x = 42 + i * 111,
        y = shore(x) + (i % 2 ? 70 : -69);
      c.save();
      c.translate(x, y);
      c.rotate(i * 0.87);
      poly(c, "#214d54", [-8, 0, -3, -3, 8, -2, 11, 0, 7, 3, -3, 3]);
      box(c, "#f1dbb4", -4, -1.5, 8, 3, 1);
      c.restore();
    }
    for (const [x, y] of [
      [245, 91],
      [608, 38],
      [182, 431],
      [779, 414],
    ]) {
      box(c, "#91a57c", x - 26, y - 16, 52, 32, 8);
      for (let j = 0; j < 6; j++) {
        const tx = x - 18 + (j % 3) * 15,
          ty = y - 5 + Math.floor(j / 3) * 12;
        circle(c, "#627f6f", tx + 2, ty + 2, 5);
        circle(c, "#82a288", tx, ty, 5);
      }
    }
    label(c, "W E S T   Q U A Y", 79, 105, { color: "#294c47", size: 13 });
    label(c, "E A S T   B A S I N", 627, 385, { color: "#294c47", size: 13 });
    for (let x = 0; x < W; x += 75) line(c, "#ffffdd19", 1, [x, 0, x, H]);
    for (let y = 0; y < H; y += 75) line(c, "#ffffdd19", 1, [0, y, W, y]);
    box(c, "#103d3be6", 17, 15, 210, 34, 6);
    label(c, "HARBOR SURVEY  /  " + day, 29, 32, {
      mono: true,
      color: "#edeac4",
      size: 11,
    });
    box(c, "#173e39d9", 18, 454, 110, 38, 5);
    line(c, "#f4e5c0", 2, [31, 477, 93.5, 477]);
    line(c, "#f4e5c0", 1, [31, 474, 31, 480]);
    line(c, "#f4e5c0", 1, [93.5, 474, 93.5, 480]);
    label(c, "250 m", 30, 466, { mono: true, size: 10, color: "#f4e5c0" });
    box(c, "#103d3bd9", 705, 455, 177, 36, 6);
    duck(c, 729, 474, 0.62);
    label(c, "DAILY DUCK", 755, 473, {
      mono: true,
      color: "#f3df91",
      size: 12,
    });
  });
  function refresh() {
    e.stats({
      Pings: pings.length + " / 3",
      Mode: guess ? "Final guess" : "Sonar",
    });
    e.actions([
      {
        label: "Send ping",
        selected: !guess,
        disabled: pings.length >= 3,
        run() {
          guess = false;
          refresh();
        },
      },
      {
        label: "Make final guess",
        selected: guess,
        run() {
          guess = true;
          refresh();
          e.note("Choose the duck’s location on the chart.");
        },
      },
    ]);
  }
  function select(x, y) {
    if (mark) return;
    if (guess) {
      const d = Math.hypot(x - target.x, y - target.y) * 4;
      mark = { x, y };
      e.tone(d < 140 ? 750 : 260);
      e.finish(
        d < 150 ? "Duck located!" : "Duck revealed",
        Math.round(d) + " m from the duck · " + pings.length + " pings",
        Math.max(10, 1200 - d + (3 - pings.length) * 100),
      );
      return;
    }
    const d = Math.hypot(x - target.x, y - target.y),
      low = Math.floor(d / 35) * 35;
    pings.push({ x, y, lo: low, hi: low + 35 });
    e.tone(420, 0.22);
    guess = pings.length === 3;
    refresh();
    e.note(
      "Ping " +
        pings.length +
        " · " +
        low * 4 +
        "–" +
        (low + 35) * 4 +
        " m away." +
        (guess ? " Place your final guess." : " Look for overlapping bands."),
    );
  }
  refresh();
  return {
    draw(c) {
      c.drawImage(base, 0, 0);
      for (let i = 0; i < pings.length; i++) {
        const p = pings[i],
          col = ["#e8d47a", "#9feace", "#ffc484"][i];
        c.beginPath();
        c.arc(p.x, p.y, p.hi, 0, 2 * Math.PI);
        if (p.lo) c.arc(p.x, p.y, p.lo, 0, 2 * Math.PI, true);
        c.fillStyle = col + "37";
        c.fill();
        ring(c, col, p.x, p.y, p.hi);
        if (p.lo) ring(c, col, p.x, p.y, p.lo);
        circle(c, col, p.x, p.y, 5);
        label(
          c,
          String(i + 1),
          clamp(p.x + 8, 10, 875),
          clamp(p.y - 8, 12, 495),
          { color: "#fff", size: 14 },
        );
      }
      if (mark) {
        line(c, "#ffdf91", 2, [mark.x, mark.y, target.x, target.y]);
        duck(c, target.x, target.y, 1.15);
        ring(c, "white", mark.x, mark.y, 7);
      }
      if (keyboard) pointerCursor(c, cursor);
    },
    pointer(t, x, y) {
      if (t === "down") {
        keyboard = false;
        select(x, y);
      }
    },
    key(k, on, rep) {
      if (!on) return;
      if (moveCursor(cursor, k)) {
        keyboard = true;
      }
      if (!rep && ["Enter", "Space"].includes(k)) select(cursor.x, cursor.y);
    },
  };
}
