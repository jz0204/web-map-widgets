import { glyph } from "./icons.js";
import { W, H } from "./draw.js";
const $ = (s) => document.querySelector(s);
let audio = null,
  sound = false;
try {
  sound = localStorage.getItem("map-arcade:sound") === "on";
} catch {}
export function openGame(meta, create) {
  const stage = $("#stage"),
    canvas = $("#screen"),
    ctx = canvas.getContext("2d");
  const abort = new AbortController(),
    listen = (node, type, fn) =>
      node.addEventListener(type, fn, { signal: abort.signal });
  let game,
    mode = "ready",
    raf = 0,
    prev = 0,
    acc = 0,
    dirty = true,
    disposed = false,
    best = 0,
    statKey = "",
    controlEls = [];
  const held = new Set();
  try {
    best = Number(localStorage.getItem("map-arcade:best:" + meta.id)) || 0;
  } catch {}
  function showBest() {
    $("#best-line").textContent = best
      ? "Personal best · " + best.toLocaleString() + " points"
      : "";
  }
  function audioReady() {
    if (sound) {
      try {
        audio ??= new AudioContext();
        audio.resume().catch(() => {});
      } catch {}
    }
  }
  function tone(hz = 440, duration = 0.13, type = "sine", delay = 0) {
    if (!sound || !audio || audio.state !== "running") return;
    const t = audio.currentTime + delay,
      o = audio.createOscillator(),
      g = audio.createGain();
    o.type = type;
    o.frequency.value = hz;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.09, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    o.connect(g);
    g.connect(audio.destination);
    o.start(t);
    o.stop(t + duration + 0.01);
    o.onended = () => {
      o.disconnect();
      g.disconnect();
    };
  }
  function stats(values) {
    const key = JSON.stringify(values);
    if (key === statKey) return;
    statKey = key;
    const root = $("#stats");
    root.replaceChildren();
    for (const [k, v] of Object.entries(values)) {
      const s = document.createElement("span"),
        b = document.createElement("b");
      s.textContent = k;
      b.textContent = v;
      s.append(b);
      root.append(s);
    }
  }
  function note(msg) {
    if (!disposed) $("#message").textContent = msg;
  }
  function actions(list) {
    const root = $("#actions");
    root.replaceChildren();
    controlEls = [];
    for (const item of list) {
      if (item.range) {
        const l = document.createElement("label"),
          input = document.createElement("input");
        l.textContent = item.label;
        Object.assign(input, {
          type: "range",
          min: item.min,
          max: item.max,
          step: item.step || 1,
          value: item.value,
        });
        input.setAttribute("aria-label", item.label);
        input.oninput = () => {
          if (mode === "playing") {
            item.change(+input.value);
            invalidate();
          }
        };
        l.append(input);
        root.append(l);
        controlEls.push([input, false]);
        continue;
      }
      const b = document.createElement("button");
      b.textContent = item.label;
      b.classList.toggle("selected", !!item.selected);
      if (item.selected !== undefined)
        b.setAttribute("aria-pressed", item.selected);
      if (item.hold) {
        b.dataset.hold = item.hold;
        b.onpointerdown = (e) => {
          if (mode !== "playing") return;
          b.setPointerCapture(e.pointerId);
          held.add(item.hold);
          game.key?.(item.hold, true, false);
          e.preventDefault();
        };
        b.onpointerup =
          b.onpointercancel =
          b.onlostpointercapture =
            () => {
              held.delete(item.hold);
              game.key?.(item.hold, false, false);
            };
        b.onkeydown = (e) => {
          if (
            ["Enter", "Space"].includes(e.code) &&
            !e.repeat &&
            mode === "playing"
          ) {
            e.preventDefault();
            held.add(item.hold);
            game.key?.(item.hold, true, false);
            invalidate();
          }
        };
        b.onkeyup = (e) => {
          if (["Enter", "Space"].includes(e.code)) {
            e.preventDefault();
            held.delete(item.hold);
            game.key?.(item.hold, false, false);
            invalidate();
          }
        };
        b.onclick = (e) => {
          if (e.detail === 0 && mode === "playing") {
            game.key?.(item.hold, true, false);
            game.key?.(item.hold, false, false);
          }
        };
      } else
        b.onclick = () => {
          if (mode === "playing") {
            audioReady();
            item.run();
            invalidate();
          }
        };
      root.append(b);
      controlEls.push([b, !!item.disabled]);
    }
    enableControls();
  }
  function enableControls() {
    for (const [el, off] of controlEls) el.disabled = off || mode !== "playing";
  }
  function overlay(title, detail, button) {
    $("#cover-title").textContent = title;
    $("#cover-detail").textContent = detail;
    $("#go").textContent = button;
    $("#cover").hidden = false;
  }
  function finish(title, detail, points = 0) {
    if (mode !== "playing") return;
    mode = "over";
    held.clear();
    points = Math.max(0, Math.round(points));
    if (points > best) {
      best = points;
      try {
        localStorage.setItem("map-arcade:best:" + meta.id, best);
      } catch {}
      showBest();
    }
    overlay(title, detail, "Play again");
    $("#pause").disabled = true;
    enableControls();
    invalidate();
    $("#go").focus({ preventScroll: true });
  }
  function invalidate() {
    dirty = true;
    if (!raf && !disposed) raf = requestAnimationFrame(frame);
  }
  function draw() {
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    game?.draw(ctx);
    ctx.restore();
  }
  function frame(t) {
    raf = 0;
    if (disposed) return;
    const animate =
      mode === "playing" && !!game?.step && (game.animating?.() ?? true);
    if (animate) {
      acc += prev ? Math.min(0.08, (t - prev) / 1000) : 0;
      while (acc >= 1 / 60 && mode === "playing") {
        game.step(1 / 60);
        acc -= 1 / 60;
      }
      dirty = true;
    }
    prev = animate ? t : 0;
    if (dirty) {
      dirty = false;
      draw();
    }
    if (animate && mode === "playing" && !raf)
      raf = requestAnimationFrame(frame);
  }
  function resize() {
    const d = Math.min(devicePixelRatio || 1, 1.5),
      w = Math.max(300, Math.min(1280, Math.round(stage.clientWidth * d)));
    canvas.width = w;
    canvas.height = Math.round((w * H) / W);
    game?.resize?.();
    invalidate();
  }
  function setSound() {
    const el = $("#sound");
    glyph(el.querySelector("i"), sound ? "sound" : "muted");
    el.setAttribute("aria-label", sound ? "Turn sound off" : "Turn sound on");
    el.setAttribute("aria-pressed", sound);
  }
  function reset() {
    game?.dispose?.();
    held.clear();
    mode = "ready";
    prev = acc = 0;
    statKey = "";
    $("#stats").replaceChildren();
    $("#extra").replaceChildren();
    actions([]);
    note("");
    game = create({
      stage,
      canvas,
      held,
      stats,
      note,
      actions,
      finish,
      invalidate,
      tone,
      get playing() {
        return mode === "playing";
      },
      get alive() {
        return !disposed;
      },
      get audioTime() {
        return audio?.state === "running" ? audio.currentTime : null;
      },
    });
    $("#pause").disabled = true;
    overlay(meta.name, meta.blurb, "Start game");
    resize();
  }
  function start() {
    if (mode === "over") reset();
    const initial = mode === "ready";
    mode = "playing";
    $("#cover").hidden = true;
    $("#pause").disabled = false;
    glyph($("#pause i"), "pause");
    $("#pause").setAttribute("aria-label", "Pause game");
    prev = acc = 0;
    audioReady();
    if (initial) game.start?.();
    else game.resume?.();
    enableControls();
    stage.focus({ preventScroll: true });
    invalidate();
  }
  function pause() {
    if (mode !== "playing") return;
    mode = "paused";
    held.clear();
    game.pause?.();
    prev = acc = 0;
    overlay("Paused", "Your game is right where you left it.", "Resume");
    glyph($("#pause i"), "play");
    $("#pause").setAttribute("aria-label", "Resume game");
    enableControls();
    $("#go").focus({ preventScroll: true });
    invalidate();
  }
  listen($("#go"), "click", start);
  listen($("#restart"), "click", () => {
    reset();
    start();
  });
  listen($("#pause"), "click", () => (mode === "paused" ? start() : pause()));
  listen($("#sound"), "click", () => {
    sound = !sound;
    try {
      localStorage.setItem("map-arcade:sound", sound ? "on" : "off");
    } catch {}
    audioReady();
    if (sound) tone(600);
    setSound();
  });
  setSound();
  listen(document, "visibilitychange", () => {
    if (document.hidden) pause();
  });
  listen(window, "blur", pause);
  listen(window, "keydown", (e) => {
    if (
      e.target.matches("input,select,textarea") ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey
    )
      return;
    if (e.code === "KeyP" || e.code === "Escape") {
      if (!e.repeat) {
        if (mode === "playing") pause();
        else if (mode === "paused") start();
      }
      return;
    }
    if (e.target.closest("button,a") && ["Enter", "Space"].includes(e.code))
      return;
    if (mode !== "playing") {
      if (e.code === "Enter" && !e.repeat) {
        e.preventDefault();
        start();
      }
      return;
    }
    if (
      [
        "Space",
        "ArrowLeft",
        "ArrowRight",
        "ArrowUp",
        "ArrowDown",
        "Enter",
      ].includes(e.code)
    )
      e.preventDefault();
    held.add(e.code);
    game.key?.(e.code, true, e.repeat);
    invalidate();
  });
  listen(window, "keyup", (e) => {
    held.delete(e.code);
    if (mode === "playing") game.key?.(e.code, false, false);
  });
  for (const type of [
    "pointerdown",
    "pointermove",
    "pointerup",
    "pointercancel",
  ])
    listen(canvas, type, (e) => {
      if (mode !== "playing") return;
      const b = canvas.getBoundingClientRect(),
        x = ((e.clientX - b.left) * W) / b.width,
        y = ((e.clientY - b.top) * H) / b.height;
      if (type === "pointerdown") {
        canvas.setPointerCapture(e.pointerId);
        stage.focus({ preventScroll: true });
        audioReady();
      }
      game.pointer?.(type.slice(7), x, y, e.pointerId);
      invalidate();
    });
  const obs = new ResizeObserver(resize);
  obs.observe(stage);
  showBest();
  reset();
  return {
    dispose() {
      disposed = true;
      abort.abort();
      obs.disconnect();
      cancelAnimationFrame(raf);
      held.clear();
      game?.dispose?.();
      $("#extra").replaceChildren();
      $("#actions").replaceChildren();
    },
  };
}
