ARG VERSATILES_VERSION=v5.17.0
ARG STYLE_VERSION=9.1.3
ARG FONTS_VERSION=v3.2.0
ARG LANGUAGES=en,fr,af,ar,bg,bn,ca,cs,da,de,el,es,et,fa,fi,hi,hr,hu,it,ja,kn,ko,lt,lv,ml,mr,nl,no,pa,pl,pt,ro,ru,sk,sl,sr,sv,sw,ta,te,th,tr,uk,ur,uz,vi,zh

#### generate and compress styles
FROM node:22-alpine AS styles
ARG STYLE_VERSION
ARG LANGUAGES
WORKDIR /build
RUN npm install --no-save --omit=dev @versatiles/style@${STYLE_VERSION}
COPY build-styles.mjs .
RUN LANGUAGES=${LANGUAGES} node build-styles.mjs /out/styles /out/lists
RUN apk add --no-cache xz && tar -cJf /out/styles.tar.xz -C /out styles

#### download assets: glyphs and sprites
FROM alpine:3 AS assets
ARG STYLE_VERSION
ARG FONTS_VERSION
RUN apk add --no-cache curl \
 && mkdir -p /out/glyphs /out/sprites \
 && curl -fsSL "https://github.com/versatiles-org/versatiles-style/releases/download/v${STYLE_VERSION}/sprites.tar.gz" | tar -xz -C /out/sprites \
 && curl -fsSL "https://github.com/versatiles-org/versatiles-fonts/releases/download/${FONTS_VERSION}/noto_sans.tar.gz" | tar -xz -C /out/glyphs

#### build server image
FROM versatiles/versatiles:${VERSATILES_VERSION}
RUN apk add --no-cache sed
COPY --from=styles /out/styles.tar.xz /app/styles.tar.xz
COPY --from=styles /out/lists /app/lists
COPY --from=assets /out /app/assets
COPY entrypoint.sh /app/entrypoint.sh
# run as an unprivileged user: it only needs to read /app and mounted data files, and write /tmp
RUN addgroup -S -g 10001 map && adduser -S -D -H -u 10001 -G map -s /sbin/nologin map
USER map
EXPOSE 8080
ENTRYPOINT ["/sbin/tini", "--", "/bin/sh", "/app/entrypoint.sh"]
