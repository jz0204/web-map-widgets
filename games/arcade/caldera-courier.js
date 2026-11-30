import { surveyHeight, volcanicRelief } from "../geo/volcanic-relief.js";
import { mix, panel } from "../geo/atlas.js";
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

const legs = [
  { name: "The crater mail", stops: [225, 344, 273], wind: 3, reverse: false },
  {
    name: "Trade-wind express",
    stops: [395, 213, 320],
    wind: -6,
    reverse: true,
  },
  { name: "Summit special", stops: [185, 345, 237], wind: 9, reverse: false },
];
const distances = [180, 443, 703],
  runway = 865;
export const ground = surveyHeight;
function sky() {
  return layer((c) => {
    c.fillStyle = grad(c, "#77bac3", "#fce5ae", 245);
    c.fillRect(0, 0, 900, 510);
    const sun = c.createRadialGradient(689, 67, 4, 689, 67, 77);
    sun.addColorStop(0, "#ffdf8c");
    sun.addColorStop(1, "#ffedbd00");
    c.fillStyle = sun;
    c.fillRect(607, 0, 164, 158);
    circle(c, "#fff1bb", 689, 67, 28);
    const rng = rand(359);
    for (let i = 0; i < 23; i++) {
      let x = rng() * 990 - 45,
        y = rng() * 99 + 10,
        w = 12 + rng() * 42;
      c.fillStyle = "#ffefd580";
      c.beginPath();
      c.ellipse(x, y, w, 2 + rng() * 4, 0, 0, Math.PI * 2);
      c.fill();
    }
    poly(
      c,
      "#79abac",
      [
        0, 125, 80, 120, 134, 125, 212, 110, 306, 124, 385, 127, 456, 120, 535,
        128, 634, 117, 710, 123, 798, 111, 830, 102, 854, 111, 900, 114, 900,
        200, 0, 200,
      ],
    );
    c.fillStyle = "#78babb";
    c.fillRect(0, 135, 900, 135);
    for (let i = 0; i < 130; i++) {
      const x = rng() * 900,
        y = 137 + rng() * 38;
      line(c, "#c5dad4", 0.6, [x, y, x + rng() * 11 + 2, y]);
    }
    for (let i = 0; i < 128; i++) {
      const x = rng() * 900,
        y = 156 + 4 * Math.sin(x * 0.014),
        h = 2 + rng() * 7;
      c.fillStyle = i % 3 ? "#879d99" : "#a5aaa0";
      c.fillRect(x, y - h, 2 + rng() * 4, h);
    }
    poly(
      c,
      "#8caa91",
      [
        0, 158, 130, 154, 260, 162, 360, 152, 510, 165, 650, 160, 760, 157, 900,
        147, 900, 510, 0, 510,
      ],
    );
  });
}
function glider(c, x, y, bank, sail) {
  c.save();
  c.translate(x, y);
  c.rotate(bank * 0.27);
  if (sail?.naturalWidth) {
    const w = 165,
      h = (w * sail.naturalHeight) / sail.naturalWidth;
    c.drawImage(sail, -w / 2, -h * 0.66, w, h);
    c.restore();
    return;
  }
  c.fillStyle = "#34474b7d";
  c.beginPath();
  c.ellipse(1, 15, 11, 2.5, 0, 0, Math.PI * 2);
  c.fill();
  line(c, "#334449", 1.6, [-50, -12, -3, 13, 0, -6, 5, 13, 47, -12]);
  poly(
    c,
    "#f3e7bd",
    [-68, -14, -24, -14, 0, -22, 19, -15, 69, -11, 32, -2, 0, -6, -37, -3],
  );
  poly(c, "#e58058", [-68, -14, -25, -14, 0, -22, -40, -6]);
  poly(c, "#db684c", [0, -22, 69, -11, 47, -7, 16, -12]);
  line(c, "#fff1c8", 1.6, [-68, -14, 0, -22, 69, -11]);
  poly(c, "#324952", [-4, -7, 3, -7, 6, 10, 0, 15, -4, 9]);
  circle(c, "#f0af71", 0, -8, 3.5);
  line(c, "#e3cbae", 1.6, [-30, -5, 0, 11, 30, -4]);
  c.restore();
}
export function create(e) {
  let leg = 0,
    x,
    z,
    alt,
    bank,
    vx,
    charge,
    wear,
    delivered = 0,
    attempted = 0,
    points = 0,
    clock = 0,
    grace = 0,
    hud = 0,
    wind = 0,
    stick = null;
  const backdrop = sky(),
    harbour = scenery("auckland-harbour", e.invalidate),
    sail = scenery("courier-glider", e.invalidate);
  const relief = volcanicRelief(scenery("volcanic-trees", e.invalidate));
  function resetLeg() {
    x = 300;
    z = -28;
    alt = ground(x, z, legs[leg].reverse) + 37;
    bank = vx = 0;
    charge = 100;
    wear = 0;
    grace = 2;
    stick = null;
    update();
    e.note(
      "Leg " +
        (leg + 1) +
        " · " +
        legs[leg].name +
        ". Thread the three mail rings above the survey.",
    );
  }
  function update() {
    e.stats({
      Leg: leg + 1 + " / 3",
      Mail: delivered + " / 9",
      Clearance: Math.round(alt - ground(x, z, legs[leg].reverse)) + " m",
      Thermal: Math.round(charge) + "%",
    });
  }
  function step(dt) {
    const def = legs[leg],
      old = z;
    clock += dt;
    grace = Math.max(0, grace - dt);
    wind = def.wind * Math.sin(z * 0.009 + 0.5);
    const steer =
      (e.held.has("ArrowRight") || e.held.has("KeyD") ? 1 : 0) -
      (e.held.has("ArrowLeft") || e.held.has("KeyA") ? 1 : 0);
    const desired = stick === null ? steer : clamp((stick - 450) / 150, -1, 1);
    const lifting =
      (e.held.has("ArrowUp") || e.held.has("Space") || e.held.has("KeyW")) &&
      charge > 1;
    charge = clamp(charge + dt * (lifting ? -16 : 6), 0, 100);
    bank = mix(bank, desired, Math.min(1, dt * 5));
    vx = mix(vx, bank * 55 + wind, Math.min(1, dt * 3));
    x = clamp(x + vx * dt, 15, 585);
    z += dt * (38 + leg * 3 - (lifting ? 4 : 0));
    const floor = ground(x, z, def.reverse),
      trim = ground(x, z + 28, def.reverse) + 32;
    alt += dt * (clamp((trim - alt) * 0.78, -15, 13) + (lifting ? 20 : 0));
    if (alt - floor < 6) {
      alt = floor + 6;
      if (grace === 0) {
        wear++;
        grace = 4;
        e.note("A wingtip brushed the ridge. Use lift as the ground rises.");
      }
    }
    for (let i = 0; i < 3; i++)
      if (old < distances[i] && z >= distances[i]) {
        const gx = def.stops[i],
          gh = ground(gx, distances[i], def.reverse) + 35;
        attempted++;
        if (Math.abs(x - gx) < 43 && Math.abs(alt - gh) < 27) {
          delivered++;
          points += 240 + Math.round(70 - Math.min(70, Math.abs(x - gx)));
          e.tone(678 + i * 75, 0.16);
          e.note("Mail received at station " + (i + 1) + ".");
        } else {
          e.tone(150, 0.1);
          e.note("Ring missed. The next station is still open.");
        }
      }
    if (wear >= 3) {
      e.finish(
        "Return to the hangar",
        "The glider delivered " +
          delivered +
          " of " +
          attempted +
          " attempted packets.",
        points,
      );
      return;
    }
    if (z >= runway) {
      if (leg === 2) {
        update();
        e.finish(
          "Auckland mail circuit complete",
          delivered + " of nine packets delivered over Maungawhau.",
          points,
        );
        return;
      }
      leg++;
      resetLeg();
      e.tone(830, 0.22);
      return;
    }
    if ((hud -= dt) <= 0) {
      hud = 0.22;
      update();
    }
  }
  function draw(c) {
    c.drawImage(backdrop, 0, 0);
    const def = legs[leg],
      camX = x - bank * 12,
      camZ = z - 87,
      camH = alt + 27;
    const focal = 455;
    if (harbour.complete && harbour.naturalWidth)
      c.drawImage(harbour, 0, -6, 900, 255);
    relief.paint(c, camX, camH, camZ, def.reverse);
    const projected = (x, h, z) => relief.project(x, h, z, camX, camH, camZ);
    for (let i = 2; i >= 0; i--) {
      const gz = distances[i];
      if (gz < z - 5) continue;
      const gx = def.stops[i],
        base = ground(gx, gz, def.reverse),
        gh = base + 35;
      const [px, py] = projected(gx, gh, gz),
        bottom = projected(gx, base, gz),
        d = gz - camZ,
        rr = (32 * focal) / d;
      if (!relief.visibleAt(px, py - rr * 0.7, d)) continue;
      line(c, "#813e347a", clamp(500 / d, 1, 4), [
        px,
        py + rr * 0.75,
        bottom[0],
        bottom[1],
      ]);
      c.save();
      c.translate(px, py);
      c.scale(1, 0.76);
      ring(c, "#653f3680", 1, 1, rr, Math.max(2, rr * 0.13));
      ring(c, "#f6ca7b", 0, 0, rr, Math.max(1.5, rr * 0.11));
      c.strokeStyle = "#e7704f";
      c.lineWidth = Math.max(1.5, rr * 0.11);
      c.setLineDash([rr * 0.38, rr * 0.4]);
      c.beginPath();
      c.arc(0, 0, rr, 0, Math.PI * 2);
      c.stroke();
      c.restore();
      if (d < 360)
        label(c, String(i + 1), px, py - rr * 0.76 - 8, {
          align: "center",
          size: 11,
          color: "#343e3c",
        });
    }
    const p = projected(x, alt, z),
      sh = projected(x, ground(x, z, def.reverse) + 0.5, z);
    c.fillStyle = "#203f3a4d";
    c.beginPath();
    c.ellipse(sh[0], sh[1], 24, 3, bank * 0.12, 0, Math.PI * 2);
    c.fill();
    glider(c, p[0], p[1], bank, sail);
    panel(
      c,
      "Maungawhau · Auckland",
      legs[leg].name.toUpperCase() + "    /    LEG " + (leg + 1),
      "#f9c676",
      18,
      16,
      263,
    );
    box(c, "#163635dd", 709, 16, 174, 51, 7);
    label(c, "FLIGHT LINE", 723, 31, { size: 10, color: "#bad5bd" });
    line(c, "#a6bd9b", 2, [725, 49, 865, 49]);
    distances.forEach((v) =>
      circle(c, "#ffba73", 725 + (v / runway) * 140, 49, 3),
    );
    circle(c, "#fff5ce", 725 + clamp(z / runway, 0, 1) * 140, 49, 4);
    box(c, "#15392fbf", 18, 459, 210, 31, 5);
    label(
      c,
      "Crosswind  " +
        (wind >= 0 ? "→ " : "← ") +
        Math.abs(wind).toFixed(1) +
        " m/s",
      31,
      475,
      { size: 12, color: "#f9edcd" },
    );
  }
  resetLeg();
  e.actions([
    { label: "← Bank", hold: "ArrowLeft" },
    { label: "Thermal lift", hold: "ArrowUp" },
    { label: "Bank →", hold: "ArrowRight" },
  ]);
  return {
    draw,
    step,
    pointer(t, px) {
      if (t === "down" || (t === "move" && stick !== null)) stick = px;
      if (t === "up" || t === "cancel") stick = null;
    },
    pause() {
      stick = null;
    },
  };
}
