#!/bin/sh

set -eu

# SERVER_PUBLIC_URL is mandatory to edit style files
: "${SERVER_PUBLIC_URL:?SERVER_PUBLIC_URL must be set (ex: https://map.example.org)}"
url=$(printf '%s' "${SERVER_PUBLIC_URL%/}" | sed 's/[#&\\]/\\&/g')

# Edit style files to replace default url with SERVER_PUBLIC_URL
rm -rf /tmp/styles
mkdir -p /tmp/styles
rewrite() { sed "s#https://tiles\.versatiles\.org#${url}#g"; }
for f in /app/styles/*.json ; do
  rewrite < "$f" > "/tmp/styles/${f##*/}"
done

# DATA_FILES may hold "[name]path" entries: don't let the shell glob them
set -f

# Run versatiles server briefly on a local port, to check served sources
/app/versatiles serve -q -i 127.0.0.1 -p 8079 ${DATA_FILES:-} &
pid=$!
until wget -q -O /tmp/index.json http://127.0.0.1:8079/tiles/index.json 2>/dev/null; do
  kill -0 "$pid" 2>/dev/null || { echo "versatiles failed to start, check DATA_FILES" >&2; exit 1; }
  sleep 1
done
mkdir -p /tmp/styles/tilejson
served=" $(tr -d '[]"' < /tmp/index.json | tr , ' ') "
for name in $served; do
  wget -q -O - "http://127.0.0.1:8079/tiles/$name/tiles.json" | sed "s#\"/tiles/#\"${url}/tiles/#g" > "/tmp/styles/tilejson/$name.json"
done
kill "$pid"
wait "$pid" || true
echo "Tile sources: $served"

# build styles.json file, it lists only styles whose tiles are served, unless one is mounted at /app/styles/styles.json
if [ ! -f /tmp/styles/styles.json ]; then
  has() { case "$served" in *" $1 "*) ;; *) return 1 ;; esac; }
  entries=
  add() { entries="${entries:+$entries,}$(cat "/app/lists/$1.json")"; }
  nolabel=-nolabel
  if has osm-vector; then
    nolabel=
    if has landcover-vector; then add osm-landcover; else add osm; fi
  fi
  has satellite-raster && add "satellite$nolabel"
  has satellite-raster && has elevation-raster && add "satellite-terrain$nolabel"
  printf '[%s]' "$entries" | rewrite > /tmp/styles/styles.json
fi

# start versatiles server
exec /app/versatiles serve \
  --static /tmp/styles \
  --static "[/assets]/app/assets" \
  ${DATA_FILES:-} \
  "$@"
