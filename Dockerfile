FROM ghcr.io/gohugoio/hugo:v0.172.4 AS build

ARG ENVIRONMENT=main

ADD --chown=hugo:hugo . .

RUN hugo --minify --environment $ENVIRONMENT && \
    find public -type f \( -name '*.html' -o -name '*.xml' -o -name '*.css' -o -name '*.js' -o -name '*.json' -o -name '*.txt' \) -exec gzip -9 -k {} +

FROM lipanski/docker-static-website:2.6.0

LABEL org.opencontainers.image.source="https://github.com/Coto-Studio/hugo-anas-miracle.git"

ADD httpd.conf .

COPY --from=build /project/public .

CMD ["/busybox-httpd", "-f", "-v", "-p", "3000", "-c", "/home/static/httpd.conf"]
