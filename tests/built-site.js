import { existsSync, statSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const PROJECT_ROOT = resolve(import.meta.dir, "..");
const BLOCKED_VALUE = "zgotmplz";
const INDEX_FILES = ["index.html", "index.xml"];
const LINK_ATTRIBUTES = {
  "a[href]": "href",
  "link[href]": "href",
  "script[src]": "src",
  "img[src]": "src",
  "option[value]": "value",
};

export async function buildSite(environment) {
  const root = await mkdtemp(join(tmpdir(), `hugo-${environment}-`));
  const { exitCode, stdout, stderr } = Bun.spawnSync(
    ["hugo", "--minify", "--panicOnWarning", "--environment", environment, "--destination", root],
    { cwd: PROJECT_ROOT },
  );
  const remove = () => rm(root, { recursive: true });
  if (exitCode !== 0) {
    await remove();
    throw new Error(`hugo build failed for ${environment}:\n${stdout}${stderr}`);
  }
  return { root, remove };
}

async function readPage(path) {
  const links = [];
  const ids = [];
  let isHidden = false;
  const rewriter = new HTMLRewriter()
    .on("[id]", {
      element: (element) => void ids.push(element.getAttribute("id")),
    })
    .on('meta[name="robots"][content="noindex"]', {
      element: () => {
        isHidden = true;
      },
    });
  for (const [selector, attribute] of Object.entries(LINK_ATTRIBUTES)) {
    rewriter.on(selector, {
      element: (element) => void links.push(element.getAttribute(attribute)),
    });
  }
  const html = rewriter.transform(await Bun.file(path).text());
  return { links, ids, isHidden, hasBlockedValue: html.toLowerCase().includes(BLOCKED_VALUE) };
}

export async function readPages(root) {
  const pages = new Map();
  for (const file of new Bun.Glob("**/*.html").scanSync(root)) {
    pages.set(file, await readPage(join(root, file)));
  }
  return pages;
}

function publishedFile(root, pathname) {
  const path = decodeURIComponent(pathname).slice(1);
  const candidates = [path, ...INDEX_FILES.map((index) => join(path, index))];
  return candidates.find((file) => existsSync(join(root, file)) && statSync(join(root, file)).isFile());
}

function resolves(url, root, pages) {
  const file = publishedFile(root, url.pathname);
  if (!file) return false;
  const anchor = decodeURIComponent(url.hash.slice(1));
  return anchor === "" || !pages.has(file) || pages.get(file).ids.includes(anchor);
}

export function brokenLinks(root, baseURL, pages) {
  const siteOrigin = new URL(baseURL).origin;
  const broken = new Set();
  for (const [file, { links }] of pages) {
    const pageURL = new URL(file.replace(/index\.html$/, ""), baseURL);
    for (const link of links) {
      const url = URL.parse(link, pageURL);
      if (url && (url.origin !== siteOrigin || resolves(url, root, pages))) continue;
      broken.add(`${file} -> ${link}`);
    }
  }
  return [...broken].sort();
}

export function pagesWithBlockedValues(pages) {
  return [...pages].filter(([, { hasBlockedValue }]) => hasBlockedValue).map(([file]) => file);
}

export function pagesHiddenFromSearchEngines(pages) {
  return [...pages].filter(([, { isHidden }]) => isHidden).map(([file]) => file);
}

export function duplicateIds(pages) {
  return [...pages].flatMap(([file, { ids }]) => {
    const repeated = ids.filter((id, index) => ids.indexOf(id) !== index);
    return [...new Set(repeated)].map((id) => `${file} #${id}`);
  });
}
