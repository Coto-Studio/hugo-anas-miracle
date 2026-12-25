# hugo-anas-miracle

The Hugo site for anasmiracle.com.

```bash
hugo server --environment dev
hugo --minify --environment main
bun run check
```

`bun run check` builds the site with the `main` and `dev` settings and fails on a warning, a broken link inside the site, an ID used twice on a page, or a search that does not give the right answer. Run it before every commit. It needs Bun 1.5+ and the Hugo version in `config/_default/module.toml`. The search tests open a browser through Bun: the system's own on a Mac, an installed Chrome elsewhere.

- `adapters/` makes pages that have no file in `content/`: a page for every month with posts, taken from the dates in the folder names of `content/blog/`, and a redirect for every line of `data/redirects.yaml`.
- `/feed/httpd.conf` is part of the built site. It makes the web server answer `/feed/` with `index.xml`.
- A page shows its comments when there is a `comments.yaml` beside it.
- Content is Markdown. What Markdown cannot say is a shortcode in `layouts/_shortcodes/`, or a class written under a paragraph or after a heading, such as `{.indented}`.
- A picture, video or new-window link on a line of its own, with a blank line before and after, gets a paragraph around it.
- The search page uses [Hugo's own search](https://gohugo.io/configuration/search/), which is experimental. That is why `config/_default/module.toml` allows one Hugo version and every build stops on another. To move to a new one, change `min` and `max` there, run the gate, and read what changed in the search.
- `/search/` holds an entry for every post and page in a `<template>`, newest first and pages without a date last. `assets/js/search.js` asks the index which of them match and shows those.
- A search word matches words that start with it. Hugo's guesses at misspelled words are left out: `assets/js/search.js` checks every word against the index.
- Redirects have a made-up path that starts with `redirect-`, so that `config/_default/search.toml` can keep them out of the index.
