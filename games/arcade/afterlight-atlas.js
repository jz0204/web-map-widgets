import presets from "../geo/data/districts.js";
import {
  streetGraph,
  projectStreet as project,
  districtFromFeatures,
  fromOverpass,
} from "../geo/district.js";
import { paintDistrict, figure } from "../geo/city-scene.js";
import { glow, panel } from "../geo/atlas.js";
import { box, circle, label, line, ring, scenery } from "../draw.js";

let chosen = presets[0];
const nights = ["First light", "The long watch", "Last lantern"];
function traveller(graph, id) {
  const { x, y } = graph.nodes[id];
  return { id, x, y, trail: [] };
}
function travel(w, graph, dt, speed) {
  let distance = dt * speed;
  while (distance > 0 && w.trail.length) {
    const n = graph.nodes[w.trail[0]],
      dx = n.x - w.x,
      dy = n.y - w.y,
      d = Math.hypot(dx, dy);
    if (d > distance) {
      w.x += (dx * distance) / d;
      w.y += (dy * distance) / d;
      return;
    }
    distance -= d;
    w.id = w.trail.shift();
    w.x = n.x;
    w.y = n.y;
  }
}
function routeTo(w, graph, to) {
  const first = w.trail[0] ?? w.id;
  w.trail = [...(first === w.id ? [] : [first]), ...graph.route(first, to)];
}
export function create(e) {
  let map,
    graph,
    back,
    player,
    home,
    beacons,
    shades,
    night,
    carried,
    health,
    pulse,
    cooldown,
    clock,
    ai,
    zoom,
    cam,
    points,
    tally;
  let request,
    version = 0,
    dead = false,
    custom = presets.includes(chosen) ? null : chosen;
  const evening = scenery("baltic-evening", () => {
    if (!dead && map) {
      back = paintDistrict(map, evening);
      e.invalidate();
    }
  });
  const extras = document.querySelector("#extra");
  const settings = document.createElement("details");
  settings.className = "district-settings";
  settings.innerHTML =
    '<summary>Choose a district or play your neighborhood</summary><div class="district-inputs"><label>District <select aria-label="District"></select></label><form><label>Latitude, longitude <input aria-label="Neighborhood coordinates" placeholder="60.168, 24.943" required></label><button>Load streets</button></form><label class="file-label">Import local GeoJSON <input type="file" accept=".geojson,.json,application/geo+json,application/json"></label></div><small>Load streets requests a 570 m neighborhood from OpenStreetMap via Overpass. Local imports stay in your browser. Include street lines and building polygons.</small><p role="status" class="district-status"></p>';
  extras.append(settings);
  const select = settings.querySelector("select"),
    status = settings.querySelector(".district-status");
  function options() {
    select.replaceChildren();
    for (const d of [...presets, ...(custom ? [custom] : [])]) {
      const o = document.createElement("option");
      o.textContent = d.name;
      o.selected = d === chosen;
      select.append(o);
    }
  }
  function report() {
    e.stats({
      District: map.name,
      Night: night + 1 + " / 3",
      Rescues: tally + " / 6",
      Stamina: Math.ceil(health) + "%",
    });
  }
  function applyDistrict(d) {
    const candidate = streetGraph(d);
    const image = paintDistrict(d, evening);
    map = d;
    chosen = d;
    graph = candidate;
    back = image;
    night = 0;
    points = tally = 0;
    zoom = false;
    resetNight();
    options();
    e.invalidate();
  }
  function resetNight() {
    home = graph.nearest(0, 0);
    player = traveller(graph, home);
    health = 100;
    carried = 0;
    const targets = [
      [-142, -90],
      [158, 83],
      [-122, 120],
      [133, -125],
      [-159, -9],
      [25, 164],
    ];
    const used = new Set([home]);
    beacons = targets.slice(night * 2, night * 2 + 2).map(([x, y]) => {
      let id = graph.nearest(x, y);
      if (used.has(id))
        id = graph.main.reduce(
          (best, i) =>
            !used.has(i) &&
            Math.hypot(graph.nodes[i].x - x, graph.nodes[i].y - y) < best.d
              ? {
                  id: i,
                  d: Math.hypot(graph.nodes[i].x - x, graph.nodes[i].y - y),
                }
              : best,
          { id: home, d: Infinity },
        ).id;
      used.add(id);
      return { id, taken: false };
    });
    const origins = [
      [-184, 169],
      [185, -159],
      [178, 155],
      [-188, -166],
      [14, -183],
    ];
    shades = origins
      .slice(0, 3 + night)
      .map(([x, y], i) => ({
        ...traveller(graph, graph.nearest(x, y)),
        seed: i,
      }));
    pulse = cooldown = clock = ai = 0;
    cam = project(player.x, player.y);
    e.note(
      "Night " +
        (night + 1) +
        " · Reach both amber lanterns and bring their keepers back to the mint shelter.",
    );
    report();
  }
  function move(to) {
    routeTo(player, graph, to);
    e.invalidate();
  }
  function flash() {
    if (cooldown > 0) {
      e.note("Lantern recharging · " + Math.ceil(cooldown) + " seconds.");
      return;
    }
    pulse = 3;
    cooldown = 10;
    health = Math.min(100, health + 5);
    e.tone(560, 0.22);
    e.note("The lantern holds nearby shades still for three seconds.");
  }
  function nearestGoal() {
    const pool = beacons.filter((b) => !b.taken);
    return pool.length
      ? pool.sort((a, b) => distanceTo(a.id) - distanceTo(b.id))[0].id
      : home;
  }
  function distanceTo(id) {
    const n = graph.nodes[id];
    return Math.hypot(n.x - player.x, n.y - player.y);
  }
  function screen(p) {
    return zoom
      ? [450 + (p[0] - cam[0]) * 1.85, 266 + (p[1] - cam[1]) * 1.85]
      : p;
  }
  function streetAt(x, y) {
    if (zoom) {
      x = (x - 450) / 1.85 + cam[0];
      y = (y - 266) / 1.85 + cam[1];
    }
    const a = x - 450,
      b = y - 265;
    return graph.nearest(
      (0.6 * a + 0.47 * b) / 0.6669,
      (-0.27 * a + 0.9 * b) / 0.6669,
    );
  }
  function advance(dt) {
    clock += dt;
    cooldown = Math.max(0, cooldown - dt);
    pulse = Math.max(0, pulse - dt);
    travel(player, graph, dt, 48);
    const center = project(player.x, player.y);
    cam = cam.map((v, i) => v + (center[i] - v) * Math.min(1, dt * 7));
    ai -= dt;
    if (ai <= 0) {
      ai = 2.5;
      for (const s of shades) {
        const dist = Math.hypot(s.x - player.x, s.y - player.y);
        if (dist < 94 + night * 10)
          routeTo(s, graph, player.trail[0] ?? player.id);
        else if (!s.trail.length)
          routeTo(
            s,
            graph,
            graph.main[
              (s.seed * 127 + Math.floor(clock / 3) * 43) % graph.main.length
            ],
          );
      }
    }
    for (const s of shades) {
      const d = Math.hypot(s.x - player.x, s.y - player.y);
      if (pulse > 0 && d < 116) continue;
      travel(s, graph, dt, 12 + night * 2.5);
      if (d < 10) health -= dt * 15;
    }
    for (const b of beacons)
      if (!b.taken && distanceTo(b.id) < 9) {
        b.taken = true;
        carried++;
        e.tone(730, 0.19);
        e.note(
          carried === 2
            ? "Both keepers are with you. Return to the mint shelter."
            : "One keeper found. The second lantern is still on the map.",
        );
      }
    if (carried === 2 && distanceTo(home) < 9) {
      points += Math.round(400 + health * 4 + Math.max(0, 130 - clock));
      tally += 2;
      if (night === 2) {
        report();
        e.finish(
          "The district is awake",
          "Six neighbors made it home across three nights in " + map.name + ".",
          points,
        );
        return;
      }
      night++;
      resetNight();
      e.tone(900, 0.3);
      return;
    }
    if (health <= 0) {
      health = 0;
      report();
      e.finish(
        "The lights went out",
        "Your crew sheltered " +
          tally +
          " neighbors. Try a different street or use a lantern pulse.",
        points + carried * 90,
      );
      return;
    }
    if (Math.floor(clock * 4) !== Math.floor((clock - dt) * 4)) report();
  }
  function marker(c, id, ink, symbol) {
    const n = graph.nodes[id],
      [x, y] = project(n.x, n.y);
    glow(
      c,
      x,
      y - 10,
      18,
      ink === "#ffbd6b" ? "255,176,81" : "117,250,194",
      0.46,
    );
    c.save();
    c.strokeStyle = ink;
    c.lineWidth = 1.6;
    c.beginPath();
    c.ellipse(x, y, 9, 4, 0, 0, Math.PI * 2);
    c.stroke();
    c.restore();
    line(c, ink, 1.4, [x, y - 2, x, y - 19]);
    circle(c, "#112b36", x, y - 23, 8);
    ring(c, ink, x, y - 23, 8, 1.6);
    label(c, symbol, x, y - 23, { align: "center", size: 11, color: ink });
  }
  function draw(c) {
    c.save();
    if (zoom) {
      c.translate(450, 266);
      c.scale(1.85, 1.85);
      c.translate(-cam[0], -cam[1]);
    }
    c.drawImage(back, 0, 0, 900, 510);
    if (player.trail.length) {
      c.save();
      c.setLineDash([4, 4]);
      const pts = [...project(player.x, player.y)];
      for (const id of player.trail) {
        const n = graph.nodes[id];
        pts.push(...project(n.x, n.y));
      }
      line(c, "#fbde92", 2.1, pts);
      c.restore();
    }
    marker(c, home, "#85f7c2", "⌂");
    beacons.forEach((b, i) => {
      if (!b.taken) marker(c, b.id, "#ffbd6b", String(i + 1));
    });
    for (const s of shades) {
      const [x, y] = project(s.x, s.y);
      figure(c, x, y, clock * 4 + s.seed, true);
    }
    const [px, py] = project(player.x, player.y);
    ring(c, "#f8d37b", px, py, 7, 1.5);
    if (pulse > 0) ring(c, "#ffe3a292", px, py, 8 + (3 - pulse) * 23, 1.8);
    figure(c, px, py, player.trail.length ? clock * 12 : 0);
    for (let i = 0; i < carried; i++) {
      circle(c, "#ffa558", px - 8 - i * 4, py + 2, 1.8);
    }
    c.restore();
    panel(
      c,
      map.name + " · " + nights[night],
      "NIGHT " + (night + 1) + "    /    " + carried + " OF 2 KEEPERS",
      "#ffbf69",
      18,
      16,
      248,
    );
    box(c, "#0b2131df", 18, 458, 246, 33, 5);
    label(
      c,
      cooldown > 0
        ? "Lantern ready in " + Math.ceil(cooldown) + " s"
        : "Lantern ready",
      30,
      475,
      { size: 12, color: "#f5d899" },
    );
    label(c, "© OpenStreetMap contributors", 882, 486, {
      size: 10,
      color: "#e0e9de",
      align: "right",
    });
  }
  function cancelRequest() {
    version++;
    request?.abort();
    request = null;
  }
  function accept(d) {
    applyDistrict(d);
    if (!presets.includes(d)) custom = d;
    options();
    status.textContent = d.name + " is ready.";
  }
  select.onchange = () => {
    cancelRequest();
    accept([...presets, ...(custom ? [custom] : [])][select.selectedIndex]);
  };
  settings.querySelector("form").onsubmit = async (event) => {
    event.preventDefault();
    const parts = settings
      .querySelector("input:not([type=file])")
      .value.trim()
      .split(/[,\s]+/)
      .map(Number);
    if (
      parts.length !== 2 ||
      !parts.every(Number.isFinite) ||
      Math.abs(parts[0]) > 82 ||
      Math.abs(parts[1]) > 180
    ) {
      status.textContent =
        "Enter latitude and longitude, for example 60.168, 24.943.";
      return;
    }
    cancelRequest();
    const current = version,
      controller = (request = new AbortController()),
      [lat, lon] = parts;
    const dx = 285 / (111320 * Math.cos((lat * Math.PI) / 180)),
      dy = 285 / 111320;
    const west = lon - dx,
      east = lon + dx;
    const ranges =
      west < -180
        ? [
            [west + 360, 180],
            [-180, east],
          ]
        : east > 180
          ? [
              [west, 180],
              [-180, east - 360],
            ]
          : [[west, east]];
    const ways = ranges
      .map(([w, east]) => {
        const bbox = [lat - dy, w, lat + dy, east]
          .map((v) => v.toFixed(6))
          .join(",");
        return 'way["building"](' + bbox + ');way["highway"](' + bbox + ");";
      })
      .join("");
    const query = "[out:json][timeout:18];(" + ways + ");out geom;";
    const timeout = setTimeout(() => controller.abort(), 23000);
    status.textContent = "Loading neighborhood streets…";
    try {
      const res = await fetch(
        "https://overpass-api.de/api/interpreter?" +
          new URLSearchParams({ data: query }),
        {
          signal: controller.signal,
          credentials: "omit",
          referrerPolicy: "no-referrer",
        },
      );
      if (!res.ok)
        throw Error(
          "Street service unavailable. Try a bundled city or import GeoJSON.",
        );
      const data = await res.json();
      if (!dead && current === version) accept(fromOverpass(data, [lon, lat]));
    } catch (err) {
      if (!dead && current === version)
        status.textContent =
          err.message === "Failed to fetch" || controller.signal.aborted
            ? "Street service unavailable. Try a bundled city or import GeoJSON."
            : err.message;
    } finally {
      clearTimeout(timeout);
    }
  };
  settings.querySelector("input[type=file]").onchange = async (ev) => {
    const file = ev.target.files[0];
    if (!file) return;
    cancelRequest();
    const current = version;
    try {
      if (file.size > 8e6)
        throw Error("Choose a local GeoJSON smaller than 8 MB.");
      const doc = JSON.parse(await file.text());
      if (dead || current !== version) return;
      accept(
        districtFromFeatures(
          doc.features,
          null,
          file.name.replace(/\.(geo)?json$/i, "").slice(0, 35) ||
            "Imported district",
        ),
      );
    } catch (err) {
      if (!dead && current === version) status.textContent = err.message;
    }
  };
  applyDistrict(chosen);
  e.actions([
    { label: "Route to lantern", run: () => move(nearestGoal()) },
    { label: "Return to shelter", run: () => move(home) },
    { label: "Lantern pulse", run: flash },
    {
      label: "Change zoom",
      run: () => {
        zoom = !zoom;
      },
    },
  ]);
  return {
    draw,
    step: advance,
    pointer(t, x, y) {
      if (t !== "down") return;
      for (const obj of [...beacons.filter((b) => !b.taken), { id: home }]) {
        const n = graph.nodes[obj.id],
          [px, py] = screen(project(n.x, n.y));
        if (Math.hypot(x - px, y - py + (zoom ? 31 : 15)) < (zoom ? 28 : 18)) {
          move(obj.id);
          return;
        }
      }
      move(streetAt(x, y));
    },
    key(k, down, repeat) {
      if (!down || repeat) return;
      if (k === "Space") flash();
      if (k === "KeyZ") zoom = !zoom;
      if (k === "KeyE") move(nearestGoal());
      const dir = {
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
      }[k];
      if (dir) {
        const n = graph.nodes[player.trail[0] ?? player.id],
          [px, py] = project(n.x, n.y);
        const options = n.links
          .map((id) => {
            const v = graph.nodes[id],
              [x, y] = project(v.x, v.y);
            return {
              id,
              alignment:
                ((x - px) * dir[0] + (y - py) * dir[1]) /
                (Math.hypot(x - px, y - py) || 1),
            };
          })
          .sort((a, b) => b.alignment - a.alignment);
        if (options[0]) move(options[0].id);
      }
    },
    dispose() {
      dead = true;
      cancelRequest();
      settings.remove();
    },
  };
}
