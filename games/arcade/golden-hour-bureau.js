import {
  box,
  circle,
  poly,
  line,
  label,
  grad,
  clamp,
  scenery,
} from "../draw.js";
const missions = [
  { day: 80, minute: 1054, pier: 19, lens: 50 },
  { day: 115, minute: 1107, pier: -26, lens: 70 },
  { day: 238, minute: 1099, pier: 30, lens: 35 },
];
const rad = Math.PI / 180;
function sun(day, minute) {
  const lat = 45 * rad,
    dec = 23.44 * rad * Math.sin((2 * Math.PI * (day - 81)) / 365),
    hour = (minute / 4 - 180) * rad;
  const alt = Math.asin(
    Math.sin(lat) * Math.sin(dec) +
      Math.cos(lat) * Math.cos(dec) * Math.cos(hour),
  );
  const az = Math.atan2(
    Math.sin(hour),
    Math.cos(hour) * Math.sin(lat) - Math.tan(dec) * Math.cos(lat),
  );
  return { alt, az };
}
const clock = (m) => Math.floor(m / 60) + ":" + String(m % 60).padStart(2, "0");
export function create(e) {
  let which = 0,
    position = 0,
    minute = 1030,
    lens = 35,
    shots = 0;
  const harbor = scenery("harbor", e.invalidate);
  const assignment = () => missions[which];
  function projection() {
    const m = assignment(),
      target = sun(m.day, m.minute),
      s = sun(m.day, minute),
      f = (530 * lens) / 50;
    return {
      sx: 450 + f * Math.tan(s.az - target.az),
      sy: 272 - f * Math.tan(s.alt),
      ax: 450 + ((m.pier - position) * 3.3 * lens) / 50,
      ay: 272 - f * Math.tan(target.alt),
      scale: lens / 50,
    };
  }
  function scene(c, ui = true) {
    const p = projection(),
      { sx, sy, ax, ay, scale } = p,
      water = 368,
      open = 37 * scale;
    box(c, grad(c, "#998db3", "#f5ba91", 310), 0, 0, 900, water);
    circle(c, "#ffdb85", sx, sy, 16 * scale);
    for (let i = 0; i < 3; i++) {
      const pts = [-20, water];
      for (let x = -20; x <= 930; x += 17) {
        const h =
          204 +
          i * 35 +
          19 * Math.sin(x * 0.009 + i) +
          10 * Math.sin(x * 0.027 + i * 5);
        pts.push(x, h);
      }
      pts.push(930, water);
      poly(c, ["#ad96b1", "#a888a1", "#927e91"][i], pts);
    }
    // Render the sun in front of the haze, clipped by distant silhouettes below the skyline.
    if (sy < 272) {
      c.save();
      c.beginPath();
      c.rect(0, 0, 900, 280);
      c.clip();
      circle(c, "#ffdc82", sx, sy, 16 * scale);
      c.restore();
    }
    box(c, grad(c, "#c68e98", "#5d6683"), 0, water, 900, 510 - water);
    if (harbor.naturalWidth) {
      c.drawImage(harbor, -13 - position * 0.21, -10, 926, 530);
      c.save();
      c.beginPath();
      c.rect(0, 0, 900, 303);
      c.clip();
      circle(c, "#ffe7a4", sx, sy, 16 * scale);
      c.restore();
    }
    for (let i = 0; i < 31; i++) {
      const y = water + 3 + i * 6,
        w = (6 + i * 2.7) * scale;
      line(c, "#ffd49b94", 2 + Math.floor(i / 12), [
        sx - w + Math.sin(i * 5) * 10,
        y,
        sx + w + Math.cos(i * 3) * 10,
        y,
      ]);
    }
    const deck = ay - open - 15 * scale,
      step = 148 * scale;
    // A compound path leaves every opening transparent to sky and water.
    c.fillStyle = "#705b70";
    c.beginPath();
    c.rect(-100, deck, 1100, Math.max(1, water + 21 - deck));
    for (let i = -12; i <= 12; i++) {
      const x = ax + i * step;
      if (x < -open || x > 900 + open) continue;
      c.moveTo(x - open, water + 23);
      c.lineTo(x - open, ay + 4);
      c.arc(x, ay + 4, open, Math.PI, 0);
      c.lineTo(x + open, water + 23);
      c.closePath();
    }
    c.fill("evenodd");
    box(c, "#4e495e", 0, deck - 6 * scale, 900, 8 * scale);
    for (let i = -14; i < 15; i++) {
      const x = ax + (i + 0.5) * step;
      box(c, "#5e5266", x, deck - 14 * scale, 4 * scale, 11 * scale);
    }
    c.save();
    c.strokeStyle = "#c69790";
    c.lineWidth = 4 * scale;
    for (let i = -12; i <= 12; i++) {
      const x = ax + i * step;
      if (x < -open || x > 900 + open) continue;
      c.beginPath();
      c.arc(x, ay + 4, open + 2 * scale, Math.PI, Math.PI * 2);
      c.stroke();
      for (let j = 0; j <= 10; j++) {
        const a = Math.PI + (j * Math.PI) / 10;
        line(c, "#91737d", 1.5 * scale, [
          x + Math.cos(a) * (open + 3 * scale),
          ay + 4 + Math.sin(a) * (open + 3 * scale),
          x + Math.cos(a) * (open + 9 * scale),
          ay + 4 + Math.sin(a) * (open + 9 * scale),
        ]);
      }
      line(c, "#a17b83", 2 * scale, [
        x - open - 2,
        ay + 4,
        x - open - 2,
        water + 18,
      ]);
    }
    c.restore();
    line(c, "#e1ad90", 2 * scale, [0, deck, 900, deck]);
    line(c, "#544b63", 1.5 * scale, [
      0,
      deck - 14 * scale,
      900,
      deck - 14 * scale,
    ]);
    for (let i = -12; i < 13; i++) {
      const x = ax + (i + 0.5) * step;
      if (x < -50 || x > 950) continue;
      poly(c, "#675c7866", [
        x - step * 0.21,
        water + 17,
        x + step * 0.21,
        water + 17,
        x + step * 0.13,
        water + 46,
        x + step * 0.04,
        water + 56,
        x - step * 0.13,
        water + 39,
      ]);
      box(c, "#736479", x - step * 0.23, water + 12, step * 0.46, 6 * scale, 2);
    }
    const bx = 110 - position * 2;
    poly(c, "#413d53", [0, 423, bx + 100, 383, bx + 117, 390, 0, 465]);
    line(c, "#413d53", 7, [bx, 403, bx, 478]);
    line(c, "#413d53", 6, [bx + 70, 390, bx + 70, 444]);
    if (ui) {
      for (const [x, y, dx, dy] of [
        [35, 34, 1, 1],
        [865, 34, -1, 1],
        [35, 475, 1, -1],
        [865, 475, -1, -1],
      ])
        line(c, "#fff0d7", 2, [x + dx * 30, y, x, y, x, y + dy * 20]);
      box(c, "#3b394cbf", 49, 42, 211, 31, 4);
      label(
        c,
        "PIER " +
          (position >= 0 ? "+" : "") +
          position +
          " m   " +
          clock(minute) +
          "   " +
          lens +
          "mm",
        60,
        58,
        { mono: true, color: "#fff1dd", size: 12 },
      );
      line(c, "#fff7e2bc", 1, [ax - 5, ay, ax + 5, ay]);
      line(c, "#fff7e2bc", 1, [ax, ay - 5, ax, ay + 5]);
    }
  }
  function stats() {
    e.stats({
      Assignment: which + 1 + " / 3",
      Lens: lens + " mm",
      Shots: shots,
    });
  }
  function setup() {
    const m = assignment();
    stats();
    e.actions([
      {
        label: "Pier position",
        range: true,
        min: -48,
        max: 48,
        value: position,
        change: (v) => {
          position = v;
          stats();
        },
      },
      {
        label: "Solar time",
        range: true,
        min: 990,
        max: 1140,
        value: minute,
        change: (v) => {
          minute = v;
          stats();
        },
      },
      {
        label: "Lens " + lens + " mm",
        run() {
          lens = lens === 35 ? 50 : lens === 50 ? 70 : 35;
          setup();
        },
      },
      { label: "Take photograph", run: shoot },
    ]);
    e.note(
      "Assignment " +
        (which + 1) +
        ": center the sun on the marked arch, then photograph it at " +
        m.lens +
        " mm.",
    );
  }
  function shoot() {
    shots++;
    stats();
    const p = projection(),
      d = Math.hypot(p.sx - p.ax, p.sy - p.ay) / p.scale;
    if (d > 21 || lens !== assignment().lens) {
      e.note(
        d > 21
          ? "The sun is " +
              (p.sx < p.ax ? "left" : "right") +
              " of the arch center and " +
              (p.sy < p.ay ? "above" : "below") +
              " it. Shift the pier position or time."
          : "The sun is aligned. Change to the requested " +
              assignment().lens +
              " mm lens.",
      );
      e.tone(210, 0.08);
      return;
    }
    const thumb = document.createElement("canvas");
    thumb.width = 270;
    thumb.height = 153;
    const c = thumb.getContext("2d");
    c.scale(0.3, 0.3);
    scene(c, false);
    const im = new Image();
    im.alt = "Completed waterfront photograph " + (which + 1);
    im.src = thumb.toDataURL("image/webp", 0.82);
    document.querySelector("#extra").append(im);
    e.tone(720, 0.06);
    if (which === 2) {
      e.finish(
        "Contact sheet complete",
        "Three waterfront photographs in " + shots + " exposures.",
        Math.max(80, 1500 - 40 * (shots - 3)),
      );
      return;
    }
    which++;
    position = 0;
    minute = 1030;
    lens = 35;
    setup();
  }
  setup();
  return {
    draw: scene,
    key(k, on, repeat) {
      if (on && !repeat && k === "Space") shoot();
    },
  };
}
