import { clamp } from "../draw.js";

const roadTypes = new Set([
  "primary",
  "secondary",
  "tertiary",
  "residential",
  "unclassified",
  "living_street",
  "pedestrian",
  "footway",
  "path",
  "cycleway",
  "steps",
  "service",
]);
const emptyMap =
  "This area needs connected streets and building footprints. Try a nearby town center.";
const HALF = 285;

// Clip at the district edge so a long imported road can enter from outside.
function clippedEdge(a, b) {
  let first = 0,
    last = 1;
  const dx = b[0] - a[0],
    dy = b[1] - a[1];
  for (const [p, q] of [
    [-dx, a[0] + HALF],
    [dx, HALF - a[0]],
    [-dy, a[1] + HALF],
    [dy, HALF - a[1]],
  ]) {
    if (!p) {
      if (q < 0) return null;
      continue;
    }
    const t = q / p;
    if (p < 0) first = Math.max(first, t);
    else last = Math.min(last, t);
    if (first > last) return null;
  }
  return [
    a[0] + first * dx,
    a[1] + first * dy,
    a[0] + last * dx,
    a[1] + last * dy,
  ].map(Math.round);
}
function clippedRing(points) {
  for (const [axis, sign] of [
    [0, -1],
    [0, 1],
    [1, -1],
    [1, 1],
  ]) {
    const result = [];
    let a = points.at(-1);
    for (const b of points) {
      const av = HALF - a[axis] * sign,
        bv = HALF - b[axis] * sign;
      if (av >= 0 !== bv >= 0) {
        const t = av / (av - bv);
        result.push(a.map((v, i) => v + (b[i] - v) * t));
      }
      if (bv >= 0) result.push(b);
      a = b;
    }
    points = result;
    if (points.length < 3) return [];
  }
  return points.flat().map(Math.round);
}
function validXY(v) {
  return (
    Array.isArray(v) &&
    v.length >= 2 &&
    Number.isFinite(v[0]) &&
    Number.isFinite(v[1]) &&
    Math.abs(v[0]) <= 180 &&
    Math.abs(v[1]) <= 90
  );
}
export function districtFromFeatures(
  features,
  center,
  name = "Imported district",
) {
  if (!Array.isArray(features) || features.length > 18000)
    throw Error("Use a neighborhood-sized GeoJSON FeatureCollection.");
  const roads = [],
    buildings = [],
    parts = [];
  let west = Infinity,
    east = -Infinity,
    south = 90,
    north = -90,
    total = 0,
    anchor;
  const lonDelta = (x, origin) => ((x - origin + 540) % 360) - 180;
  for (const f of features) {
    const g = f?.geometry,
      p = f?.properties ?? {};
    if (!g) continue;
    const type = g.type,
      isRoad = type === "LineString" || type === "MultiLineString";
    if (!isRoad && type !== "Polygon" && type !== "MultiPolygon") continue;
    if (isRoad && p.highway && !roadTypes.has(p.highway)) continue;
    if (
      !isRoad &&
      (p.building === "no" ||
        (!p.building && (p.landuse || p.natural || p.leisure)))
    )
      continue;
    const groups = type.startsWith("Multi") ? g.coordinates : [g.coordinates];
    for (const coords of groups) {
      const shell = isRoad ? coords : coords?.[0];
      if (!Array.isArray(shell) || shell.length < 2 || !shell.every(validXY))
        continue;
      if (shell.length > 16000)
        throw Error(
          "Simplify long outlines before importing this neighborhood.",
        );
      if ((total += shell.length) > 150000)
        throw Error("This file is too large. Export a smaller district.");
      for (const [x, y] of shell) {
        anchor ??= x;
        const unwrapped = anchor + lonDelta(x, anchor);
        west = Math.min(west, unwrapped);
        east = Math.max(east, unwrapped);
        south = Math.min(south, y);
        north = Math.max(north, y);
      }
      parts.push({ isRoad, coords, p });
    }
  }
  if (!parts.length) throw Error(emptyMap);
  center ??= [lonDelta((west + east) / 2, 0), (south + north) / 2];
  const sx = 111320 * Math.cos((center[1] * Math.PI) / 180);
  const local = ([x, y]) => [
    lonDelta(x, center[0]) * sx,
    (center[1] - y) * 111320,
  ];
  for (const { isRoad, coords, p } of parts) {
    if (isRoad) {
      let chain = [];
      const flush = () => {
        if (chain.length >= 4)
          roads.push([
            p.highway &&
            ["path", "footway", "steps", "cycleway", "service"].includes(
              p.highway,
            )
              ? 0
              : 1,
            chain,
          ]);
        chain = [];
      };
      for (let i = 1; i < coords.length; i++) {
        const seg = clippedEdge(local(coords[i - 1]), local(coords[i]));
        if (!seg) {
          flush();
          continue;
        }
        if (
          chain.length &&
          (seg[0] !== chain.at(-2) || seg[1] !== chain.at(-1))
        )
          flush();
        if (!chain.length) chain.push(seg[0], seg[1]);
        chain.push(seg[2], seg[3]);
      }
      flush();
    } else {
      const rings = coords
        .slice(0, 10)
        .map((r) =>
          Array.isArray(r) && r.length >= 3 && r.every(validXY)
            ? clippedRing(r.map(local))
            : [],
        );
      if (rings[0]?.length >= 6)
        buildings.push([
          parseFloat(p.height) || 3 * (parseFloat(p["building:levels"]) || 0),
          rings[0],
          ...rings.slice(1).filter((r) => r.length >= 6),
        ]);
    }
    if (roads.length > 2300 || buildings.length > 1500)
      throw Error("This district is dense. Choose a smaller street extract.");
  }
  if (buildings.length < 1 || !roads.length) throw Error(emptyMap);
  return { name, center, roads, buildings };
}
export function fromOverpass(payload, center) {
  const features = [];
  for (const w of payload.elements || []) {
    if (w.type !== "way" || !Array.isArray(w.geometry)) continue;
    const p = w.tags || {},
      ring = w.geometry.map((v) => [v.lon, v.lat]);
    if (p.building && p.building !== "no")
      features.push({
        properties: p,
        geometry: { type: "Polygon", coordinates: [ring] },
      });
    else if (roadTypes.has(p.highway))
      features.push({
        properties: p,
        geometry: { type: "LineString", coordinates: ring },
      });
  }
  return districtFromFeatures(
    features,
    center,
    center[1].toFixed(3) + "°, " + center[0].toFixed(3) + "°",
  );
}
export function streetGraph(district) {
  const nodes = [],
    indices = new Map();
  function node(x, y) {
    const key = Math.round(x) + "," + Math.round(y);
    if (!indices.has(key)) {
      indices.set(key, nodes.length);
      nodes.push({ x, y, links: [] });
    }
    return indices.get(key);
  }
  for (const [, road] of district.roads) {
    let prev = node(road[0], road[1]);
    for (let i = 2; i < road.length; i += 2) {
      const ax = road[i - 2],
        ay = road[i - 1],
        dx = road[i] - ax,
        dy = road[i + 1] - ay;
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 22));
      for (let j = 1; j <= steps; j++) {
        const next = node(ax + (dx * j) / steps, ay + (dy * j) / steps);
        if (next !== prev && !nodes[prev].links.includes(next)) {
          nodes[prev].links.push(next);
          nodes[next].links.push(prev);
        }
        prev = next;
      }
    }
  }
  let main = [];
  const seen = new Set();
  for (let i = 0; i < nodes.length; i++) {
    if (seen.has(i)) continue;
    const queue = [i];
    seen.add(i);
    for (let j = 0; j < queue.length; j++)
      for (const n of nodes[queue[j]].links)
        if (!seen.has(n)) {
          queue.push(n);
          seen.add(n);
        }
    if (queue.length > main.length) main = queue;
  }
  if (main.length < 12) throw Error(emptyMap);
  function nearest(x, y) {
    let best = main[0],
      d = Infinity;
    for (const i of main) {
      const n = nodes[i],
        v = (n.x - x) ** 2 + (n.y - y) ** 2;
      if (v < d) {
        d = v;
        best = i;
      }
    }
    return best;
  }
  function route(from, to) {
    if (from === to) return [];
    const previous = new Int32Array(nodes.length).fill(-1),
      queue = [from];
    previous[from] = from;
    for (let j = 0; j < queue.length && previous[to] === -1; j++) {
      for (const n of nodes[queue[j]].links)
        if (previous[n] === -1) {
          previous[n] = queue[j];
          queue.push(n);
        }
    }
    const trail = [];
    if (previous[to] >= 0)
      for (let i = to; i !== from; i = previous[i]) trail.push(i);
    return trail.reverse();
  }
  return { nodes, main, nearest, route };
}
export function projectStreet(x, y, h = 0) {
  return [450 + 0.9 * x - 0.47 * y, 265 + 0.27 * x + 0.6 * y - 0.96 * h];
}
export function districtHeight(height, index) {
  return clamp(height || 10 + ((index * 17) % 16), 4, 78);
}
