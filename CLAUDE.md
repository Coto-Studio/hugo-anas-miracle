# CLAUDE.md

The Hugo site for anasmiracle.com, a family blog kept as an archive. No new posts are expected.

@README.md

## Rules

- Run `bun run check` before every commit.
- Hugo is fixed to one version. If the local one differs, do not loosen `config/_default/module.toml`: build and serve with Hugo's own image, as in the README. Change the version only as a deliberate upgrade.
- Every local Docker command names its context: `docker --context orbstack ...`.
- Never open or commit `docker-stack-op.yaml`: it holds secrets. Edit the `.tpl`.
- Keep the Dockerfile's first line in the form `FROM ghcr.io/gohugoio/hugo:v<version> AS build`. The deploy check reads the Hugo version from it.
