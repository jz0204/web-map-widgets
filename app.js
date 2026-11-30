import { games, byId } from "./games/catalog.js";
import { glyph } from "./games/icons.js";
const $ = (s) => document.querySelector(s);
const features = ["afterlight-atlas", "snowline", "midnight-soundings"];
let slide = 0,
  category = "All games",
  savedView = false,
  session = null,
  routeVersion = 0;
let favorites = [];
try {
  const value = JSON.parse(localStorage.getItem("map-arcade:saved"));
  if (Array.isArray(value)) favorites = value.filter((id) => byId[id]);
} catch {}
const icon = (name) => '<i data-icon="' + name + '" aria-hidden="true"></i>';
function icons(root = document) {
  root
    .querySelectorAll("i[data-icon]")
    .forEach((el) => glyph(el, el.dataset.icon));
}
function feature(n) {
  slide = (n + features.length) % features.length;
  const g = byId[features[slide]];
  $("#hero-image").src =
    g.id === "afterlight-atlas"
      ? "./assets/afterlight.webp"
      : g.id === "snowline"
        ? "./assets/snowline.webp"
        : "./assets/covers/" + g.id + ".webp";
  $("#feature-name").textContent = g.name;
  $("#feature-copy").textContent =
    g.id === "afterlight-atlas"
      ? "Lead a lantern crew through a real neighborhood after dark."
      : g.blurb;
  $("#featured-play").href = "#game/" + g.id;
  $("#slide").textContent = slide + 1 + " / " + features.length;
}
$("#prev").onclick = () => feature(slide - 1);
$("#next").onclick = () => feature(slide + 1);
function toggle(id) {
  favorites = favorites.includes(id)
    ? favorites.filter((v) => v !== id)
    : [...favorites, id];
  try {
    localStorage.setItem("map-arcade:saved", JSON.stringify(favorites));
  } catch {}
  library();
  activeSave(id);
}
function activeSave(id) {
  const on = favorites.includes(id);
  const btn = $("#save-active");
  btn.innerHTML =
    icon(on ? "saved" : "bookmark") + (on ? "Saved" : "Save game");
  btn.setAttribute("aria-pressed", on);
  btn.onclick = () => toggle(id);
  icons(btn);
}
function library() {
  const available = games.filter(
    (g) =>
      (!savedView || favorites.includes(g.id)) &&
      (category === "All games" || g.type === category),
  );
  $("#total").textContent = available.length;
  $("#saved-count").textContent = favorites.length;
  $("#library-name").textContent = savedView ? "Saved games" : "Game library";
  $("#cards").innerHTML = available
    .map(
      (g, i) =>
        '<article class="card"><a href="#game/' +
        g.id +
        '"><img ' +
        (i > 3 ? 'loading="lazy"' : "") +
        ' decoding="async" src="./assets/covers/' +
        g.id +
        '.webp" alt=""><div class="card-info"><span class="card-tag">' +
        g.tag +
        "</span><h3>" +
        g.name +
        "</h3><p>" +
        g.blurb +
        '</p></div></a><button class="save-card ' +
        (favorites.includes(g.id) ? "saved" : "") +
        '" data-save="' +
        g.id +
        '" aria-label="' +
        (favorites.includes(g.id) ? "Unsave " : "Save ") +
        g.name +
        '" aria-pressed="' +
        favorites.includes(g.id) +
        '">' +
        icon(favorites.includes(g.id) ? "saved" : "bookmark") +
        "</button></article>",
    )
    .join("");
  $("#empty").hidden = available.length > 0;
  $("#empty").textContent =
    savedView && !favorites.length
      ? "Save a game with its bookmark button to find it here."
      : "No saved games in this category.";
  $("#filters").innerHTML = [
    "All games",
    "Arcade",
    "Puzzle",
    "Strategy",
    "Rhythm",
  ]
    .map(
      (t) =>
        '<button aria-pressed="' + (t === category) + '">' + t + "</button>",
    )
    .join("");
  icons($("#cards"));
}
$("#filters").onclick = (e) => {
  if (e.target.tagName === "BUTTON") {
    category = e.target.textContent;
    library();
    [...$("#filters").children]
      .find((b) => b.textContent === category)
      ?.focus({ preventScroll: true });
  }
};
$("#cards").onclick = (e) => {
  const b = e.target.closest("[data-save]");
  if (b) {
    const id = b.dataset.save;
    toggle(id);
    $("#cards")
      .querySelector('[data-save="' + id + '"]')
      ?.focus({ preventScroll: true });
  }
};
async function route() {
  const version = ++routeVersion;
  session?.dispose();
  session = null;
  const hash = location.hash.slice(1),
    id = hash.startsWith("game/") ? hash.slice(5) : "",
    g = byId[id];
  savedView = hash === "saved";
  category = "All games";
  $("#home").hidden = !!g;
  $("#player").hidden = !g;
  $(".hero").hidden = savedView;
  for (const [sel, on] of [
    ["#nav-library", !savedView],
    ["#nav-saved", savedView],
  ]) {
    if (on) $(sel).setAttribute("aria-current", "page");
    else $(sel).removeAttribute("aria-current");
  }
  library();
  window.scrollTo(0, 0);
  if (!g) {
    document.title =
      (savedView ? "Saved games" : "Game library") + " · Map Arcade";
    return;
  }
  document.title = g.name + " · Map Arcade";
  $("#game-name").textContent = g.name;
  $("#game-tag").textContent = g.tag;
  $("#guide-copy").textContent = g.guide;
  $("#control-copy").textContent = g.controls;
  activeSave(id);
  $("#message").textContent = "Loading " + g.name + "…";
  $("#cover").hidden = true;
  try {
    const [{ openGame }, { create }] = await Promise.all([
      import("./games/engine.js"),
      import(
        "./games/" +
          (id === "snowline" ? "snowline/main" : "arcade/" + id) +
          ".js"
      ),
    ]);
    if (version !== routeVersion) return;
    session = openGame(g, create);
  } catch (error) {
    if (version === routeVersion)
      $("#message").textContent =
        "This game could not load. Reload the page to try again.";
    console.error(error);
  }
}
icons();
window.addEventListener("hashchange", route);
route();
