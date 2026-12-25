# hugo-anas-miracle

The Hugo site for anasmiracle.com.

```bash
hugo server --environment dev
hugo --minify --environment main
bun run check
```

`bun run check` builds the site with the `main` and `dev` settings and fails on a warning, a broken link inside the site, or an ID used twice on a page. Run it before every commit. It needs Bun 1.5+ and Hugo 0.172.4.

- `adapters/` makes pages that have no file in `content/`: a page for every month with posts, taken from the dates in the folder names of `content/blog/`, and a redirect for every line of `data/redirects.yaml`.
- `/feed/httpd.conf` is part of the built site. It makes the web server answer `/feed/` with `index.xml`.
- A page shows its comments when there is a `comments.yaml` beside it.
- Content is Markdown. What Markdown cannot say is a shortcode in `layouts/_shortcodes/`, or a class written under a paragraph or after a heading, such as `{.indented}`.
- A picture, video or new-window link on a line of its own, with a blank line before and after, gets a paragraph around it.
