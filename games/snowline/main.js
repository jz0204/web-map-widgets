import { Mountain, courseCenter, elevation, clamp } from "./world.js";
import { MountainView } from "./three.js";
import { box, line, poly, circle, label } from "../draw.js";
export function create(e) {
  const world = new Mountain(17 + Math.floor(Math.random() * 5000)),
    view = new MountainView(e.stage, world, e.invalidate);
  let drag = null,
    steer = 0,
    lastHud = -1,
    oldGates = 0,
    mapDist = -100;
  const map = document.createElement("canvas");
  map.width = 162;
  map.height = 116;
  function mini() {
    const c = map.getContext("2d"),
      d = world.distance,
      center = courseCenter(d + 35, world.seed),
      mx = (x) => 81 + (x - center) * 1.83,
      my = (z) => 94 - (z - d) * 0.79;
    box(c, "#e8ecda", 0, 0, 162, 116);
    c.strokeStyle = "#bbcab2";
    c.lineWidth = 0.8;
    c.beginPath();
    const heights = (x, y) =>
      elevation(center + (x - 81) / 1.83, d + (94 - y) / 0.79, world.seed);
    for (let y = 0; y < 116; y += 9)
      for (let x = 0; x < 162; x += 9) {
        const p = [
            [x, y],
            [x + 9, y],
            [x + 9, y + 9],
            [x, y + 9],
          ],
          v = p.map(([a, b]) => heights(a, b));
        for (
          let k = Math.ceil(Math.min(...v) / 4);
          k <= Math.floor(Math.max(...v) / 4);
          k++
        ) {
          const pts = [];
          for (let i = 0; i < 4; i++) {
            const j = (i + 1) % 4;
            if (v[i] < 4 * k === v[j] < 4 * k) continue;
            const t = (4 * k - v[i]) / (v[j] - v[i]);
            pts.push([
              p[i][0] + (p[j][0] - p[i][0]) * t,
              p[i][1] + (p[j][1] - p[i][1]) * t,
            ]);
          }
          if (pts.length >= 2) {
            c.moveTo(...pts[0]);
            c.lineTo(...pts[1]);
          }
        }
      }
    c.stroke();
    const path = [];
    for (let z = d - 30; z < d + 125; z += 4)
      path.push(mx(courseCenter(z, world.seed)), my(z));
    line(c, "#fffae7", 12, path);
    c.setLineDash([3, 4]);
    line(c, "#7d9b8d", 1, path);
    c.setLineDash([]);
    for (const o of world.objects) {
      if (o.z < d - 22 || o.z > d + 120) continue;
      const x = mx(o.x),
        y = my(o.z);
      if (o.type === "gate") {
        for (const k of [-1, 1])
          box(c, "#ca5d35", mx(o.x + k * o.size), y, 2, 4);
      } else if (o.type === "pine")
        poly(c, "#7c9c89", [x - 1.5, y + 1, x, y - 2, x + 1.5, y + 1]);
      else circle(c, "#8c9da0", x, y, 1.5);
    }
    const x = mx(world.x);
    circle(c, "white", x, 94, 6);
    poly(c, "#d05231", [x, 87, x + 4, 98, x, 96, x - 4, 98]);
  }
  function hud() {
    e.stats({
      Distance: Math.floor(world.distance) + " m",
      Speed: Math.round(world.speed * 3.6) + " km/h",
      Grade: Math.round(world.grade * 100) + "%",
      Gates: world.gates,
    });
  }
  hud();
  e.note(
    "Orange gates earn 50 bonus points. Distance adds one point per meter.",
  );
  e.actions([
    { label: "← Carve", hold: "ArrowLeft" },
    { label: "Brake", hold: "ArrowDown" },
    { label: "Carve →", hold: "ArrowRight" },
  ]);
  return {
    resize() {
      view.resize();
    },
    dispose() {
      view.dispose();
    },
    pause() {
      drag = null;
      steer = 0;
    },
    pointer(t, x) {
      if (t === "down") {
        drag = x;
        steer = 0;
      }
      if (t === "move" && drag !== null) steer = clamp((x - drag) / 85, -1, 1);
      if (t === "up" || t === "cancel") {
        drag = null;
        steer = 0;
      }
    },
    step(dt) {
      const right = e.held.has("ArrowRight") || e.held.has("KeyD"),
        left = e.held.has("ArrowLeft") || e.held.has("KeyA");
      world.step(
        dt,
        clamp(steer + Number(right) - Number(left), -1, 1),
        e.held.has("ArrowDown") || e.held.has("KeyS"),
      );
      if (oldGates !== world.gates) {
        oldGates = world.gates;
        e.tone(690, 0.09);
      }
      if (Math.floor(world.time * 6) !== lastHud) {
        lastHud = Math.floor(world.time * 6);
        hud();
      }
      if (world.hit) {
        hud();
        e.finish(
          "End of the run",
          Math.floor(world.distance) +
            " m · " +
            world.gates +
            " gates · caught a " +
            world.hit,
          world.distance + world.gates * 50,
        );
      }
    },
    draw(c) {
      view.draw(c);
      if (world.distance - mapDist > 0.9 || world.time === 0) {
        mini();
        mapDist = world.distance;
      }
      box(c, "#fbfbeced", 748, 382, 137, 113, 6);
      label(c, "TRAIL MAP", 760, 395, { mono: true, size: 10 });
      c.drawImage(map, 753, 405, 127, 85);
    },
  };
}
