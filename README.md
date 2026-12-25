# hugo-anas-miracle

The Hugo site for anasmiracle.com, the family blog of Ana's Miracle. It is an archive: no new posts are expected, and comments are closed.

## Build, check, run

```bash
hugo server --environment dev
hugo --minify --environment main
bun run check
```

`bun run check` builds the site with the `main` and `dev` settings and fails on a warning, a broken link inside the site, an ID used twice on a page, a search that does not give the right answer, or a `Dockerfile` whose Hugo differs from the one the site allows. Run it before every commit. It needs Bun 1.5+ and the Hugo version in `config/_default/module.toml`. The search tests open a browser through Bun: the system's own on a Mac, an installed Chrome elsewhere. Their server stops pages from loading anything from another host, so the gate does not use the network.

To run the site as it is served:

```bash
docker --context orbstack build -t hugo-anas-miracle .
docker --context orbstack run --rm -p 127.0.0.1:3000:3000 hugo-anas-miracle
```

`--build-arg ENVIRONMENT=dev` builds with the `dev` settings. The analytics script belongs to the `main` settings only.

The `dev` settings build a full copy of the site for `beta.anasmiracle.com`. `noindex` in `config/dev/params.toml` puts `<meta name="robots" content="noindex">` on every page of it, redirect pages included. `robots.txt` still allows crawling, or a crawler would never see the tag. In the `main` build only `/search/` carries it.

## The Hugo version

The search page uses [Hugo's own search](https://gohugo.io/configuration/search/), which is experimental, so `config/_default/module.toml` allows one Hugo version and every build stops on another.

If the local Hugo has moved on, use Hugo's own image at that version:

```bash
docker --context orbstack run --rm -p 127.0.0.1:1313:1313 -v "$PWD":/project --entrypoint hugo ghcr.io/gohugoio/hugo:v0.172.4 server --bind 0.0.0.0 --environment dev
```

`bun run check` needs a `hugo` of that version first on `PATH`, from [Hugo's releases](https://github.com/gohugoio/hugo/releases).

To move to a new version, change `min` and `max` in `config/_default/module.toml` and the tag in the `Dockerfile`, run the gate, and read what changed in the search.

## How it works

### Content

- Content is Markdown. A post is `content/blog/YYYY-MM-DD-name/index.md`. What Markdown cannot say is a shortcode in `layouts/_shortcodes/`, or a class written under a paragraph or after a heading, such as `{.indented}`.
- `adapters/` makes pages that have no file in `content/`: a page for every month with posts, taken from the folder names in `content/blog/`, and a redirect for every line of `data/redirects.yaml`.

### Comments

A page shows its comments when there is a `comments.yaml` beside it. Each has a name, date, picture and Markdown text, and may have `replies`. They are read only.

### Redirects

- A post or page lists its old addresses under `aliases` in its front matter.
- Other old addresses are `from: to` lines in `data/redirects.yaml`. They have a made-up path that starts with `redirect-`, so that `config/_default/search.toml` can keep them out of the index.
- Both are pages that send the browser on. The web server adds a missing final slash.

### Pictures and video

Pictures are not in this repository: they are served from `static.anasmiracle.com`. Posts place them with the `picture`, `captioned-picture` and `portrait` shortcodes, and video with `video`. A picture, video or new-window link on a line of its own, with a blank line before and after, gets a paragraph around it.

### Search

- `/search/` holds an entry for every post and page in a `<template>`, newest first and pages without a date last. `assets/js/search.js` asks the index in `/_search/` which of them match and shows those.
- A search word matches words that start with it. Hugo's guesses at misspelled words are left out: `assets/js/search.js` checks every word against the index.

## The web server

The image serves the built site with [docker-static-website](https://github.com/lipanski/docker-static-website), which is BusyBox httpd, on port 3000.

- `httpd.conf` names the page for a missing address and two content types.
- `/feed/httpd.conf`, part of the built site, answers `/feed/` with `index.xml` and labels it as RSS.
- The build writes a `.gz` beside each text file, and the server sends it to browsers that accept it. The 404 page is sent uncompressed.
- The image has no shell, so the stack has no healthcheck.

## Deploy

A push to `main` or `dev` runs `.github/workflows/cs-hugo-build-and-deploy.yaml`: the gate, then the image, then the stack in `docker-stack-op.yaml.tpl`. The stack holds the beta only: its one service, `dev`, answers `beta.anasmiracle.com`. A push to `main` builds an image and does not change `anasmiracle.com`.

Reverting the commit "Deploy the beta only" adds the `main` service, which takes `anasmiracle.com` and `www.anasmiracle.com` on the next push to either branch. The template is read from the branch that is pushed, so make the revert on both.

The workflow and the template take these from GitHub and 1Password:

- Repository variable: `ITEM_ID`. It is the only one to set on this repository.
- Set for the whole `Coto-Studio` organisation: the secret `OP_SERVICE_ACCOUNT_TOKEN`, and the variables `WORKFLOWS_OP_REF`, `CLIENTS_VAULT_ID`, `TS_OAUTH_CLIENT_ID_OP_REF`, `TS_OAUTH_SECRET_OP_REF`, `PUSHOVER_USER_KEY_OP_REF`, `PUSHOVER_API_TOKEN_GITHUB_OP_REF`
- Fields of the 1Password item: `deploy/image`, `deploy/stack`, `deploy/service`, `deploy/port` (3000), `deploy/host`, `deploy/user`, `domain/main` (`anasmiracle.com`, for the `main` service), `domain/dev` (`beta.anasmiracle.com`)

The rendered `docker-stack-op.yaml` holds secrets and is never committed.
