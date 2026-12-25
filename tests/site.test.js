import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { join } from "node:path";
import dev from "../config/dev/hugo.toml";
import main from "../config/main/hugo.toml";
import {
  brokenLinks,
  buildSite,
  duplicateIds,
  pagesHiddenFromSearchEngines,
  pagesWithBlockedValues,
  readPages,
} from "./built-site.js";

const SEARCH_PAGE = join("search", "index.html");

describe.each([
  ["main", main.baseURL, (file) => file === SEARCH_PAGE],
  ["dev", dev.baseURL, () => true],
])("%s site", (environment, baseURL, isHidden) => {
  let site;
  let pages;

  beforeAll(async () => {
    site = await buildSite(environment);
    pages = await readPages(site.root);
  });

  afterAll(() => site?.remove());

  test("has pages", () => {
    expect(pages.size).toBeGreaterThan(0);
  });

  test("has no broken internal links", () => {
    expect(brokenLinks(site.root, baseURL, pages)).toEqual([]);
  });

  test("has no value that Hugo blocked as unsafe", () => {
    expect(pagesWithBlockedValues(pages)).toEqual([]);
  });

  test("uses each ID once per page", () => {
    expect(duplicateIds(pages)).toEqual([]);
  });

  test("hides the right pages from search engines", () => {
    expect(pagesHiddenFromSearchEngines(pages)).toEqual([...pages.keys()].filter(isHidden));
  });

  test("lets crawlers read every page", async () => {
    const robots = await Bun.file(join(site.root, "robots.txt")).text();
    expect(robots).toContain("Allow: /\n");
    expect(robots).not.toContain("Disallow");
  });
});
