import { expect, test } from "bun:test";
import { join } from "node:path";
import module from "../config/_default/module.toml";

const DOCKERFILE = join(import.meta.dir, "..", "Dockerfile");
const HUGO_IMAGE = /^FROM ghcr\.io\/gohugoio\/hugo:v(\S+)/m;

test("the Dockerfile builds with the one Hugo version the site allows", async () => {
  const [, version] = HUGO_IMAGE.exec(await Bun.file(DOCKERFILE).text()) ?? [];
  expect({ min: version, max: version }).toEqual(module.hugoVersion);
});
