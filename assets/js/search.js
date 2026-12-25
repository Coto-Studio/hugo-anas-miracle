const BATCH_SIZE = 10;

const query = (new URLSearchParams(location.search).get("q") ?? "").trim();
const heading = document.getElementById("search-heading");
const count = document.getElementById("search-count");
const results = document.getElementById("search-results");
const moreButton = document.getElementById("search-more");

async function findAddresses(clientAddress) {
  const { createSearch } = await import(clientAddress);
  const indexedWords = [];
  const fetchJSON = async (file) => {
    const response = await fetch(new URL(file, new URL(clientAddress, location.href)));
    if (!response.ok) throw new Error(`${file}: ${response.status}`);
    const data = await response.json();
    if (data.w) indexedWords.push(...data.w);
    return data;
  };
  const client = createSearch({ fetchJSON });
  const { results: matches } = await client.search(query, { limit: Infinity });
  const isIndexed = (word) => indexedWords.some((indexed) => indexed.startsWith(word));
  return client.tokenize(query).every(isIndexed) ? matches.map((match) => match.pageUrl) : [];
}

function entriesFor(addresses) {
  const entries = document.getElementById("search-entries").content.querySelectorAll("article");
  return [...entries].filter((entry) => {
    const address = entry.querySelector(".entry-title a").getAttribute("href");
    return addresses.includes(address);
  });
}

function showMessage(id) {
  heading.hidden = true;
  document.getElementById(id).hidden = false;
}

function showEntries(entries) {
  let shown = 0;
  const showBatch = () => {
    results.append(...entries.slice(shown, shown + BATCH_SIZE));
    shown += BATCH_SIZE;
    moreButton.hidden = shown >= entries.length;
  };
  moreButton.addEventListener("click", () => {
    const firstNew = entries[shown];
    showBatch();
    firstNew.querySelector(".entry-title a").focus();
  });
  showBatch();
}

async function search() {
  document.title = `${query} | ${document.title}`;
  heading.querySelector("span").textContent = query;
  heading.hidden = false;
  for (const input of document.querySelectorAll("input[name=q]")) input.value = query;

  const entries = entriesFor(await findAddresses(results.dataset.client));
  if (entries.length === 0) {
    count.classList.add("visually-hidden");
    showMessage("search-nothing");
  } else {
    showEntries(entries);
  }
  count.textContent = entries.length === 1 ? "1 result" : `${entries.length} results`;
}

if (query === "") {
  showMessage("search-start");
} else {
  search().catch((error) => {
    console.error(error);
    showMessage("search-failed");
  });
}
