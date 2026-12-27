# CLAUDE.md

The Hugo site for anasmiracle.com, a family blog kept as an archive. No new posts are expected.

@README.md

## Rules

- Run `bun run check` before every commit.
- Hugo runs on its latest release. If a new one breaks the build, fix the site; do not pin a version.
- Every local Docker command names its context: `docker --context orbstack ...`.
- Never open or commit `docker-stack-op.yaml`: it holds secrets. Edit the `.tpl`.
- Keep the Dockerfile's first line in the form `FROM ghcr.io/gohugoio/hugo:latest AS build`. The deploy check installs the Hugo that this image holds.
