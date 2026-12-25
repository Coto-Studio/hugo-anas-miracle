import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { buildSite } from "./built-site.js";

const INDEX_PATH = "/_search/";
const BATCH_SIZE = 10;
const OWN_HOST_ONLY = "default-src 'self' 'unsafe-inline' data:";
const PUPUSAS = [
  "/blog/2010/12/31/return-to-el-salvador-photo-essay/",
  "/blog/2010/12/29/return-to-el-salvador-the-escobars/",
  "/blog/2010/08/16/the-last-time-i-saw-her-remember-my-grandmother-mama-chila/",
];
const READ_PAGE = `(() => {
  const main = document.querySelector("main");
  const visible = [...main.querySelectorAll("h1, .search-message p")].filter((element) => element.checkVisibility());
  return {
    status: main.querySelector("[role=status]").textContent,
    addresses: [...main.querySelectorAll("article.entry .entry-title a")].map((link) => link.getAttribute("href")),
    dates: [...main.querySelectorAll("article.entry .entry-header time")].map((time) => time.dateTime),
    text: visible.map((element) => element.textContent),
    boxes: [...document.querySelectorAll("input[name=q]")].map((input) => input.value),
    hasMore: !main.querySelector("button").hidden,
    injected: document.querySelectorAll("b, main img").length,
    outside: performance.getEntriesByType("resource")
      .map((entry) => entry.name)
      .filter((name) => new URL(name).origin !== location.origin),
  };
})()`;

let site;
let server;
let otherHost;
let view;
let isViewBusy = false;
const askedOfOtherHost = [];
let isIndexServed = true;

function canaryFile(pathname) {
  const files = {
    "/canary.html": ["text/html", `<link rel="stylesheet" href="/canary.css"><img src="${otherHost.url}html.png">`],
    "/canary.css": ["text/css", `body { background-image: url(${otherHost.url}css.png) }`],
  };
  if (!Object.hasOwn(files, pathname)) return null;
  const [type, body] = files[pathname];
  return new Response(body, { headers: { "content-type": type } });
}

function serveFile(request) {
  const { pathname } = new URL(request.url);
  if (pathname.startsWith(INDEX_PATH) && !isIndexServed) return new Response(null, { status: 404 });
  const path = join(site.root, decodeURIComponent(pathname));
  const file = existsSync(path) && statSync(path).isDirectory() ? join(path, "index.html") : path;
  return existsSync(file) ? new Response(Bun.file(file)) : new Response(null, { status: 404 });
}

function serveOwnHostOnly(request) {
  const response = canaryFile(new URL(request.url).pathname) ?? serveFile(request);
  response.headers.set("content-security-policy", OWN_HOST_ONLY);
  return response;
}

async function useView(action) {
  if (isViewBusy) {
    view.close();
    view = null;
  }
  view ??= new Bun.WebView({ width: 1280, height: 900 });
  isViewBusy = true;
  const result = await action();
  isViewBusy = false;
  return result;
}

async function open(address) {
  const page = await useView(async () => {
    await view.navigate(new URL(address, server.url).href);
    await view.evaluate(`new Promise((resolve) => {
      const check = () => {
        const isAnswered = document.querySelector("main [role=status]").textContent !== "";
        const hasMessage = document.querySelector(".search-message:not([hidden])");
        if (isAnswered || hasMessage) resolve(true);
        else setTimeout(check, 10);
      };
      check();
    })`);
    return view.evaluate(READ_PAGE);
  });
  expect(page.outside).toEqual([]);
  return page;
}

const ask = (query) => open(`/search/?q=${encodeURIComponent(query)}`);

beforeAll(async () => {
  site = await buildSite("dev");
  server = Bun.serve({ port: 0, fetch: serveOwnHostOnly });
  otherHost = Bun.serve({
    port: 0,
    fetch: (request) => {
      askedOfOtherHost.push(new URL(request.url).pathname);
      return new Response(null, { status: 404 });
    },
  });
});

beforeEach(() => {
  isIndexServed = true;
});

afterAll(async () => {
  view?.close();
  await server?.stop(true);
  await otherHost?.stop(true);
  await site?.remove();
});

