// Cross-platform preset builds.
// `NITRO_PRESET=node-server vite build` (the documented form) fails in cmd.exe,
// so the preset is set here and Vite is spawned with the current Node binary.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const preset = process.argv[2];
const viteBin = fileURLToPath(new URL("../node_modules/vite/bin/vite.js", import.meta.url));

const env = { ...process.env };
if (preset) env["NITRO_PRESET"] = preset;
else delete env["NITRO_PRESET"];

console.log(`Building with NITRO_PRESET=${env["NITRO_PRESET"] ?? "(default)"}`);
const result = spawnSync(process.execPath, [viteBin, "build"], { stdio: "inherit", env });
if (result.error) {
  console.error(result.error.message);
  process.exit(1);
}
process.exit(result.status ?? 1);
