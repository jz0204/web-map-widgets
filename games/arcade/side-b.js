import { box, circle, ring, line, label, poly, clamp } from "../draw.js";
// Street lengths determine beat spacing. Signed turns choose the left, straight or right pad.
const routes = [
  [
    [0, 0],
    [0, -2],
    [0, -4],
    [2, -4],
    [4, -4],
    [4, -6],
    [3, -6],
    [3, -8],
    [5, -8],
    [7, -8],
    [7, -10],
  ],
  [
    [0, 0],
    [1, -2],
    [3, -3],
    [3, -5],
    [2, -6],
    [1, -7],
    [1, -9],
    [3, -9],
    [4, -11],
    [3, -12],
    [1, -12],
  ],
];
const branches = [
  [
    [0, 0],
    [0, -2],
    [2, -2],
    [4, -2],
    [4, -4],
    [2, -4],
    [2, -6],
    [3, -6],
    [3, -8],
    [5, -8],
  ],
  [
    [0, 0],
    [-2, -1],
    [-3, -3],
    [-2, -5],
    [0, -5],
    [1, -7],
    [0, -8],
    [-2, -8],
    [-3, -10],
    [-2, -12],
  ],
];
function scoreRoute(points, t) {
  let prior = [0, -1];
  return points.slice(1).map((p, i) => {
    const dx = p[0] - points[i][0],
      dy = p[1] - points[i][1],
      ang = Math.atan2(
        prior[0] * dy - prior[1] * dx,
        prior[0] * dx + prior[1] * dy,
      );
    prior = [dx, dy];
    const lane = ang < -0.32 ? 0 : ang > 0.32 ? 2 : 1;
    const at = t;
    t += Math.max(0.5, Math.round(Math.hypot(dx, dy) * 2) / 2) * 0.34;
    return {
      t: at,
      lane,
      hold: Math.hypot(dx, dy) >= 2 && i % 4 === 2 ? 0.32 : 0,
      hit: false,
      miss: false,
      sounded: false,
    };
  });
}
export function create(e) {
  let route = 0,
    branch = 0,
    notes = [],
    forked = false,
    clock = 0,
    startAt = 0,
    startClock = 0,
    hits = 0,
    combo = 0,
    best = 0,
    feedback = "",
    flash = 0,
    sustains = 0;
  const downNotes = new Map();
  const cols = ["#ed8864", "#b7d9ac", "#eac16c"],
    keys = ["←", "↓", "→"],
    freq = [261.63, 329.63, 392];
  function time() {
    return startClock + (performance.now() - startAt) / 1000;
  }
  function resetNotes() {
    notes = scoreRoute(routes[route], 2);
    forked = false;
  }
  function stats() {
    e.stats({
      Hits: hits + " / " + (forked ? notes.length : 19),
      Combo: combo,
      Route: branch ? "Old quay" : "East grid",
    });
  }
  function pads() {
    e.actions([
      ...keys.map((key, i) => ({
        label: key + " Beat",
        hold: ["ArrowLeft", "ArrowDown", "ArrowRight"][i],
      })),
      {
        label: route ? "Start on grid" : "Start on winding streets",
        run() {
          route = 1 - route;
          hits = combo = best = sustains = 0;
          downNotes.clear();
          clock = startClock = 0;
          startAt = performance.now();
          resetNotes();
          pads();
          stats();
          e.note("New pressing. Hold long notes for a sustain bonus.");
        },
      },
      {
        label: "East grid",
        selected: branch === 0,
        disabled: forked,
        run() {
          branch = 0;
          pads();
          stats();
        },
      },
      {
        label: "Old quay",
        selected: branch === 1,
        disabled: forked,
        run() {
          branch = 1;
          pads();
          stats();
        },
      },
    ]);
  }
  function hit(lane) {
    const now = time();
    let n = null;
    for (const v of notes) {
      if (
        !v.hit &&
        !v.miss &&
        v.lane === lane &&
        Math.abs(v.t - now) < 0.22 &&
        (!n || Math.abs(v.t - now) < Math.abs(n.t - now))
      )
        n = v;
    }
    if (n) {
      n.hit = true;
      if (n.hold) downNotes.set(lane, n);
      hits++;
      combo++;
      best = Math.max(best, combo);
      feedback = Math.abs(n.t - now) < 0.09 ? "Perfect" : "On beat";
      e.tone(freq[lane] * 2, 0.13, "triangle");
    } else {
      combo = 0;
      feedback = "Off beat";
    }
    flash = 0.32;
    stats();
  }
  function release(lane) {
    const n = downNotes.get(lane);
    if (n && time() >= n.t + n.hold - 0.07) {
      sustains++;
      feedback = "Sustain";
      flash = 0.32;
      e.tone(freq[lane] * 1.5, 0.11);
    }
    downNotes.delete(lane);
  }
  resetNotes();
  pads();
  stats();
  e.note(
    "Play each note at the white line. Choose East grid or Old quay before the record reaches the junction.",
  );
  return {
    start() {
      resetNotes();
      startAt = performance.now();
      startClock = 0;
    },
    pause() {
      startClock = clock;
      downNotes.clear();
    },
    resume() {
      startAt = performance.now();
    },
    key(k, on, r) {
      if (r) return;
      const lane = {
        ArrowLeft: 0,
        KeyA: 0,
        ArrowDown: 1,
        KeyS: 1,
        ArrowRight: 2,
        KeyD: 2,
      }[k];
      if (lane !== undefined) {
        if (on) hit(lane);
        else release(lane);
      }
    },
    step(dt) {
      clock = time();
      flash = Math.max(0, flash - dt);
      if (!forked && clock > notes.at(-1).t - 1.7) {
        notes.push(...scoreRoute(branches[branch], notes.at(-1).t + 0.85));
        forked = true;
        pads();
        stats();
      }
      for (const n of notes) {
        if (!n.sounded && n.t - clock < 0.11) {
          n.sounded = true;
          e.tone(freq[n.lane], 0.075, "sine", Math.max(0, n.t - clock));
        }
        if (!n.hit && !n.miss && clock > n.t + 0.22) {
          n.miss = true;
          combo = 0;
          stats();
        }
      }
      if (forked && clock > notes.at(-1).t + 0.65)
        e.finish(
          hits >= 12 ? "Encore!" : "Side complete",
          hits +
            " of " +
            notes.length +
            " notes · best combo " +
            best +
            " · " +
            sustains +
            " sustains",
          hits * 50 + best * 12 + sustains * 30,
        );
    },
    pointer(t, x, y) {
      if (t === "down" && x >= 462 && x < 860 && y > 315)
        hit(clamp(Math.floor((x - 462) / 132), 0, 2));
      if (t === "up" || t === "cancel")
        for (const lane of downNotes.keys()) release(lane);
    },
    draw(c) {
      box(c, "#e8a784", 0, 0, 900, 510);
      box(c, "#bc6a58", 20, 27, 409, 457, 17);
      box(c, "#edbd8d", 28, 19, 402, 455, 16);
      box(c, "#c28067", 43, 38, 369, 365, 13);
      circle(c, "#324247", 222, 217, 164);
      for (let r = 60; r < 162; r += 5)
        ring(c, r % 2 ? "#526169" : "#273c40", 222, 217, r, 1);
      c.save();
      c.translate(222, 217);
      c.rotate(clock * 0.46);
      for (let i = 0; i < 3; i++) {
        c.rotate(2.09);
        poly(c, "#c8a68b32", [0, 0, 150, -31, 156, -9]);
      }
      circle(c, "#e5b976", 0, 0, 49);
      circle(c, "#335457", 0, 0, 5);
      c.restore();
      for (const [x, y] of [
        [38, 31],
        [419, 31],
        [38, 462],
        [419, 462],
      ]) {
        circle(c, "#916d60", x, y, 3.5);
        line(c, "#e9ce9a", 1, [x - 1.7, y + 0.8, x + 1.7, y - 0.8]);
      }
      for (let i = 0; i < 24; i++) {
        const h = 4 + Math.abs(Math.sin(i * 2.3 + clock * 5)) * 13;
        box(c, i < 18 ? "#728d77" : "#be7655", 232 + i * 6, 454 - h, 4, h, 1);
      }
      const p = forked ? branches[branch] : routes[route];
      line(
        c,
        "#f4bc6f",
        2,
        p.flatMap(([x, y]) => [137 + x * 11, 263 + y * 10]),
      );
      circle(c, "#714e47", 379, 66, 18);
      line(c, "#ebe1bf", 6, [379, 65, 361, 204, 324, 245]);
      box(c, "#354849", 310, 239, 22, 13, 3);
      label(c, "SIDE B", 49, 433, { size: 30, bold: 850, color: "#3e4d48" });
      label(
        c,
        forked ? (branch ? "OLD QUAY" : "EAST GRID") : "CITY PRESSING",
        395,
        434,
        { mono: true, size: 12, align: "right" },
      );
      box(c, "#273638", 453, 19, 425, 455, 15);
      for (let i = 0; i < 3; i++) {
        const x = 475 + i * 131;
        box(c, i % 2 ? "#364446" : "#303e40", x, 40, 119, 398, 7);
        label(c, keys[i], x + 60, 425, {
          size: 27,
          align: "center",
          color: cols[i],
        });
      }
      line(c, "#fbf0d5", 3, [469, 385, 861, 385]);
      for (const n of notes) {
        const y = 385 - (n.t - clock) * 133;
        if (y < 43 || y > 402 + n.hold * 133 || n.miss) continue;
        const x = 488 + n.lane * 131;
        if (n.hold) {
          const tail = y - n.hold * 133;
          box(c, cols[n.lane] + "99", x + 32, tail, 28, n.hold * 133, 4);
        }
        if (n.hit || y > 402) continue;
        box(c, cols[n.lane], x, y - 8, 92, 17, 7);
        line(c, "#ffffff87", 2, [x + 10, y - 4, x + 77, y - 4]);
      }
      if (flash > 0)
        label(c, feedback, 663, 68, {
          color: "#fff3ca",
          size: 20,
          align: "center",
        });
    },
  };
}
