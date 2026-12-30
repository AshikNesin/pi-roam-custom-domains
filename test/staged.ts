// The plugin as an installed Pi loads it: a copy without `node_modules`. The test server refuses the plugin's own
// folder, where Pi Roam itself lies inside it as a dev dependency.
import { cpSync, mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { after } from "node:test";
import { fileURLToPath } from "node:url";

const SKIP = new Set(["node_modules", "test", ".git", ".claude"]);
const temp = realpathSync(mkdtempSync(join(tmpdir(), "custom-domains-")));

export const PLUGIN = join(temp, "custom-domains");
cpSync(fileURLToPath(new URL("../", import.meta.url)), PLUGIN, {
	recursive: true,
	filter: (path) => !SKIP.has(basename(path)),
});
after(() => rmSync(temp, { recursive: true, force: true }));
