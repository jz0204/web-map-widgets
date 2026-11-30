import test from "node:test";
import assert from "node:assert/strict";
import districts from "../games/geo/data/districts.js";
import storms from "../games/geo/data/storms.js";
import hawaii from "../games/geo/data/hawaii.js";
import {
  districtFromFeatures,
  fromOverpass,
  streetGraph,
} from "../games/geo/district.js";
import { kmBetween } from "../games/geo/atlas.js";
import { orbitPoint, passFor, signalLimit } from "../games/geo/globe.js";
import { verificationIndex } from "../games/arcade/eyewall-dispatch.js";
import { ground } from "../games/arcade/caldera-courier.js";
import { floorDepth } from "../games/arcade/midnight-soundings.js";

test("both bundled street networks connect the shelter to every mission beacon", () => {
  for (const district of districts) {
    const g = streetGraph(district),
      home = g.nearest(0, 0);
    assert.ok(district.buildings.length > 100);
    assert.ok(g.main.length > 500);
    for (const [x, y] of [
      [-142, -90],
      [158, 83],
      [-122, 120],
      [133, -125],
      [-159, -9],
      [25, 164],
    ]) {
      const to = g.nearest(x, y),
        route = g.route(home, to);
      assert.equal(route.at(-1), to);
      let previous = home;
      for (const id of route) {
        assert.ok(g.nodes[previous].links.includes(id));
        previous = id;
      }
    }
  }
});

test("GeoJSON and Overpass use the same local projection, clipping and connected graph", () => {
  const road = [
      [-0.01, 0],
      [0, 0],
      [0.01, 0],
    ],
    ring = [
      [0.0003, 0.0003],
      [0.0005, 0.0003],
      [0.0005, 0.0005],
      [0.0003, 0.0003],
    ];
  const features = [
    {
      properties: { highway: "residential" },
      geometry: { type: "LineString", coordinates: road },
    },
    {
      properties: { building: "yes", height: "12 m" },
      geometry: { type: "Polygon", coordinates: [ring] },
    },
  ];
  const ways = features.map((f) => ({
    type: "way",
    tags: f.properties,
    geometry: (f.geometry.type === "Polygon"
      ? f.geometry.coordinates[0]
      : f.geometry.coordinates
    ).map(([lon, lat]) => ({ lon, lat })),
  }));
  const a = districtFromFeatures(features, [0, 0]),
    b = fromOverpass({ elements: ways }, [0, 0]);
  assert.deepEqual(a.roads, b.roads);
  assert.deepEqual(a.buildings, b.buildings);
  assert.deepEqual(a.roads[0][1], [-285, 0, 0, 0, 285, 0]);
  assert.equal(a.buildings[0][0], 12);
  const g = streetGraph(a);
  assert.ok(g.route(g.nearest(-280, 0), g.nearest(280, 0)).length > 20);
  assert.throws(() => districtFromFeatures([], null), /connected streets/);
  assert.throws(
    () => streetGraph({ roads: [[1, [0, 0, 2, 0]]] }),
    /connected streets/,
  );
});

test("training ground tracks cross their selected station and distances wrap at the date line", () => {
  for (const [station, tilt] of [
    [[-123.124, 49.275], 61],
    [[18.433, -33.918], 38],
    [[139.749, 35.687], 82],
  ]) {
    const pass = passFor(station, tilt);
    assert.ok(kmBetween(orbitPoint(pass, tilt, 0), station) < 0.001);
    assert.ok(kmBetween(orbitPoint(pass, tilt, -650), station) > signalLimit);
  }
  assert.ok(kmBetween([179.9, 0], [-179.9, 0]) < 23);
});

test("all storm contracts verify against a real observation exactly one day later", () => {
  const starts = [
    [4, 13, 20],
    [5, 15, 30],
    [6, 19, 35],
  ];
  storms.forEach(({ obs }, i) =>
    starts[i].forEach((start) => {
      const end = verificationIndex(obs, start);
      assert.equal(obs[end][0] - obs[start][0], 24);
      assert.ok(obs[end][3] > 0);
    }),
  );
});

test("relief samples retain both crater slopes and deep Pacific seafloor", () => {
  let low = Infinity,
    high = -Infinity;
  for (let z = 0; z <= 860; z += 10)
    for (let x = 0; x <= 600; x += 10) {
      const h = ground(x, z);
      low = Math.min(low, h);
      high = Math.max(high, h);
      assert.equal(h, ground(600 - x, 860 - z, true));
    }
  assert.ok(high - low > 90);
  assert.ok(floorDepth(hawaii, 0.14, 0.7) > 3500);
  assert.ok(floorDepth(hawaii, 0.71, 0.65) < 0);
});
