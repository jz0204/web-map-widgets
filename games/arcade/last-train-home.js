import {
  box,
  circle,
  ring,
  line,
  label,
  layer,
  rand,
  grad,
  scenery,
} from "../draw.js";
const stops = [
  ["Kenmore", 88, 335],
  ["Copley", 265, 320],
  ["Park Street", 453, 270],
  ["Government Center", 620, 166],
  ["Aquarium", 795, 156],
  ["Back Bay", 292, 422],
  ["State", 640, 335],
  ["Downtown Crossing", 466, 380],
];
// Minutes after 23:00. The map uses real stop names and a fictional late-night timetable.
const edges = [
  [0, 1, "Green", 5, [43, 51, 60]],
  [1, 2, "Green", 5, [49, 57, 66]],
  [2, 3, "Green", 3, [55, 63, 72]],
  [3, 4, "Blue", 4, [57, 64, 71]],
  [1, 5, "Walk", 4, []],
  [5, 7, "Orange", 4, [53, 60, 69]],
  [7, 6, "Orange", 3, [58, 65, 74]],
  [6, 4, "Walk", 5, []],
  [2, 7, "Walk", 3, []],
  [3, 6, "Walk", 4, []],
];
const col = {
  Green: "#90d5ab",
  Blue: "#72c7eb",
  Orange: "#fa9a66",
  Walk: "#bda6c0",
};
const clock = (t) =>
  String((23 + Math.floor(t / 60)) % 24).padStart(2, "0") +
  ":" +
  String(t % 60).padStart(2, "0");
export function create(e) {
  let plan = [0],
    running = false,
    t = 0,
    frames = [],
    traveler = null;
  const night = scenery("night", () => {
    paint(backdrop.getContext("2d"));
    e.invalidate();
  });
  function paint(c) {
    box(c, grad(c, "#292443", "#513251"), 0, 0, 900, 510);
    const rng = rand(781);
    for (let i = 0; i < 145; i++) {
      const x = rng() * 900,
        y = rng() * 510;
      box(c, "#69516a55", x, y, 17 + rng() * 39, 8 + rng() * 24, 2);
    }
    line(
      c,
      "#4a6e8c",
      40,
      [-20, 110, 130, 140, 280, 90, 425, 120, 555, 61, 720, 87, 920, 20],
    );
    if (night.naturalWidth) {
      c.drawImage(night, 0, 0, 900, 510);
      box(c, "#22182f88", 0, 0, 900, 510);
    }
    label(c, "B O S T O N   /   N I G H T   S E R V I C E", 26, 30, {
      color: "#f0d7cc",
      mono: true,
      size: 12,
    });
    for (const [a, b, mode] of edges) {
      c.setLineDash(mode === "Walk" ? [5, 6] : []);
      line(c, col[mode], mode === "Walk" ? 3 : 7, [
        stops[a][1],
        stops[a][2],
        stops[b][1],
        stops[b][2],
      ]);
    }
    c.setLineDash([]);
    let x = 36;
    for (const n of Object.keys(col)) {
      line(c, col[n], 5, [x, 474, x + 19, 474]);
      label(c, n, x + 25, 474, { color: "#fff2df", size: 12 });
      x += 86;
    }
  }
  const backdrop = layer(paint);
  const next = (edge, now) =>
    edge[2] === "Walk" ? now : edge[4].find((d) => d >= now);
  function calculate() {
    let now = 42;
    const legs = [];
    for (let i = 1; i < plan.length; i++) {
      const a = plan[i - 1],
        b = plan[i],
        edge = edges.find(
          (ed) => ed.slice(0, 2).includes(a) && ed.slice(0, 2).includes(b),
        );
      const depart = next(edge, now);
      if (depart === undefined) break;
      now = depart + edge[3];
      legs.push({ a, b, depart, now });
    }
    return { now, legs };
  }
  function options() {
    const at = plan.at(-1),
      { now } = calculate();
    return edges
      .filter((ed) => ed[0] === at || ed[1] === at)
      .map((ed) => ({
        edge: ed,
        id: ed[0] === at ? ed[1] : ed[0],
        dep: next(ed, now),
      }))
      .filter((o) => !plan.includes(o.id));
  }
  function add(o) {
    if (o.dep === undefined || running) return;
    plan.push(o.id);
    refresh();
  }
  function refresh() {
    const { now } = calculate();
    e.stats({ Clock: clock(now), Stops: plan.length, Curfew: "00:07" });
    const opts = options();
    e.actions([
      ...opts.map((o) => ({
        label:
          stops[o.id][0] +
          " · " +
          (o.dep === undefined
            ? "Ended"
            : o.edge[2] === "Walk"
              ? "Walk"
              : clock(o.dep)),
        disabled: running || o.dep === undefined || plan.at(-1) === 4,
        run: () => add(o),
      })),
      {
        label: "Undo stop",
        disabled: running || plan.length < 2,
        run() {
          plan.pop();
          refresh();
        },
      },
      {
        label: "Run the night",
        disabled: running || plan.at(-1) !== 4,
        run() {
          frames = calculate().legs;
          t = 0;
          running = true;
          refresh();
          e.tone(420);
        },
      },
    ]);
    e.note(
      running
        ? "Following your itinerary…"
        : plan.at(-1) === 4
          ? "Your route is set. Run the night to see whether you make curfew."
          : "Get from Kenmore to Aquarium by 00:07. Choose your next connection.",
    );
  }
  refresh();
  return {
    animating: () => running,
    step(dt) {
      t += dt;
      const i = Math.floor(t / 0.78);
      if (i >= frames.length) {
        running = false;
        const { now } = calculate();
        e.finish(
          now <= 67 ? "Home in time!" : "Missed curfew",
          "Arrived at Aquarium at " + clock(now) + " · curfew 00:07",
          now <= 67 ? 100 + (67 - now) * 40 : 10,
        );
        return;
      }
      const leg = frames[i],
        f = t / 0.78 - i,
        a = stops[leg.a],
        b = stops[leg.b];
      traveler = [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
    },
    draw(c) {
      c.drawImage(backdrop, 0, 0);
      if (plan.length > 1)
        line(
          c,
          "#fff6ce",
          3,
          plan.flatMap((id) => stops[id].slice(1)),
        );
      for (let i = 0; i < stops.length; i++) {
        const [name, x, y] = stops[i];
        if (i === 4) ring(c, "#ffc37d", x, y, 16, 2);
        circle(c, "#261f38", x, y, 9);
        circle(c, plan.includes(i) ? "#ffda97" : "#f2e5db", x, y, 5);
        box(
          c,
          "#30243ad9",
          x - name.length * 4.1 - 6,
          y + (i === 3 ? -32 : 12),
          name.length * 8.2 + 12,
          21,
          5,
        );
        label(c, name, x, y + (i === 3 ? -22 : 22), {
          color: "#fdf2e3",
          size: 16,
          align: "center",
        });
      }
      if (traveler) {
        circle(c, "#ffae6c", ...traveler, 10);
        circle(c, "#fff0c1", ...traveler, 5);
      }
    },
    pointer(type, x, y) {
      if (type !== "down" || running || plan.at(-1) === 4) return;
      const o = options().find(
        (v) => Math.hypot(x - stops[v.id][1], y - stops[v.id][2]) < 35,
      );
      if (o) add(o);
    },
  };
}
