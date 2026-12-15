#!/bin/sh

set -eu

# SERVER_PUBLIC_URL is mandatory to edit style files
: "${SERVER_PUBLIC_URL:?SERVER_PUBLIC_URL must be set (ex: https://map.example.org)}"
url=$(printf '%s' "${SERVER_PUBLIC_URL%/}" | sed 's/[#&\\]/\\&/g')

# Edit style files to replace default url with SERVER_PUBLIC_URL
rm -rf /tmp/styles
tar -xJf /app/styles.tar.xz -C /tmp
if [ -f /app/styles/styles.json ]; then cp /app/styles/styles.json /tmp/styles/; fi
pattern="s#https://tiles\.versatiles\.org#${url}#g"
sed -i "$pattern" /tmp/styles/*.json
rewrite() { sed "$pattern"; }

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
  if ! wget -q -O /tmp/tiles.json "http://127.0.0.1:8079/tiles/$name/tiles.json"; then
    echo "failed to read tile description of '$name', check DATA_FILES" >&2
    kill "$pid"
    exit 1
  fi
  sed "s#\"/tiles/#\"${url}/tiles/#g" < /tmp/tiles.json > "/tmp/styles/tilejson/$name.json"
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
  if [ -z "$entries" ]; then
    echo "no usable tiles: DATA_FILES must serve osm-vector and/or satellite-raster (served:$served)" >&2
    echo "name sources after the file name, or prefix them: [osm-vector]/data/osm.versatiles" >&2
    exit 1
  fi
  printf '[%s]' "$entries" | rewrite > /tmp/styles/styles.json
fi

# start versatiles server
exec /app/versatiles serve \
  --static /tmp/styles \
  --static "[/assets]/app/assets" \
  ${DATA_FILES:-} \
  "$@"
