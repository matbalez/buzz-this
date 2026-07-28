import { copyFile, mkdir, rm } from "node:fs/promises";
import { build } from "esbuild";

const outdir = new URL("../dist/", import.meta.url);

await rm(outdir, { force: true, recursive: true });
await mkdir(outdir, { recursive: true });

await build({
  bundle: true,
  entryPoints: {
    content: new URL("../src/content.js", import.meta.url).pathname,
    popup: new URL("../src/popup.js", import.meta.url).pathname,
  },
  format: "iife",
  minify: true,
  outdir: outdir.pathname,
  sourcemap: true,
  target: "chrome120",
});

await Promise.all(
  ["manifest.json", "src/popup.html", "src/popup.css"].map((path) => {
    const source = new URL(`../${path}`, import.meta.url);
    const name = path.split("/").at(-1);
    return copyFile(source, new URL(name, outdir));
  }),
);

