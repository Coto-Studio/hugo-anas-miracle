# hugo-anas-miracle

The Hugo site for anasmiracle.com, the family blog of Ana's Miracle. It is an archive: no new posts are expected, and comments are closed.

## Build, check, run

```bash
hugo server --environment dev
hugo --minify --panicOnWarning --environment main
bun run check
```

`bun run check` builds the site with the `main` and `dev` settings and fails on a warning, a broken link inside the site, an ID used twice on a page, or a search that does not give the right answer. Run it before every commit. It needs Bun 1.5+ and the latest Hugo. The search tests open a browser through Bun: the system's own on a Mac, an installed Chrome elsewhere. Their server stops pages from loading anything from another host, so the gate does not use the network.

To run the site as it is served:

```bash
docker --context orbstack build -t hugo-anas-miracle .
docker --context orbstack run --rm -p 127.0.0.1:3000:3000 hugo-anas-miracle
```

`--build-arg ENVIRONMENT=dev` builds with the `dev` settings. The analytics script belongs to the `main` settings only.

The `dev` settings build a full copy of the site for `beta.anasmiracle.com`. `noindex` in `config/dev/params.toml` puts `<meta name="robots" content="noindex">` on every page of it, redirect pages included. `robots.txt` still allows crawling, or a crawler would never see the tag. In the `main` build only `/search/` carries it.

## The Hugo version

The site builds with the latest Hugo. The `Dockerfile` takes `hugo:latest`, and the check before a deploy installs the version that this image holds. `min` in `config/_default/module.toml` is the oldest version that the site was tested with, and a build with `--panicOnWarning` stops on an older one.

The search page uses [Hugo's own search](https://gohugo.io/configuration/search/), which is experimental and can change with any release. The check tests it, so a release that breaks it stops the deploy, and the site that is up stays as it is. Then read what changed in Hugo's search and fix the site.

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

A push to `main` or `dev` runs `.github/workflows/cs-hugo-build-and-deploy.yaml`: the gate, then the image, then the stack in `docker-stack-op.yaml.tpl`. The `main` service answers `anasmiracle.com` and sends `www.anasmiracle.com` to it. The `dev` service answers `beta.anasmiracle.com`. The `proxy` service answers `static.anasmiracle.com`: it serves the pictures from the Backblaze B2 bucket and keeps a copy of them for an hour.

The workflow and the template take these from GitHub and 1Password:

- Repository variable: `ITEM_ID`. It is the only one to set on this repository.
- Set for the whole `Coto-Studio` organisation: the secret `OP_SERVICE_ACCOUNT_TOKEN`, and the variables `WORKFLOWS_OP_REF`, `CLIENTS_VAULT_ID`, `TS_OAUTH_CLIENT_ID_OP_REF`, `TS_OAUTH_SECRET_OP_REF`, `PUSHOVER_USER_KEY_OP_REF`, `PUSHOVER_API_TOKEN_GITHUB_OP_REF`
- Fields of the 1Password item: `deploy/image`, `deploy/stack`, `deploy/service`, `deploy/port` (3000), `deploy/host`, `deploy/user`, `domain/main` (`anasmiracle.com`), `domain/dev` (`beta.anasmiracle.com`), `storage/domain` (`static.anasmiracle.com`), `storage/bucket`, `storage/region`, `storage/accessKeyId`, `storage/secretAccessKey`

The rendered `docker-stack-op.yaml` holds secrets and is never committed.
