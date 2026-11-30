import {
  box,
  label,
  circle,
  line,
  clamp,
  pointerCursor,
  moveCursor,
} from "../draw.js";
const rounds = [
  [1985, 1995, 1],
  [1995, 2005, 0],
  [2005, 2015, 1],
  [2015, 2020, 0],
  [1985, 2020, 1],
];
const images = new Map();
const iw = 697,
  ih = 377;
function loadYear(y) {
  if (!images.has(y))
    images.set(
      y,
      Promise.all(
        [".webp", "-mask.png"].map(
          (suffix) =>
            new Promise((resolve, reject) => {
              const im = new Image();
              im.onload = () => resolve(im);
              im.onerror = reject;
              im.src = new URL(
                "../../assets/river/" + y + suffix,
                import.meta.url,
              ).href;
            }),
        ),
      )
        .then(([im, mask]) => {
          const el = document.createElement("canvas");
          el.width = iw;
          el.height = ih;
          const c = el.getContext("2d");
          c.drawImage(mask, 0, 0);
          return { im, mask: c.getImageData(0, 0, iw, ih).data };
        })
        .catch((err) => {
          images.delete(y);
          throw err;
        }),
    );
  return images.get(y);
}
export function create(e) {
  let round = 0,
    split = 0.5,
    mark = false,
    solved = false,
    drag = false,
    wrong = 0,
    alive = true,
    pair = null,
    zoom = 1,
    shot = null,
    focus = [0.5, 0.5],
    keyboard = false,
    cursor = { x: 450, y: 255 };
  function crop() {
    const sw = iw / zoom,
      sh = ih / zoom;
    return [
      clamp(focus[0] * iw - sw / 2, 0, iw - sw),
      clamp(focus[1] * ih - sh / 2, 0, ih - sh),
      sw,
      sh,
    ];
  }
  function ui() {
    const [a, b, water] = rounds[round];
    e.stats({
      Case: round + 1 + " / 5",
      Compare: a + " → " + b,
      Misses: wrong,
    });
    const buttons = [
      {
        label: "Comparison",
        range: true,
        min: 0,
        max: 100,
        value: Math.round(split * 100),
        change: (v) => {
          split = v / 100;
        },
      },
      {
        label: mark ? "Marking change" : "Mark change",
        selected: mark,
        disabled: !pair || solved,
        run() {
          mark = !mark;
          ui();
        },
      },
      {
        label: "Zoom ×" + zoom,
        disabled: !pair,
        run() {
          zoom = zoom === 1 ? 2 : 1;
          ui();
        },
      },
    ];
    if (solved)
      buttons.push({
        label: round === 4 ? "Finish contact sheet" : "Next comparison",
        run() {
          if (round === 4) {
            e.finish(
              "Survey complete",
              "Five changes identified · " + wrong + " misses",
              Math.max(100, 1000 - 50 * wrong),
            );
          } else {
            round++;
            begin();
          }
        },
      });
    e.actions(buttons);
    e.note(
      solved
        ? "Correct. The spectral water masks confirm the change at this location."
        : mark
          ? "Place your marker on " +
            (water
              ? "former land that became river."
              : "former river that became land.")
          : "Pucallpa, Peru · Find " +
            (water ? "land that became water." : "water that became land.") +
            " Drag the divider to compare.",
    );
  }
  function begin() {
    pair = null;
    solved = mark = false;
    shot = null;
    zoom = 1;
    split = 0.5;
    focus = [0.5, 0.5];
    ui();
    Promise.all(rounds[round].slice(0, 2).map(loadYear))
      .then((v) => {
        if (alive) {
          pair = v;
          ui();
          e.invalidate();
        }
      })
      .catch(() => {
        if (alive) e.note("Image loading failed. Restart to retry.");
      });
  }
  function choose(x, y) {
    if (!pair || solved) return;
    const [sx, sy, sw, sh] = crop(),
      px = clamp(Math.floor(sx + (x / 900) * sw), 0, iw - 1),
      py = clamp(Math.floor(sy + (y / 510) * sh), 0, ih - 1);
    focus = [px / iw, py / ih];
    if (!mark) return;
    const toWater = rounds[round][2];
    let yes = 0;
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) {
        const p =
          (clamp(py + dy, 0, ih - 1) * iw + clamp(px + dx, 0, iw - 1)) * 4;
        const a = pair[0].mask[p] > 127,
          b = pair[1].mask[p] > 127;
        if (a !== b && +b === toWater) yes++;
      }
    solved = yes >= 7;
    shot = [px, py];
    if (!solved) wrong++;
    else {
      mark = false;
      e.tone(710);
    }
    ui();
    if (!solved)
      e.note(
        "That patch does not show the requested change. Try along a moving river bend.",
      );
  }
  begin();
  return {
    dispose() {
      alive = false;
    },
    draw(c) {
      box(c, "#203f32", 0, 0, 900, 510);
      if (!pair) {
        label(c, "Loading Landsat images…", 450, 250, {
          align: "center",
          color: "white",
        });
        return;
      }
      const cr = crop();
      c.drawImage(pair[1].im, ...cr, 0, 0, 900, 510);
      c.save();
      c.beginPath();
      c.rect(0, 0, split * 900, 510);
      c.clip();
      c.drawImage(pair[0].im, ...cr, 0, 0, 900, 510);
      c.restore();
      const x = split * 900;
      line(c, "#fff4ce", 3, [x, 0, x, 510]);
      circle(c, "#fff5d9", x, 255, 18);
      label(c, "‹ ›", x, 254, { align: "center", size: 19 });
      for (const [idx, lx] of [
        [0, 22],
        [1, 805],
      ]) {
        box(c, "#102d28de", lx, 18, 70, 33, 6);
        label(c, String(rounds[round][idx]), lx + 35, 35, {
          color: "#fff9df",
          mono: true,
          align: "center",
        });
      }
      if (shot) {
        const px = ((shot[0] - cr[0]) / cr[2]) * 900,
          py = ((shot[1] - cr[1]) / cr[3]) * 510;
        circle(c, solved ? "#d8f176" : "#fb8267", px, py, 8);
        circle(c, "#233b30", px, py, 3);
      }
      if (keyboard) pointerCursor(c, cursor);
    },
    pointer(t, x, y) {
      keyboard = false;
      if (t === "down") {
        if (mark) choose(x, y);
        else if (Math.abs(x - split * 900) < 38) {
          drag = true;
        } else choose(x, y);
      }
      if (drag && ["down", "move"].includes(t)) {
        split = clamp(x / 900, 0, 1);
        const inp = document.querySelector("#actions input");
        if (inp) inp.value = Math.round(split * 100);
      }
      if (t === "up" || t === "cancel") drag = false;
    },
    key(k, on, r) {
      if (!on) return;
      if (moveCursor(cursor, k, 10)) keyboard = true;
      if (!r && ["Space", "Enter"].includes(k)) choose(cursor.x, cursor.y);
    },
  };
}
