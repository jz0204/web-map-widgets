import storms from "../geo/data/storms.js";
import land from "../geo/data/atlantic.js";
import { cross, glow, kmBetween, mix, panel, path } from "../geo/atlas.js";
import {
  box,
  circle,
  clamp,
  grad,
  label,
  layer,
  line,
  rand,
  ring,
} from "../draw.js";

const field = { x: 18, y: 16, w: 625, h: 478 };
const ports = [
  ["Miami", -80.19, 25.76],
  ["Nassau", -77.34, 25.05],
  ["Havana", -82.37, 23.13],
  ["New Orleans", -90.07, 29.95],
  ["New York", -74.0, 40.71],
  ["San Juan", -66.1, 18.47],
  ["Kingston", -76.79, 18.02],
  ["Bridgetown", -59.61, 13.1],
  ["Santo Domingo", -69.93, 18.48],
  ["Bermuda", -64.78, 32.29],
  ["St. John’s", -61.85, 17.12],
];
const starts = [
  [4, 13, 20],
  [5, 15, 30],
  [6, 19, 35],
];
export function verificationIndex(obs, start) {
  return obs.findIndex((v, i) => i > start && v[0] === obs[start][0] + 24);
}
const date = (hours) =>
  new Date(hours * 3600000).toISOString().slice(5, 16).replace("T", " ") + "Z";
