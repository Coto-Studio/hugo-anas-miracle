import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import dev from "../config/dev/hugo.toml";
import main from "../config/main/hugo.toml";
import { brokenLinks, buildSite, duplicateIds, pagesWithBlockedValues, readPages } from "./built-site.js";

describe.each([
  ["main", main.baseURL],
  ["dev", dev.baseURL],
])("%s site", (environment, baseURL) => {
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
});
