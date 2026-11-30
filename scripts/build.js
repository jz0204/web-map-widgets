import { cp, mkdir, rm, writeFile } from "node:fs/promises";
const root = new URL("../", import.meta.url),
  out = new URL("dist/", root);
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const file of [
  "index.html",
  "credits.html",
  "style.css",
  "app.js",
  "games",
  "assets",
]) {
  await cp(new URL(file, root), new URL(file, out), { recursive: true });
}
await writeFile(new URL(".nojekyll", out), "");
console.log("Static arcade built in dist/");
