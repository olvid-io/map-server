# Environment variable
## Mandatory variables
- *SERVER_PUBLIC_URL*: the url to access your map server (ex: https://map.example.org)

- *DATA_FILES*: a space separated list of file path or url to versatiles files to serve. (ex: /data/osm-vector.versatiles https://s3.example.org/satellite-raster.versatiles)

## Tile file names
Styles expect tile sources named as on [tiles.versatiles.org](https://tiles.versatiles.org):

| Name               | Content                    | Needed by                                   |
|--------------------|----------------------------|---------------------------------------------|
| `osm-vector`       | OpenStreetMap vector tiles | OSM styles, labels on satellite styles      |
| `satellite-raster` | satellite imagery          | satellite styles                            |
| `elevation-raster` | elevation data             | satellite-terrain (with `satellite-raster`) |
| `landcover-vector` | land cover (optional)      | `-landcover` variants of OSM styles (with `osm-vector`) |

A source is named after its file name without extension: `/data/osm-vector.versatiles` is served as `osm-vector`.
If your file has another name, prefix it with the name in brackets: `[osm-vector]/data/osm.versatiles`.

The container runs as an unprivileged user (uid 10001): local data files must be readable by it (eg: `chmod o+r`).

## Extra arguments
Container arguments are passed to `versatiles serve` (see `versatiles serve --help`). For example `--static /static` serves the static files mounted in `/static`.

# Styles
Styles are built with [@versatiles/style](https://github.com/versatiles-org/versatiles-style) package and exposed at `SERVER_PUBLIC_URL/<style>.json`:
- OSM styles: colorful, natural, muted, gray, toner and their `-dark` variants
- OSM styles with land cover: `<style>-landcover` (eg: `colorful-landcover`), drawing ESA WorldCover land cover under OSM data. When `landcover-vector` is served, `/styles.json` uses them in place of the plain OSM styles, under the same ids.
- Satellite styles: satellite and satellite-terrain, with OSM labels. satellite-nolabel and satellite-terrain-nolabel are used when no OSM tiles are served.
- Other available styles: positrino, fnord, protocol, protostar, protozoa, classic, googol, freedom, macbob, mactaylor and bingo.

Each style exists with labels in local language (`colorful.json`) and in each built language (`colorful_fr.json`, `colorful_en.json`, ...).

Glyphs and sprites are bundled in the image and served under `/assets`, the server makes no request to external services.

## Multi-style Olvid JSON file
`/styles.json` is generated at startup and only lists styles whose tiles are served.

To use your own list, mount it as `/app/styles/styles.json`. It is served as is, except `https://tiles.versatiles.org` is replaced by SERVER_PUBLIC_URL.

# Build arguments
- *LANGUAGES*: comma separated list of label languages to build (default: `en,fr,af,ar,bg,bn,ca,cs,da,de,el,es,et,fa,fi,hi,hr,hu,it,ja,kn,ko,lt,lv,ml,mr,nl,no,pa,pl,pt,ro,ru,sk,sl,sr,sv,sw,ta,te,th,tr,uk,ur,uz,vi,zh`)
- *VERSATILES_VERSION*, *STYLE_VERSION*, *FONTS_VERSION*: pinned versions of the versatiles server image, of the @versatiles/style package and of versatiles fonts.
