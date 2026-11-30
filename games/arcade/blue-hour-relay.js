import stations from "../geo/data/stations.js";
import {
  globeTexture,
  globeView,
  orbitPoint,
  passFor,
  signalLimit,
} from "../geo/globe.js";
import { cross, glow, kmBetween, panel, starField } from "../geo/atlas.js";
import {
  box,
  circle,
  clamp,
  grad,
  label,
  layer,
  line,
  poly,
  ring,
} from "../draw.js";

const manifests = [
  ["Vancouver", "Cape Town", "Tokyo"],
  ["Oslo", "Sydney", "Santiago"],
];
const planes = [38, 61, 82],
  preferred = [
    [61, 38, 82],
    [82, 61, 38],
  ];
function satellite(c, x, y, angle) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  line(c, "#d4b784", 2.2, [-24, 0, 25, 0]);
  for (const a of [-25, 9]) {
    poly(c, "#6095a4", [a, -6, a + 15, -6, a + 15, 6, a, 6]);
    c.strokeStyle = "#bad7ca";
    c.lineWidth = 0.8;
    c.strokeRect(a, -6, 15, 12);
    for (let j = 4; j < 15; j += 4)
      line(c, "#b7c9b2", 0.8, [a + j, -6, a + j, 6]);
    line(c, "#a9cacc", 0.8, [a, 0, a + 15, 0]);
  }
  poly(c, "#f7cb7d", [-6, -8, 4, -8, 8, -3, 7, 6, -5, 7, -8, 2]);
  line(c, "#6b4d40", 1.2, [-6, -5, 2, -4, 4, 5]);
  c.fillStyle = "#f3c5a7";
  c.beginPath();
  c.arc(0, -12, 5, 0, Math.PI);
  c.fill();
  line(c, "#e7cba7", 1, [0, -13, 3, -17]);
  c.restore();
}
export function create(e) {
  let manifest = 0,
    stationIndex = 0,
    planeIndex = 0,
    pass,
    time = 0,
    distance = 0,
    score = 0,
    xy,
    view,
    back,
    track = [],
    feedback = "",
    misses = 0,
    hud = 0;
  function name() {
    return manifests[manifest][stationIndex];
  }
  function fix() {
    xy = orbitPoint(pass, planes[planeIndex], time);
    distance = kmBetween(xy, stations[name()]);
  }
  function world() {
    const [lon, lat] = stations[name()];
    view = globeView(lon - 17, lat - 10);
    const texture = globeTexture(view);
    return layer((c) => {
      c.fillStyle = grad(c, "#101e32", "#202d40");
      c.fillRect(0, 0, 900, 510);
      starField(c, 830, 310);
      glow(c, 347, 265, 232, "59,133,159", 0.55);
      c.drawImage(texture, 149, 67, 396, 396);
      ring(c, "#a3d4d788", 347, 265, 198, 1.3);
      for (const [n, coords] of Object.entries(stations)) {
        const pt = view.project(...coords);
        if (!pt.visible) continue;
        circle(
          c,
          n === name() ? "#ffcc7f" : "#e3b77a",
          pt.x,
          pt.y,
          n === name() ? 3.5 : 1.5,
        );
      }
      box(c, "#102236e8", 645, 28, 234, 451, 10);
      label(c, "PASS CONTROL", 665, 59, {
        size: 23,
        color: "#f5e2c5",
        bold: 800,
      });
      label(c, "LOW EARTH ORBIT", 666, 84, { size: 10, color: "#8dabb7" });
    });
  }
  function update() {
    e.stats({
      Station: name(),
      Relay: stationIndex + 1 + " / 3",
      Plane: planes[planeIndex] + "°",
      Range: Math.round(distance).toLocaleString() + " km",
    });
  }
  function controls() {
    e.actions([
      { label: "Transmit postcard", run: transmit },
      {
        label: "Advance 90 s",
        run: () => {
          time += 90;
          if (time > 610) time = -550;
          fix();
          update();
        },
      },
      ...planes.map((v, i) => ({
        label: v + "° orbit",
        selected: i === planeIndex,
        run: () => {
          planeIndex = i;
          setTrack();
          fix();
          update();
          controls();
        },
      })),
      {
        label: "Switch manifest",
        run: () => {
          manifest = 1 - manifest;
          stationIndex = score = misses = 0;
          begin();
        },
      },
    ]);
  }
  function setTrack() {
    track = [];
    for (let t = -2400; t <= 2350; t += 30) {
      const ll = orbitPoint(pass, planes[planeIndex], t);
      track.push(view.project(...ll));
    }
  }
  function begin() {
    const target = stations[name()];
    pass = passFor(target, preferred[manifest][stationIndex]);
    planeIndex = 0;
    time = -520;
    feedback = "";
    back = world();
    setTrack();
    fix();
    controls();
    update();
    e.invalidate();
    e.note(
      "Find a pass over " +
        name() +
        ". The dashed path shows your selected orbit. Transmit inside the gold station footprint.",
    );
  }
  function transmit() {
    if (distance > signalLimit) {
      misses++;
      feedback = "Below the station horizon";
      e.note(feedback + ". Try another orbital plane or advance time.");
      e.tone(180, 0.1);
      return;
    }
    const award = Math.round(180 + 500 * (1 - distance / signalLimit));
    score += award;
    e.tone(650, 0.16);
    e.tone(910, 0.13, "sine", 0.11);
    if (stationIndex === 2) {
      e.finish(
        "Three postcards from orbit",
        "All ground stations received their postcard. " +
          misses +
          " out-of-range transmission" +
          (misses === 1 ? "" : "s") +
          ".",
        score,
      );
      return;
    }
    const previous = name();
    stationIndex++;
    begin();
    e.note(
      previous +
        " received its postcard for " +
        award +
        " points. Next station · " +
        name() +
        ".",
    );
  }
  function step(dt) {
    time += dt * 34;
    if (time > 610) {
      time = -550;
      feedback = "New pass available";
    }
    fix();
    if ((hud -= dt) <= 0) {
      hud = 0.25;
      update();
    }
  }
  function draw(c) {
    c.drawImage(back, 0, 0);
    c.save();
    c.strokeStyle = "#ffcb86c9";
    c.lineWidth = 1.6;
    c.setLineDash([4, 4]);
    c.beginPath();
    let pen = false;
    for (const p of track) {
      if (!p.visible) {
        pen = false;
        continue;
      }
      if (pen) c.lineTo(p.x, p.y);
      else c.moveTo(p.x, p.y);
      pen = true;
    }
    c.stroke();
    c.restore();
    const station = stations[name()],
      s = view.project(...station);
    const footprint = [];
    const a = signalLimit / 6371,
      lat = (station[1] * Math.PI) / 180,
      lon = (station[0] * Math.PI) / 180;
    for (let j = 0; j <= 56; j++) {
      const az = (j * Math.PI) / 28,
        b = Math.asin(
          Math.sin(lat) * Math.cos(a) +
            Math.cos(lat) * Math.sin(a) * Math.cos(az),
        );
      const l =
        lon +
        Math.atan2(
          Math.sin(az) * Math.sin(a) * Math.cos(lat),
          Math.cos(a) - Math.sin(lat) * Math.sin(b),
        );
      footprint.push(view.project((l * 180) / Math.PI, (b * 180) / Math.PI));
    }
    c.beginPath();
    footprint.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
    c.closePath();
    c.fillStyle = "#ffcf7224";
    c.fill();
    c.lineWidth = 1.3;
    c.strokeStyle = "#f2c477b3";
    c.stroke();
    glow(c, s.x, s.y, 15, "255,188,94", 0.5);
    cross(c, s.x, s.y, "#ffe1a0", 9);
    const tagY = s.y + 17;
    box(c, "#142e39dc", s.x - 48, tagY - 1, 96, 17, 3);
    label(c, name(), s.x, tagY + 8, {
      size: 11,
      align: "center",
      color: "#ffe4ae",
    });
    const p = view.project(...xy, 1 + 540 / 6371),
      g = view.project(...xy);
    if (p.visible) {
      if (distance <= signalLimit) {
        line(c, "#d5eca7bb", 1.3, [s.x, s.y, p.x, p.y]);
        glow(c, p.x, p.y, 20, "223,216,123", 0.3);
      }
      if (g.visible) line(c, "#c5dfd396", 0.9, [g.x, g.y, p.x, p.y]);
      satellite(c, p.x, p.y, -0.33);
    }
    panel(
      c,
      manifest ? "Southern crossings" : "Pacific post",
      "POSTCARD " + (stationIndex + 1) + " OF 3",
      "#f0bb70",
      18,
      16,
      204,
    );
    const data = [
      ["GROUND STATION", name()],
      ["GROUND DISTANCE", Math.round(distance).toLocaleString() + " km"],
      ["INCLINATION", planes[planeIndex] + "°"],
      ["ALTITUDE", "540 km"],
    ];
    data.forEach(([k, v], i) => {
      const y = 120 + i * 61;
      label(c, k, 666, y, { size: 10, color: "#9ebbc4" });
      label(c, v, 666, y + 21, { size: 20, color: "#ebdfc8" });
    });
    label(c, "LINK WINDOW", 666, 370, { size: 10, color: "#a4c4c8" });
    const on = distance <= signalLimit;
    box(c, on ? "#628b75" : "#344a59", 666, 385, 190, 11, 5);
    circle(
      c,
      on ? "#dcf6ae" : "#d1a480",
      672 + clamp(1 - distance / 7000, 0, 1) * 178,
      390,
      3.6,
    );
    label(c, on ? "Signal acquired" : "Outside footprint", 666, 418, {
      size: 15,
      color: on ? "#cef0a9" : "#e1b598",
    });
    label(c, feedback || "34× mission clock", 666, 450, {
      size: 11,
      color: "#9db9c0",
    });
  }
  begin();
  return {
    draw,
    step,
    key(k, down, repeat) {
      if (!down || repeat) return;
      if (k === "Space" || k === "Enter") transmit();
      const d = { ArrowLeft: -1, ArrowRight: 1 }[k];
      if (d) {
        planeIndex = (planeIndex + d + 3) % 3;
        setTrack();
        fix();
        update();
        controls();
      }
    },
  };
}
