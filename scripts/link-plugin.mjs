import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
let workspaceDir = process.env.SIYUAN_WORKSPACE || "";

for (let i = 0; i < args.length; i++) {
  if ((args[i] === "--target" || args[i] === "-t") && args[i + 1]) {
    workspaceDir = args[i + 1];
    i++;
  }
}

if (!workspaceDir) {
  console.error("Please provide SiYuan workspace path via --target <path> or SIYUAN_WORKSPACE env var.");
  process.exit(1);
}

const distDir = path.resolve("dist");
if (!fs.existsSync(distDir)) {
  console.error("dist/ does not exist. Run npm run build first.");
  process.exit(1);
}

const pluginJson = JSON.parse(fs.readFileSync(path.resolve("plugin.json"), "utf8"));
const pluginName = pluginJson.name || "folio";

const pluginsDir = path.join(workspaceDir, "data", "plugins");
fs.mkdirSync(pluginsDir, { recursive: true });
const targetLink = path.join(pluginsDir, pluginName);
const legacyLink = path.join(pluginsDir, "siyuan-notebook-navigator");

if (fs.existsSync(targetLink)) {
  fs.rmSync(targetLink, { recursive: true, force: true });
}

fs.symlinkSync(distDir, targetLink, process.platform === "win32" ? "junction" : "dir");
console.log(`Linked ${distDir} -> ${targetLink}`);

if (pluginName !== "siyuan-notebook-navigator" && fs.existsSync(legacyLink)) {
  console.log(`Note: legacy link still exists at ${legacyLink}; you may remove it and re-enable '${pluginName}' in SiYuan.`);
}