describe("search page", () => {
  test("lists the posts with the word, newest first", async () => {
    const page = await ask("pupusas");
    expect(page.addresses).toEqual(PUPUSAS);
    expect(page.status).toBe("3 results");
    expect(page.text).toContain("Search Results for: pupusas");
    expect(page.boxes.every((value) => value === "pupusas")).toBe(true);
    expect(page.hasMore).toBe(false);
  });

  test("ignores accents, capitals and hyphens", async () => {
    const plain = await ask("pro busqueda");
    const accented = await ask("PRO-BÚSQUEDA");
    expect(plain.addresses.length).toBeGreaterThan(0);
    expect(accented.addresses).toEqual(plain.addresses);
  });

  test("finds a tag and a page", async () => {
    expect((await ask("chila guerrilla")).addresses).toContain("/about-us/");
    expect((await ask("140conf")).addresses.length).toBeGreaterThan(0);
  });

  test("shows ten results, then more until all are there", async () => {
    let page = await ask("family");
    const total = Number.parseInt(page.status, 10);
    expect(total).toBeGreaterThan(BATCH_SIZE);
    expect(page.addresses).toHaveLength(BATCH_SIZE);
    while (page.hasMore) {
      page = await useView(async () => {
        await view.scrollTo("#search-more");
        await view.click("#search-more");
        return view.evaluate(READ_PAGE);
      });
    }
    expect(new Set(page.addresses).size).toBe(total);
    expect(page.dates).toEqual(page.dates.toSorted((a, b) => Date.parse(b) - Date.parse(a)));
  });

  test.each(["zzzqqq", "pupusas zzzqqq", "pupusaz", "%", "<img src=x onerror=alert(1)>", "pupusas ".repeat(500) + "z".repeat(3000)])(
    "says that nothing was found: %#",
    async (query) => {
      const page = await ask(query);
      expect(page.addresses).toEqual([]);
      expect(page.status).toBe("0 results");
      expect(page.injected).toBe(0);
      expect(page.text).toEqual([
        "Nothing Found",
        "Sorry, but nothing matched your search criteria. Please try again with some different keywords.",
      ]);
      expect(page.boxes.every((value) => value === query.trim())).toBe(true);
    },
  );

  test.each(["pupusas <b>", '"pupusas"', "pupusas %", "pupusas ".repeat(1000)])(
    "shows odd and long searches as text: %#",
    async (query) => {
      const page = await ask(query);
      expect(page.text).toContain(`Search Results for: ${query.trim()}`);
      expect(page.injected).toBe(0);
    },
  );

  test.each(["/search/", "/search/?q=", "/search/?q=%20"])("asks for words at %s", async (address) => {
    const page = await open(address);
    expect(page.addresses).toEqual([]);
    expect(page.status).toBe("");
    expect(page.text[0]).toBe("Search");
  });

  test("says so when the index cannot be loaded", async () => {
    isIndexServed = false;
    const page = await ask("pupusas");
    expect(page.text[0]).toBe("Search Is Not Working");
  });
});

describe("test server", () => {
  test("keeps a page from requesting anything from another host", async () => {
    const background = await useView(async () => {
      await view.navigate(new URL("/canary.html", server.url).href);
      return view.evaluate("getComputedStyle(document.body).backgroundImage");
    });
    expect(background).toContain("css.png");
    expect(askedOfOtherHost).toEqual([]);
  });
});

describe("search index", () => {
  const readFile = (path) => Bun.file(join(site.root, path)).text();

  test("has the same pages as the search page", async () => {
    const { pages } = JSON.parse(await readFile("_search/meta.json"));
    const entries = [...(await readFile("search/index.html")).matchAll(/entry-title><a href=(\S+)/g)];
    expect(pages.map(([address]) => address).sort()).toEqual(entries.map(([, address]) => address).sort());
  });

  test("has no lists, redirects or search page", async () => {
    const { pages } = JSON.parse(await readFile("_search/meta.json"));
    const addresses = pages.map(([address]) => address);
    expect(addresses.filter((address) => /^\/(search|blog(?!\/\d{4}\/\d\d\/\d\d\/.))/.test(address))).toEqual([]);
    expect(addresses).not.toContain("/the-story/archives/");
  });

  test("is loaded by the search page only", async () => {
    const files = [...new Bun.Glob("**/*.html").scanSync(site.root)];
    const pages = await Promise.all(files.map(async (file) => [file, await readFile(file)]));
    const loading = pages.filter(([, html]) => /_search\/|\/js\/search/.test(html)).map(([file]) => file);
    expect(loading).toEqual([join("search", "index.html")]);
  });

  test("is hidden from search engines", async () => {
    expect(await readFile("sitemap.xml")).not.toContain("/search/");
    expect(await readFile("search/index.html")).toContain('<meta name=robots content="noindex">');
  });
});
