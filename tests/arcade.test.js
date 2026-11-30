import test from "node:test";
import assert from "node:assert/strict";
import { access } from "node:fs/promises";
import { games } from "../games/catalog.js";
import { Mountain, courseCenter, elevation } from "../games/snowline/world.js";
import { tileMesh, TILE } from "../games/snowline/mesh.js";
import { create as pinball } from "../games/arcade/contour-pinball.js";

test("each of the sixteen deep links has artwork and a playable module", async () => {
  assert.equal(games.length, 16);
  assert.equal(new Set(games.map((g) => g.id)).size, 16);
  for (const { id } of games) {
    await access(new URL("../assets/covers/" + id + ".webp", import.meta.url));
    const module = await import(
      "../games/" +
        (id === "snowline" ? "snowline/main" : "arcade/" + id) +
        ".js"
    );
    assert.equal(typeof module.create, "function", id);
  }
});

test("snow terrain rolls, banks and joins continuously at recycled section edges", () => {
  const seed = 41,
    world = new Mountain(seed);
  const grades = [];
  for (let z = 0; z < 360; z += 2) {
    const x = courseCenter(z, seed);
    grades.push((elevation(x, z - 1, seed) - elevation(x, z + 1, seed)) / 2);
  }
  assert.ok(Math.max(...grades) - Math.min(...grades) > 0.35);
  // Extract mesh vertices on each boundary before tree/prop geometry.
  function boundary(id, z) {
    const mesh = tileMesh(id, world, false, true),
      points = new Map();
    for (let i = 0; i < mesh.length; i += 6)
      if (Math.abs(mesh[i + 2] - z) < 1e-5) {
        const x = mesh[i],
          height = mesh[i + 1] + elevation(0, id * TILE, seed);
        if (Math.abs(height - elevation(x, id * TILE + z, seed)) < 1e-4)
          points.set(x, height);
      }
    return points;
  }
  const left = boundary(1, TILE),
    right = boundary(2, 0);
  assert.ok(left.size > 30);
  assert.equal(left.size, right.size);
  for (const [x, y] of left) assert.ok(Math.abs(right.get(x) - y) < 0.0001);
  assert.notEqual(elevation(9, 150, 21), elevation(9, 150, 41));
});

test("the world streams twenty kilometers with bounded obstacles and tracks", () => {
  const w = new Mountain(17);
  let max = 0;
  for (let d = 0; d <= 20000; d += 13) {
    w.distance = d;
    w.fill();
    w.mark(0, d);
    max = Math.max(max, w.objects.length);
    assert.ok(
      w.objects.every(
        (o, i) => o.z >= d - 16 && (!i || o.z >= w.objects[i - 1].z),
      ),
    );
  }
  assert.ok(max < 240);
  assert.equal(w.trailCount, 64);
  assert.equal(w.trailZ.length, 64);
});

test("steering, braking, a gate crossing and a collision change ski state", () => {
  const w = new Mountain(17);
  w.objects = [];
  for (let i = 0; i < 80; i++) w.step(1 / 60, 1, false);
  assert.ok(w.x > 3);
  const fast = w.speed;
  for (let i = 0; i < 40; i++) w.step(1 / 60, 0, true);
  assert.ok(w.speed < fast);
  w.objects = [{ type: "gate", x: w.x, z: w.distance + 0.01, size: 4 }];
  w.step(1 / 60, 0, false);
  assert.equal(w.gates, 1);
  w.objects = [{ type: "rock", x: w.x, z: w.distance + 0.1, size: 2 }];
  w.step(1 / 60, 0, false);
  assert.equal(w.hit, "rock");
  const at = w.distance;
  w.step(1, 1, false);
  assert.equal(w.distance, at);
});

test("pinball retains a missed trail and a placed bumper can solve the table", () => {
  // Only raster painting is stubbed. The actual shipped physics runs every step.
  const noop = () => {};
  const ctx = new Proxy({}, { get: () => noop });
  const before = globalThis.document;
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  try {
    let actions,
      stats,
      win = false;
    const game = pinball({
      stats: (s) => (stats = s),
      actions: (a) => (actions = a),
      finish: () => (win = true),
      note: noop,
      tone: noop,
    });
    const launch = () => {
      actions.find((a) => a.label === "Launch marble").run();
      for (let i = 0; i < 1300 && game.animating(); i++) game.step(1 / 60);
    };
    launch();
    assert.equal(win, false);
    assert.equal(stats.Bells, "1 / 2");
    game.pointer("down", 556, 265);
    launch();
    assert.equal(win, true);
    assert.equal(stats.Bells, "2 / 2");
  } finally {
    if (before === undefined) delete globalThis.document;
    else globalThis.document = before;
  }
});