function vortex() {
  const n = 220,
    el = document.createElement("canvas");
  el.width = el.height = n;
  const c = el.getContext("2d"),
    r = rand(592);
  // Build a stationary cloud plate once. Outer rainbands shear around the compact eyewall.
  for (let i = 0; i < 5200; i++) {
    const radius = Math.sqrt(r()) * 102,
      az = r() * Math.PI * 2,
      t = radius / 102;
    const phi = az - t * 5.4 + 0.14 * Math.sin(az * 3 + t * 8);
    const band =
      0.55 * Math.cos(3 * phi) +
      0.31 * Math.cos(5 * phi + 0.8) +
      0.14 * Math.cos(8 * phi + 1.4);
    const wall = Math.exp(-((radius - 12) ** 2) / 82),
      core = Math.max(0, 1 - t * 1.8);
    const density =
      Math.max(0, (band + 0.38) * 0.65) * (1 - t * 0.78) +
      wall * 0.78 +
      core * 0.34;
    if (radius < 4.6 || r() > density) continue;
    const x = n / 2 + Math.cos(az) * radius,
      y = n / 2 + Math.sin(az) * radius * 0.85;
    const shade = r(),
      rgb =
        shade < 0.24
          ? "135,155,183"
          : shade < 0.68
            ? "217,216,226"
            : "245,228,211";
    glow(c, x, y, 1.5 + (1 - t) * 3.2 + r() * 4.1, rgb, 0.2 + density * 0.32);
  }
  ring(c, "#f4e2c4b9", 110, 110, 4.4, 1.5);
  circle(c, "#132c4a", 110, 110, 2.3);
  return el;
}
export function create(e) {
  let basin = 0,
    round = 0,
    score = 0,
    base,
    end,
    view,
    back,
    aim,
    phase,
    elapsed,
    error,
    results = [],
    progress = 0;
  const cloud = vortex();
  function projection() {
    const obs = storms[basin].obs,
      cur = obs[base],
      previous = obs[Math.max(0, base - 3)],
      verify = obs[end];
    const center = [
      cur[1] + (cur[1] - previous[1]) * 0.55,
      cur[2] + (cur[2] - previous[2]) * 0.55,
    ];
    const cos = Math.cos((center[1] * Math.PI) / 180);
    const scale = Math.min(
      31,
      field.w / (Math.max(14, Math.abs(verify[1] - center[0]) * 2 + 4) * cos),
      field.h / Math.max(11, Math.abs(verify[2] - center[1]) * 2 + 3),
    );
    return {
      xy: ([x, y]) => [
        field.x + field.w / 2 + (x - center[0]) * cos * scale,
        field.y + field.h / 2 - (y - center[1]) * scale,
      ],
      geo: (x, y) => [
        center[0] + (x - field.x - field.w / 2) / (cos * scale),
        center[1] - (y - field.y - field.h / 2) / scale,
      ],
    };
  }
  function chart() {
    return layer((c) => {
      c.fillStyle = grad(c, "#152a42", "#142f40");
      c.fillRect(0, 0, 900, 510);
      c.save();
      c.beginPath();
      c.rect(field.x, field.y, field.w, field.h);
      c.clip();
      c.fillStyle = grad(c, "#1c4560", "#2a5167");
      c.fillRect(field.x, field.y, field.w, field.h);
      c.lineJoin = "round";
      for (const r of land) {
        const pts = [];
        for (let i = 0; i < r.length; i += 2)
          pts.push(view.xy([r[i], r[i + 1]]));
        path(c, pts);
        c.fillStyle = "#627e7f";
        c.fill();
        c.strokeStyle = "#a7b9a6";
        c.lineWidth = 1.1;
        c.stroke();
      }
      for (let lon = -105; lon <= -35; lon += 2) {
        const [x] = view.xy([lon, 0]);
        if (x < field.x || x > field.x + field.w) continue;
        line(c, "#d2dedb24", 0.75, [x, 16, x, 494]);
        label(c, Math.abs(lon) + "°W", x + 3, 482, {
          size: 9,
          color: "#d5e6dc",
        });
      }
      for (let lat = 6; lat < 57; lat += 2) {
        const [, y] = view.xy([0, lat]);
        if (y < 16 || y > 494) continue;
        line(c, "#d2dedb24", 0.75, [18, y, 643, y]);
        label(c, lat + "°N", 25, y - 6, { size: 9, color: "#c1d7d8" });
      }
      for (const [name, lon, lat] of ports) {
        const [x, y] = view.xy([lon, lat]);
        if (x < 30 || x > 600 || y < 44 || y > 465) continue;
        circle(c, "#e7dab9", x, y, 2);
        label(c, name, x + 5, y - 6, { size: 10, color: "#faf0d4" });
      }
      c.restore();
      c.strokeStyle = "#80a2a8";
      c.lineWidth = 1;
      c.strokeRect(field.x + 0.5, field.y + 0.5, field.w - 1, field.h - 1);
      label(c, "EYEWALL", 666, 45, { size: 25, bold: 850, color: "#fae7d3" });
      label(c, "ATLANTIC STORM ARCHIVE", 667, 69, {
        size: 10,
        color: "#a9c5c8",
      });
    });
  }
  function update() {
    const storm = storms[basin];
    e.stats({
      Archive: storm.name + " " + storm.year,
      Advisory: round + 1 + " / 3",
      Score: score,
      Error: error == null ? "—" : Math.round(error) + " km",
    });
    const list = [
      {
        label:
          phase === "await"
            ? "Issue 24 h forecast"
            : phase === "replay"
              ? "Verifying…"
              : round === 2
                ? "File mission report"
                : "Next advisory",
        disabled: phase === "replay",
        run: phase === "await" ? commit : next,
      },
    ];
    storms.forEach((s, i) =>
      list.push({
        label: s.name + " " + s.year,
        selected: i === basin,
        run: () => {
          basin = i;
          round = score = 0;
          results = [];
          begin();
        },
      }),
    );
    e.actions(list);
  }
  function begin() {
    base = starts[basin][round];
    const obs = storms[basin].obs;
    end = verificationIndex(obs, base);
    view = projection();
    back = chart();
    const o = obs[base],
      p = obs[base - 2];
    const predicted = view.xy([
      o[1] + (o[1] - p[1]) * 1.3,
      o[2] + (o[2] - p[2]) * 1.3,
    ]);
    aim = view.geo(clamp(predicted[0], 30, 631), clamp(predicted[1], 29, 480));
    phase = "await";
    elapsed = progress = 0;
    error = null;
    e.note(
      "Set the coral crosshair where you expect the eye in 24 hours. The gold track shows earlier observations.",
    );
    update();
    e.invalidate();
  }
  function commit() {
    if (phase !== "await") return;
    phase = "replay";
    elapsed = progress = 0;
    e.tone(420, 0.12);
    e.note("Verifying against the next 24 hours in the historical archive…");
    update();
    e.invalidate();
  }
  function next() {
    if (phase !== "result") return;
    if (round === 2) {
      const mean = results.reduce((a, b) => a + b, 0) / results.length;
      e.finish(
        "Forecast desk closed",
        "Three advisories filed for " +
          storms[basin].name +
          ". Mean position error " +
          Math.round(mean) +
          " km.",
        score,
      );
    } else {
      round++;
      begin();
    }
  }
  function step(dt) {
    if (phase !== "replay") return;
    elapsed += dt;
    progress = Math.min(1, elapsed / 2.7);
    if (progress === 1) {
      const final = storms[basin].obs[end];
      error = kmBetween(aim, final.slice(1, 3));
      results.push(error);
      const points = Math.round(550 * Math.exp(-error / 260));
      score += points;
      phase = "result";
      update();
      e.tone(640, 0.17);
      e.note(
        "Verified eye position · " +
          Math.round(error) +
          " km from your forecast. " +
          points +
          " points.",
      );
    }
  }
  function draw(c) {
    c.drawImage(back, 0, 0);
    const storm = storms[basin],
      obs = storm.obs,
      idx = base + progress * (end - base),
      i = Math.floor(idx),
      a = obs[i],
      b = obs[Math.min(i + 1, end)],
      f = idx - i;
    const center = view.xy([mix(a[1], b[1], f), mix(a[2], b[2], f)]);
    c.save();
    c.beginPath();
    c.rect(field.x, field.y, field.w, field.h);
    c.clip();
    const tail = obs
      .slice(Math.max(base - 8, 0), i + 1)
      .map((v) => view.xy(v.slice(1, 3)));
    tail.push(center);
    const sz = 126 + mix(a[3], b[3], f) * 0.9;
    c.save();
    c.translate(...center);
    c.rotate(-0.4 - progress * 0.9);
    c.drawImage(cloud, -sz / 2, -sz / 2, sz, sz);
    c.restore();
    path(c, tail, false);
    c.strokeStyle = "#fbd89c";
    c.lineWidth = 2.4;
    c.stroke();
    for (const t of tail.slice(0, -1)) circle(c, "#ffe8b6", ...t, 2.4);
    circle(c, "#ffdfa1", ...center, 3.8);
    ring(c, "#ffe6a6", ...center, 7, 1.1);
    const target = view.xy(aim);
    if (phase === "result") {
      c.save();
      c.setLineDash([5, 4]);
      line(c, "#ffbcab", 1.6, [...center, ...target]);
      c.restore();
    }
    cross(c, ...target, "#ffad93", 15);
    ring(c, "#ffb89b", ...target, 6, 1.4);
    c.restore();
    panel(
      c,
      storm.name + " · " + storm.year,
      (phase === "result" ? "VERIFIED  " : "ADVISORY  ") + date(a[0]),
      "#fbb598",
      29,
      27,
      210,
    );
    const rows = [
      ["OBSERVED WIND", a[3] + " kt"],
      ["CENTRAL PRESSURE", a[4] ? a[4] + " hPa" : "Unavailable"],
      [
        phase === "result" ? "POSITION ERROR" : "FORECAST HORIZON",
        phase === "result" ? Math.round(error) + " km" : "+24 hours",
      ],
    ];
    rows.forEach(([heading, value], j) => {
      const y = 121 + j * 78;
      label(c, heading, 667, y, { size: 10, color: "#a1bfc7" });
      label(c, value, 666, y + 23, { size: 23, bold: 750, color: "#f3e6cf" });
      line(c, "#48616e", 1, [667, y + 45, 866, y + 45]);
    });
    label(c, "ADVISORY " + (round + 1) + " OF 3", 667, 371, {
      size: 11,
      color: "#b5ced0",
    });
    line(c, "#54737e", 2, [671, 396, 850, 396]);
    for (let j = 0; j < 3; j++)
      circle(c, j <= round ? "#efac91" : "#607b86", 671 + j * 89.5, 396, 4);
    label(c, "●   Observed eye", 667, 441, { size: 12, color: "#f5d69e" });
    label(c, "+   Your forecast", 667, 466, { size: 12, color: "#ffb7a1" });
  }
  begin();
  return {
    draw,
    step,
    animating: () => phase === "replay",
    pointer(t, x, y) {
      if (
        t === "down" &&
        phase === "await" &&
        x >= 18 &&
        x <= 643 &&
        y >= 16 &&
        y <= 494
      ) {
        aim = view.geo(x, y);
        e.tone(350, 0.05);
      }
    },
    key(k, down, repeat) {
      if (!down) return;
      if (k === "Enter" || k === "Space") {
        if (!repeat) (phase === "await" ? commit : next)();
        return;
      }
      if (phase !== "await") return;
      const [x, y] = view.xy(aim),
        d = {
          ArrowLeft: [-7, 0],
          ArrowRight: [7, 0],
          ArrowUp: [0, -7],
          ArrowDown: [0, 7],
        }[k];
      if (d) aim = view.geo(clamp(x + d[0], 18, 643), clamp(y + d[1], 16, 494));
    },
  };
}
