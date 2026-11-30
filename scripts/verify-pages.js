// Check the public origin after the hosting service has propagated the release.
import { readFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
const local = JSON.parse(
  await readFile(new URL("../dist/version.json", import.meta.url)),
);
const url = new URL("https://jz0204.github.io/web-map-widgets/");
const deadline = Date.now() + 480_000;
let last = "Waiting for the new revision";
while (Date.now() < deadline) {
  try {
    const check = async (path) => {
      const target = new URL(path, url);
      target.searchParams.set("release", local.revision);
      const response = await fetch(target, {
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
    if (!catalog.includes('"snowline"') || !catalog.includes('"understory"'))
      throw Error("Unexpected game catalog");
    await check("assets/scenes/alps.webp");
    console.log("Verified public arcade " + local.revision + " at " + url);
    process.exit(0);
  } catch (err) {
    last = err.message;
    console.log(last);
    await delay(12_000);
  }
}
throw Error("Public release verification timed out: " + last);
