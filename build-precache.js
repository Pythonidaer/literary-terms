import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const walk = async (dir, prefix = "") => {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      files.push(...(await walk(path.join(dir, entry.name), relative)));
    } else {
      files.push(relative);
    }
  }
  return files;
};

const articleFiles = (await readdir(path.join(__dirname, "articles")))
  .filter((file) => file.endsWith(".html"))
  .sort()
  .map((file) => `./articles/${file}`);

const iconFiles = (await walk(path.join(__dirname, "icons")))
  .sort()
  .map((file) => `./icons/${file}`);

const assets = [
  "./",
  "./index.html",
  "./offline.html",
  "./styles.css",
  "./app.js",
  "./manifest.webmanifest",
  "./precache.json",
  "./sw.js",
  ...iconFiles,
  ...articleFiles,
];

const hash = createHash("sha256");
for (const asset of assets) {
  if (asset === "./" || asset === "./precache.json") continue;
  const filePath = path.join(__dirname, asset.replace(/^\.\//, ""));
  hash.update(asset);
  hash.update(await readFile(filePath));
}

const version = hash.digest("hex").slice(0, 12);
await writeFile(
  path.join(__dirname, "precache.json"),
  `${JSON.stringify({ version, assets }, null, 2)}\n`
);

console.log(`Wrote precache.json (${assets.length} assets, version ${version})`);
