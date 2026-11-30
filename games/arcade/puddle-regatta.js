import {
  box,
  circle,
  poly,
  line,
  label,
  grad,
  layer,
  clamp,
  rand,
  scenery,
} from "../draw.js";
// Course coordinates use decimetres, with a cambered bed and a rippling fall line.
const bed = (z) =>
  8 - 0.045 * z + 0.25 * Math.sin(z / 17) + 0.12 * Math.sin(z / 9);
const grade = (z) => (bed(z - 1) - bed(z + 1)) * 0.5;
const length = 480,
  flow = (z) => 0.47 * Math.sin(z * 0.048) + 0.18 * Math.sin(z * 0.095 + 0.7);
const hazards = Array.from({ length: 24 }, (_, i) => ({
  z: 23 + i * 18,
  x: Math.sin(i * 2.35 + 0.53) * 0.75,
  type: i % 3 ? "pencil" : "drain",
}));
function boat(c, x, y, s, blue) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  poly(c, "#154a6890", [-29, 5, 3, 18, 40, 3, 8, 9]);
  poly(
    c,
    blue ? "#5babb4" : "#f4cc92",
    [-36, -4, -13, 12, 4, 16, 37, -6, 9, 2],
  );
  poly(c, blue ? "#9cdddc" : "#fff0c4", [-36, -4, -4, -13, 4, 7]);
  poly(c, blue ? "#70bbc1" : "#e3ac71", [-5, -13, 0, -32, 12, 0, 4, 7]);
  poly(c, blue ? "#cee5d9" : "#fff8d6", [0, -32, 29, -5, 10, 1]);
  poly(c, blue ? "#48919f" : "#db9967", [4, 7, 37, -6, 13, 12, 4, 16]);
  c.restore();
}
export function create(e) {
  let z = 0,
    rival = 0,
    x = 0,
    vx = 0,
    speed = 0,
    collisions = 0,
    cool = 0,
    time = 0,
    touch = null,
    lastHud = -1;
  const rain = scenery("rain", e.invalidate);
  const bg = layer((c) => {
    box(c, grad(c, "#98bcca", "#edc6aa"), 0, 0, 900, 510);
    const rng = rand(92);
    for (let i = 0; i < 22; i++) {
      const bx = i * 46 - 20,
        bh = 35 + rng() * 86,
        by = 145 - bh;
      box(c, ["#647e89", "#667d86", "#8b8a91"][i % 3], bx, by, 44, bh);
      for (let k = 0; k < 6; k++)
        box(
          c,
          k % 3 ? "#d3bb97" : "#fcdd9c",
          bx + 5 + (k % 3) * 13,
          by + 8 + Math.floor(k / 3) * 17,
          7,
          10,
        );
    }
    box(c, "#87b4bd", 0, 140, 900, 370);
  });
  const proj = (d) => 1 / (1 + d / 18),
    sx = (l, d) => 450 + Math.sin((z + d) * 0.035) * 46 + l * 420 * proj(d),
    sy = (d) => 226 + 207 * proj(d);
  function update() {
    e.stats({
      Course: (z / 10).toFixed(1) + " / " + length / 10 + " m",
      Position: z >= rival ? "1st" : "2nd",
      Bumps: collisions,
    });
  }
  e.actions([
    { label: "← Steer", hold: "ArrowLeft" },
    { label: "Steer →", hold: "ArrowRight" },
  ]);
  update();
  e.note("Follow the pale current. Cross the shoelace before the blue boat.");
  return {
    pause() {
      touch = null;
    },
    pointer(t, px) {
      if (t === "down" || (t === "move" && touch !== null))
        touch = clamp((px - 450) / 220, -1, 1);
      if (t === "up" || t === "cancel") touch = null;
    },
    step(dt) {
      time += dt;
      const steer =
        touch ??
        +(e.held.has("ArrowRight") || e.held.has("KeyD")) -
          +(e.held.has("ArrowLeft") || e.held.has("KeyA"));
      const crossfall = x - flow(z);
      let pull = -crossfall * 0.17;
      for (const o of hazards) {
        if (
          o.type === "drain" &&
          o.z > z &&
          o.z - z < 6 &&
          Math.abs(o.x - x) < 0.3
        )
          pull += (o.x - x) * 1.15;
      }
      vx += (steer * 1.2 + pull - vx) * Math.min(1, dt * 6);
      x = clamp(x + vx * dt, -0.95, 0.95);
      const old = z;
      cool = Math.max(0, cool - dt);
      const target =
        (14.4 +
          grade(z) * 34 -
          6 * Math.min(1, Math.abs(x - flow(z))) -
          Math.max(0, Math.abs(x) - 0.76) * 17) *
        (cool ? 0.55 : 1);
      speed += (target - speed) * dt * 3;
      z += speed * dt;
      rival += dt * (11.4 + grade(rival) * 18 + 0.7 * Math.sin(time * 0.7));
      for (const o of hazards)
        if (
          old < o.z &&
          z >= o.z &&
          Math.abs(x - o.x) < (o.type === "pencil" ? 0.19 : 0.14)
        ) {
          speed *= 0.4;
          cool = 1.25;
          collisions++;
          e.tone(140, 0.15, "triangle");
        }
      if (Math.floor(time * 5) !== lastHud) {
        lastHud = Math.floor(time * 5);
        update();
      }
      if (z >= length || rival >= length) {
        const first = z >= rival;
        update();
        e.finish(
          first ? "Regatta champion!" : "The blue boat wins",
          time.toFixed(1) + " s · " + collisions + " bumps",
          Math.max(1, Math.round(z) + (first ? 400 : 0) - 15 * collisions),
        );
      }
    },
    draw(c) {
      c.drawImage(bg, 0, 0);
      if (rain.naturalWidth) c.drawImage(rain, 0, 0, 900, 510);
      else box(c, grad(c, "#a5c4c1", "#327597"), 0, 141, 900, 370);
      for (let i = 27; i >= -1; i--) {
        const d = i * 4 - (z % 4),
          v = d + 4;
        if (d <= -5) continue;
        const a = proj(d),
          y = sy(d),
          y2 = sy(v);
        const lx = sx(-1.05, d),
          rx = sx(1.05, d),
          fl = sx(-1.05, v),
          fr = sx(1.05, v);
        if (!rain.naturalWidth) {
          poly(c, (i + Math.floor(z / 4)) % 2 ? "#9b9b9a" : "#a6a39e", [
            0,
            y,
            lx,
            y,
            fl,
            y2,
            0,
            y2,
          ]);
          poly(c, "#cfb6a0", [rx, y, 900, y, 900, y2, fr, y2]);
          poly(c, "#677f89", [
            lx,
            y,
            lx - 7 * a,
            y - 5 * a,
            fl - 6 * proj(v),
            y2 - 5 * proj(v),
            fl,
            y2,
          ]);
        }
        line(c, "#c9ebe4a8", 1.5, [
          sx(flow(z + d) - 0.11, d),
          y,
          sx(flow(z + v) - 0.11, v),
          y2,
        ]);
        if (i % 3 === 0)
          line(c, "#ffe2a7a8", Math.max(1, 3 * a), [
            sx(0.66, d),
            y,
            sx(0.45, d),
            y + 1.5 * a,
          ]);
      }
      const things = hazards
        .filter((o) => o.z - z > -4 && o.z - z < 125)
        .map((o) => ({ ...o, d: o.z - z }));
      if (rival - z > -4 && rival - z < 125)
        things.push({
          type: "rival",
          d: rival - z,
          x: 0.36 * Math.sin(rival * 0.055 + 1.2),
        });
      things.sort((a, b) => b.d - a.d);
      for (const o of things) {
        const k = proj(o.d),
          ox = sx(o.x, o.d),
          oy = sy(o.d);
        if (o.type === "rival") boat(c, ox, oy, k * 0.9, true);
        else if (o.type === "pencil") {
          line(c, "#bc7946", 7 * k, [
            ox - 34 * k,
            oy + 4 * k,
            ox + 33 * k,
            oy - 4 * k,
          ]);
          line(c, "#f2bd60", 3 * k, [
            ox - 32 * k,
            oy + 2 * k,
            ox + 24 * k,
            oy - 5 * k,
          ]);
        } else {
          c.save();
          c.translate(ox, oy);
          c.scale(1, 0.34);
          circle(c, "#315b67", 0, 0, 24 * k);
          for (let j = -2; j <= 2; j++)
            line(c, "#809aa0", 2 * k, [-13 * k, j * 5 * k, 13 * k, j * 5 * k]);
          c.restore();
        }
      }
      if (length - z < 120) {
        const d = length - z;
        line(c, "#ffe1ae", 4 * proj(d), [sx(-1, d), sy(d), sx(1, d), sy(d)]);
      }
      const px = sx(x, 0);
      line(c, "#d2e5dc", 2, [px - 38, 468, px - 17, 445]);
      line(c, "#c8e2df", 2, [px + 18, 445, px + 43, 471]);
      c.save();
      c.translate(px, sy(0) + Math.sin(time * 4) * 1.5);
      c.rotate(vx * 0.1);
      boat(c, 0, 0, 1.2, false);
      c.restore();
    },
  };
}
