// Check the public origin after the hosting service has propagated the release.
import { readFile, readdir } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { games } from "../games/catalog.js";
const local = JSON.parse(
  await readFile(new URL("../dist/version.json", import.meta.url)),
);
const dataFiles = await readdir(
  new URL("../dist/games/geo/data/", import.meta.url),
);
const sceneFiles = await readdir(
  new URL("../dist/assets/scenes/", import.meta.url),
);
const url = new URL("https://jz0204.github.io/web-map-widgets/");
const deadline = Date.now() + 480_000;
let last = "Waiting for the new revision";
while (Date.now() < deadline) {
  try {
    const check = async (path, method = "GET") => {
      const target = new URL(path, url);
      target.searchParams.set("release", local.revision);
      const response = await fetch(target, {
        method,
        signal: AbortSignal.timeout(12_000),
      });
      if (!response.ok) throw Error(path + " returned HTTP " + response.status);
      return response;
    };
    const version = await (await check("version.json")).json();
    if (version.revision !== local.revision)
      throw Error("Previous release is still served");
    const html = await (await check("index.html")).text();
    if (!html.includes("Game library")) throw Error("Unexpected arcade index");
    const catalog = await (await check("games/catalog.js")).text();
    if (!games.every(({ id }) => catalog.includes(JSON.stringify(id))))
      throw Error("Unexpected game catalog");
    await Promise.all(
      [
        ...games.flatMap(({ id }) => [
          id === "snowline"
            ? "games/snowline/main.js"
            : "games/arcade/" + id + ".js",
          "assets/covers/" + id + ".webp",
        ]),
        ...dataFiles.map((file) => "games/geo/data/" + file),
        ...sceneFiles.map((file) => "assets/scenes/" + file),
        "assets/afterlight.webp",
      ].map((path) => check(path, "HEAD")),
    );
    console.log("Verified public arcade " + local.revision + " at " + url);
    process.exit(0);
  } catch (err) {
    last = err.message;
    console.log(last);
    await delay(12_000);
  }
}
throw Error("Public release verification timed out: " + last);
