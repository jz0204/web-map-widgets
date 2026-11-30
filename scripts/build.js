import { execFileSync } from "node:child_process";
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
let revision = "local";
try {
  revision = execFileSync("git", ["rev-parse", "HEAD"], {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
} catch {
  /* A source archive can still produce a working static site. */
}
await writeFile(
  new URL("version.json", out),
  JSON.stringify({ revision }) + "\n",
);
console.log("Static arcade built in dist/");
