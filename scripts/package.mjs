import { mkdir, readFile, rm } from "node:fs/promises";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const projectRoot = new URL("../", import.meta.url);
const dist = fileURLToPath(new URL("dist/", projectRoot));
const release = new URL("release/", projectRoot);
const manifest = JSON.parse(
  await readFile(new URL("manifest.json", projectRoot), "utf8"),
);
const archive = new URL(`buzz-this-${manifest.version}.zip`, release);

await mkdir(release, { recursive: true });
await rm(archive, { force: true });

await new Promise((resolve, reject) => {
  const process = spawn("zip", ["-qr", fileURLToPath(archive), "."], {
    cwd: dist,
    stdio: "inherit",
  });
  process.once("error", reject);
  process.once("exit", (code) => {
    if (code === 0) resolve();
    else reject(new Error(`zip exited with status ${code}`));
  });
});

console.log(fileURLToPath(archive));
