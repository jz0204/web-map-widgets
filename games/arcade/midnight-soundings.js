import hawaii from "../geo/data/hawaii.js";
import aleutians from "../geo/data/aleutians.js";
import {
  color,
  glow,
  mix,
  panel,
  path,
  sample,
  starField,
} from "../geo/atlas.js";
import {
  box,
  circle,
  clamp,
  grad,
  label,
  layer,
  line,
  poly,
  rand,
  ring,
  scenery,
} from "../draw.js";

const sites = [
  {
    name: "Hawaiian Ridge",
    grid: hawaii,
    start: [0.105, 0.48],
    spots: [
      [0.14, 0.7],
      [0.42, 0.63],
      [0.35, 0.91],
    ],
    codes: ["Manta", "Glass sponge", "Blue lantern"],
  },
  {
    name: "Aleutian Trench",
    grid: aleutians,
    start: [0.1, 0.79],
    spots: [
      [0.2, 0.84],
      [0.49, 0.84],
      [0.82, 0.78],
    ],
    codes: ["Cold seep", "Midnight fan", "Trench choir"],
  },
];
const mapBox = { x: 715, y: 82, w: 144, h: 100 };
export function floorDepth(grid, u, v) {
  return -sample(grid, u * (grid.cols - 1), v * (grid.rows - 1));
}
function project(u, v, d) {
  return [
    369 + 522 * (u - 0.5) - 190 * (v - 0.5),
    139 + 58 * (u - 0.5) + 132 * (v - 0.5) + d * 0.0318,
  ];
}
function floorColor(depth, shade) {
  if (depth < 0)
    return color([87, 137, 123], [205, 212, 154], 0.29 + -depth / 5200 + shade);
  return color([75, 179, 168], [32, 59, 112], depth / 7700 - shade);
}
function landscape(site, scene) {
  return layer((c) => {
    const { grid } = site;
    c.fillStyle = grad(c, "#0c4759", "#091d3b");
    c.fillRect(0, 0, 900, 510);
    if (scene?.naturalWidth) {
      c.globalAlpha = 0.56;
      c.drawImage(scene, 0, 0, 900, 510);
      c.globalAlpha = 1;
    }
    const r = rand(81);
    for (let i = 0; i < 11; i++) {
      const x = r() * 540 - 30;
      poly(c, "#9adbd30a", [
        x,
        0,
        x + 15 + r() * 49,
        0,
        x - 60 - r() * 90,
        425,
        x - 172,
        430,
      ]);
    }
    starField(c, 70, 240);
    glow(c, 320, 38, 295, "98,203,194", 0.18);
    const mesh = Array.from({ length: grid.rows }, (_, j) =>
      Array.from({ length: grid.cols }, (_, i) => {
        const d = -grid.values[j * grid.cols + i];
        return { d, p: project(i / (grid.cols - 1), j / (grid.rows - 1), d) };
      }),
    );
    for (const edge of [mesh.map((row) => row.at(-1)), mesh.at(-1)]) {
      for (let i = 1; i < edge.length; i++) {
        const a = edge[i - 1],
          b = edge[i],
          bottom = 17 + Math.max(a.p[1], b.p[1], 370);
        path(c, [a.p, b.p, [b.p[0], bottom], [a.p[0], bottom]]);
        c.fillStyle = i % 2 ? "#273859" : "#293b5c";
        c.fill();
      }
    }
    for (let j = 0; j < grid.rows - 1; j++)
      for (let i = 0; i < grid.cols - 1; i++) {
        const a = mesh[j][i],
          b = mesh[j][i + 1],
          u = mesh[j + 1][i],
          v = mesh[j + 1][i + 1];
        for (const tri of [
          [a, b, u],
          [b, v, u],
        ]) {
          const depth = (tri[0].d + tri[1].d + tri[2].d) / 3;
          const shade = clamp(
            (a.d - b.d) * 0.00011 + (a.d - u.d) * 0.00013,
            -0.29,
            0.29,
          );
          path(
            c,
            tri.map((n) => n.p),
          );
          c.fillStyle = c.strokeStyle = floorColor(depth, shade);
          c.lineWidth = 0.65;
          c.fill();
          c.stroke();
        }
        // Trace measured isobaths through each cell.
        const level = Math.ceil(Math.min(a.d, b.d, u.d, v.d) / 850) * 850;
        if (level >= 0) {
          const crosses = [];
          for (const [v1, v2] of [
            [a, b],
            [b, v],
            [v, u],
            [u, a],
          ])
            if (v1.d < level !== v2.d < level) {
              const t = (level - v1.d) / (v2.d - v1.d);
              crosses.push([
                mix(v1.p[0], v2.p[0], t),
                mix(v1.p[1], v2.p[1], t),
              ]);
            }
          if (crosses.length >= 2)
            line(c, "#a4e2d54d", 0.8, [...crosses[0], ...crosses[1]]);
        }
      }
    for (const v of [0, 1]) {
      const a = project(0, v, 0),
        b = project(1, v, 0);
      line(c, "#8edbc24d", 1, [...a, ...b]);
    }
    for (const u of [0, 1]) {
      const a = project(u, 0, 0),
        b = project(u, 1, 0);
      line(c, "#8edbc24d", 1, [...a, ...b]);
    }
    box(c, "#0a2339eb", 697, 37, 183, 389, 9);
    label(c, "DIVE CHART", 714, 58, { size: 17, color: "#c5e5d8" });
    for (let j = 0; j < grid.rows; j++)
      for (let i = 0; i < grid.cols; i++) {
        c.fillStyle = floorColor(-grid.values[j * grid.cols + i], 0);
        c.fillRect(
          mapBox.x + (i * mapBox.w) / grid.cols,
          mapBox.y + (j * mapBox.h) / grid.rows,
          mapBox.w / grid.cols + 1,
          mapBox.h / grid.rows + 1,
        );
      }
    c.strokeStyle = "#9ac8be";
    c.strokeRect(mapBox.x, mapBox.y, mapBox.w, mapBox.h);
    label(c, "NOAA bathymetry · depth in metres", 18, 488, {
      size: 11,
      color: "#a3ceca",
    });
  });
}
function sub(c, x, y, dir, clock) {
  c.save();
  c.translate(x, y);
  c.scale(dir, 1);
  const beam = c.createLinearGradient(8, 0, 62, 5);
  beam.addColorStop(0, "#e2f0a351");
  beam.addColorStop(1, "#d4ecc400");
  poly(c, beam, [9, -2, 71, -13, 71, 24, 9, 4]);
  line(c, "#8bbbc0", 1.8, [-16, 1, -22, 1]);
  line(c, "#a0c5bf", 1.7, [
    -21,
    -5 * Math.cos(clock * 15),
    -21,
    5 * Math.cos(clock * 15),
  ]);
  box(c, "#be8a4f", -14, -6, 28, 14, 6);
  box(c, "#eecc6d", -12, -7, 25, 11, 5);
  box(c, "#f6d681", -5, -11, 11, 5, 2);
  line(c, "#d7debf", 1, [-2, -10, -2, -16, 2, -16]);
  circle(c, "#1e455b", 8, -1, 4.8);
  circle(c, "#8ddcdb", 8, -1, 3);
  line(c, "#6a828a", 1.8, [-12, 10, 13, 10]);
  c.restore();
}
export function create(e) {
  let basin = 0,
    site,
    back,
    u,
    v,
    target,
    depth,
    setting,
    active,
    complete,
    charge,
    clock,
    ping,
    pausedMove,
    facing,
    hud = 0,
    points,
    markers;
  let disposed = false;
  const deep = scenery("pacific-deep", () => {
    if (!disposed && site) {
      back = landscape(site, deep);
      e.invalidate();
    }
  });
  function report() {
    const g = site.grid,
      lon = g.lon[Math.round(u * (g.cols - 1))],
      lat = g.lat[Math.round(v * (g.rows - 1))];
    e.stats({
      Dive: site.name,
      Recordings: complete + " / 3",
      Depth: Math.round(depth) + " m",
      Target: markers[active].depth + " m",
      Position:
        Math.abs(lat).toFixed(1) +
        "°N " +
        Math.abs(lon > 180 ? lon - 360 : lon).toFixed(1) +
        (lon < 0 || lon > 180 ? "°W" : "°E"),
    });
  }
  function controls() {
    e.actions([
      {
        label: "Ballast (m)",
        range: true,
        min: 0,
        max: 7400,
        step: 50,
        value: setting,
        change: (n) => {
          setting = n;
        },
      },
      {
        label: "Set course to signal",
        run: () => setCourse(markers[active].xy),
      },
      { label: "Record sonar", run: record },
      {
        label: "Change dive site",
        run: () => {
          basin = 1 - basin;
          reset();
        },
      },
    ]);
  }
  function reset() {
    site = sites[basin];
    back = landscape(site, deep);
    [u, v] = site.start;
    target = null;
    depth = setting = 250;
    active = complete = points = clock = ping = 0;
    facing = 1;
    charge = 100;
    pausedMove = false;
    markers = site.spots.map((xy, i) => ({
      xy,
      depth:
        Math.round((floorDepth(site.grid, ...xy) - [420, 830, 610][i]) / 50) *
        50,
    }));
    report();
    controls();
    e.note(
      "Follow the amber hydrophone. Match its listening depth within 300 m and record its call.",
    );
    e.invalidate();
  }
  function setCourse(xy) {
    target = xy;
    pausedMove = false;
    e.note("Course plotted. Ballast controls depth while the sub travels.");
  }
  function record() {
    ping = 2;
    const m = markers[active],
      d = Math.hypot(u - m.xy[0], v - m.xy[1]),
      error = Math.abs(depth - m.depth);
    if (d > 0.075) {
      e.note(
        "The call is distant. Bring the sub inside the amber signal ring.",
      );
      e.tone(260, 0.12);
      return;
    }
    if (error > 300) {
      e.note(
        "Signal above or below. Set ballast near " +
          m.depth.toLocaleString() +
          " m.",
      );
      e.tone(310, 0.12);
      return;
    }
    points += Math.round(350 + 180 * (1 - error / 300));
    const song = [
      [370, 554, 740],
      [261, 392, 523, 659],
      [440, 330, 550, 880],
    ][active];
    song.forEach((hz, i) =>
      e.tone(hz * (basin ? 0.8 : 1), 0.22, "sine", i * 0.12),
    );
    complete++;
    if (complete === 3) {
      report();
      e.finish(
        "The ocean has a voice",
        "Three hydrophones recorded at " +
          site.name +
          ". Recovered with " +
          Math.round(charge) +
          "% battery.",
        points + Math.round(charge) * 3,
      );
      return;
    }
    active++;
    target = null;
    report();
    e.note("Recording saved. Next signal · " + site.codes[active] + ".");
  }
  function move(dt) {
    clock += dt;
    ping = Math.max(0, ping - dt);
    const dx =
        (e.held.has("ArrowRight") ? 1 : 0) - (e.held.has("ArrowLeft") ? 1 : 0),
      dy = (e.held.has("ArrowDown") ? 1 : 0) - (e.held.has("ArrowUp") ? 1 : 0);
    if (dx || dy)
      target = [
        clamp(u + dx * 0.07, 0.01, 0.99),
        clamp(v + dy * 0.07, 0.01, 0.99),
      ];
    if (target) {
      const x = target[0] - u,
        y = target[1] - v,
        d = Math.hypot(x, y);
      if (d < 0.002) target = null;
      else {
        const t = Math.min(1, (dt * 0.087) / d),
          nu = u + x * t,
          nv = v + y * t,
          bottom = floorDepth(site.grid, nu, nv);
        if (bottom > depth + 35) {
          facing = x < -0.001 ? -1 : x > 0.001 ? 1 : facing;
          u = nu;
          v = nv;
          pausedMove = false;
        } else if (!pausedMove) {
          pausedMove = true;
          e.note(
            "Shallow ridge ahead. Reduce ballast or steer around the shoal.",
          );
        }
      }
    }
    const max = Math.max(0, floorDepth(site.grid, u, v) - 70);
    depth += clamp(Math.min(max, setting) - depth, -dt * 730, dt * 580);
    charge = clamp(charge + dt * (depth < 150 ? 3 : -0.36), 0, 100);
    if (!charge) {
      e.finish(
        "Battery reserve reached",
        "The sub surfaced with " + complete + " recordings.",
        points,
      );
      return;
    }
    if ((hud -= dt) <= 0) {
      hud = 0.27;
      report();
    }
  }
  function draw(c) {
    c.drawImage(back, 0, 0);
    for (let i = 0; i < markers.length; i++) {
      const m = markers[i],
        p = project(...m.xy, m.depth),
        f = project(...m.xy, floorDepth(site.grid, ...m.xy)),
        ink = i === active ? "#ffce79" : i < active ? "#96e1b5" : "#a0c5c6";
      line(c, "#c7dcd080", 1, [...p, ...f]);
      circle(c, ink, ...p, 3);
      if (i === active) {
        glow(c, ...p, 15, "230,206,116", 0.36);
        ring(c, ink, ...p, 7 + Math.sin(clock * 2) * 1.3, 1);
      }
      const [a, b] = m.xy;
      circle(
        c,
        ink,
        mapBox.x + a * mapBox.w,
        mapBox.y + b * mapBox.h,
        i === active ? 4 : 2.6,
      );
    }
    const [x, y] = project(u, v, depth),
      floor = project(u, v, floorDepth(site.grid, u, v));
    line(c, "#c9e3c562", 1, [x, y + 10, ...floor]);
    if (target) {
      const t = project(...target, depth);
      c.save();
      c.setLineDash([3, 5]);
      line(c, "#c1e2c396", 1, [x, y, ...t]);
      c.restore();
    }
    if (ping > 0) {
      c.save();
      c.translate(x, y);
      c.scale(1, 0.48);
      ring(c, "#d6f6c6bb", 0, 0, 6 + (2 - ping) * 50, 1.6);
      c.restore();
    }
    sub(c, x, y + Math.sin(clock * 1.8) * 1.2, facing, clock);
    const bx = mapBox.x + u * mapBox.w,
      by = mapBox.y + v * mapBox.h;
    ring(c, "#fff5be", bx, by, 4.5, 1.25);
    panel(
      c,
      site.name,
      "HYDROPHONE EXPEDITION    /    " + complete + " OF 3",
      "#7ee2ce",
      18,
      15,
      255,
    );
    const m = markers[active],
      info = [
        ["NEXT SIGNAL", site.codes[active]],
        ["LISTENING DEPTH", m.depth.toLocaleString() + " m"],
        ["SUB DEPTH", Math.round(depth).toLocaleString() + " m"],
      ];
    info.forEach(([a, b], i) => {
      const y = 208 + i * 52;
      label(c, a, 714, y, { size: 9, color: "#9bc0c8" });
      label(c, b, 713, y + 18, { size: 17, color: "#efe6cc" });
    });
    label(c, "BATTERY", 714, 373, { size: 10, color: "#a4c6c8" });
    box(c, "#355769", 714, 387, 144, 8, 3);
    box(c, "#abdab3", 714, 387, Math.max(1, charge * 1.44), 8, 3);
  }
  function pick(x, y) {
    if (
      x >= mapBox.x &&
      x <= mapBox.x + mapBox.w &&
      y >= mapBox.y &&
      y <= mapBox.y + mapBox.h
    ) {
      setCourse([(x - mapBox.x) / mapBox.w, (y - mapBox.y) / mapBox.h]);
      return;
    }
    const m = markers[active],
      p = project(...m.xy, m.depth);
    if (Math.hypot(x - p[0], y - p[1]) < 22) {
      setCourse(m.xy);
      return;
    }
    let best = Infinity,
      xy = null;
    for (let j = 0; j < site.grid.rows; j++)
      for (let i = 0; i < site.grid.cols; i++) {
        const a = i / (site.grid.cols - 1),
          b = j / (site.grid.rows - 1),
          d = -site.grid.values[j * site.grid.cols + i];
        if (d < 100) continue;
        const pt = project(a, b, d),
          s = (pt[0] - x) ** 2 + (pt[1] - y) ** 2;
        if (s < best) {
          best = s;
          xy = [a, b];
        }
      }
    if (best < 35 ** 2) setCourse(xy);
  }
  reset();
  return {
    draw,
    step: move,
    dispose() {
      disposed = true;
    },
    pointer(t, x, y) {
      if (t === "down") pick(x, y);
    },
    key(k, d, r) {
      if (d && !r && (k === "Space" || k === "Enter")) record();
    },
  };
}
