// Publish only the static artifact. The temporary index leaves the user's
// checkout untouched. A normal fast-forward push protects concurrent releases.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));
const site = join(root, "dist");
const git = (args, options = {}) =>
  execFileSync("git", args, { cwd: root, encoding: "utf8", ...options }).trim();
if (!existsSync(join(site, "version.json")))
  throw Error("Build dist before publishing.");
const ref = "refs/heads/gh-pages";
const remote = git(["ls-remote", "--heads", "origin", ref]);
let parent;
if (remote) {
  git(["fetch", "--quiet", "origin", ref]);
  parent = git(["rev-parse", "FETCH_HEAD"]);
}
const tmp = mkdtempSync(join(tmpdir(), "map-arcade-index-"));
try {
  const gitDir = git(["rev-parse", "--absolute-git-dir"]);
  const env = { ...process.env, GIT_INDEX_FILE: join(tmp, "index") };
  const artifactGit = (args) =>
    git(["--git-dir", gitDir, "--work-tree", site, ...args], {
      cwd: site,
      env,
    });
  artifactGit(["add", "--force", "--all", "--", "."]);
  // A separately configured custom domain survives a static-site refresh.
  if (parent) {
    const cname = git(["ls-tree", parent, "--", "CNAME"]).match(
      /^(\d+) blob (\w+)\tCNAME$/,
    );
    if (cname)
      artifactGit([
        "update-index",
        "--add",
        "--cacheinfo",
        cname[1] + "," + cname[2] + ",CNAME",
      ]);
  }
  const tree = artifactGit(["write-tree"]);
  if (parent && tree === git(["rev-parse", parent + "^{tree}"])) {
    console.log("gh-pages already contains this release.");
  } else {
    const rev = git(["rev-parse", "--short", "HEAD"]);
    const commit = git([
      "commit-tree",
      tree,
      ...(parent ? ["-p", parent] : []),
      "-m",
      "Publish Map Arcade " + rev,
    ]);
    git(["push", "origin", commit + ":" + ref], {
      stdio: ["ignore", "pipe", "inherit"],
    });
    console.log("Published artifact commit " + commit + " to gh-pages.");
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
