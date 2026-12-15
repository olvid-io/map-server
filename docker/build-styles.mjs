// Builds MapLibre style files with @versatiles/style npm package.
//
// Output a flat set of json style files to allow the Olvid's [LANG] placeholder mechanism (colorful[LANG].json -> colorful_fr.json):
//   <out>/<style>.json          international (each feature's local name)
//   <out>/<style>_<lang>.json   localized labels
//   <lists>/<group>.json        styles.json entries, one file per group of styles that need the
//                               same tiles; entrypoint.sh joins the groups whose tiles are served
//
// Styles use https://tiles.versatiles.org as host; entrypoint.sh swaps it
// for SERVER_PUBLIC_URL when the container starts.
import { mkdirSync, writeFileSync } from 'node:fs';
import { osm, satellite } from '@versatiles/style';

const outDir = process.argv[2] ?? './styles';
const listDir = process.argv[3] ?? './lists';
const languages = (process.env.LANGUAGES ?? 'en,fr').split(',').map((l) => l.trim()).filter(Boolean);

// package all themes (versatiles native themes, and look alike themes)
const themes = osm.palettes;

// TileJSON of each tile source, written by entrypoint.sh at startup
const urls = {
	base: 'https://tiles.versatiles.org',
	osm: '/tilejson/osm-vector.json',
	satellite: '/tilejson/satellite-raster.json',
	elevation: '/tilejson/elevation-raster.json',
};
// kept out of `urls`: satellite() rejects unknown url keys
const landcover = '/tilejson/landcover-vector.json';
const terrain = { terrain: true, hillshade: true };

mkdirSync(outDir, { recursive: true });
mkdirSync(listDir, { recursive: true });

const write = (name, style) => {
	writeFileSync(`${outDir}/${name}.json`, JSON.stringify(style));
	console.log(`built ${name}.json`);
};

for (const lang of [undefined, ...languages]) {
	const suffix = lang ? `_${lang}` : '';
	const text = lang ? { language: lang } : undefined;

	for (const theme of themes) {
		write(`${theme}${suffix}`, osm({ theme, text, urls: { base: urls.base, osm: urls.osm, elevation: urls.elevation } }));
		// Same theme with ESA WorldCover land cover drawn under OSM
		write(`${theme}-landcover${suffix}`, osm({ theme, text, urls: { base: urls.base, osm: urls.osm, elevation: urls.elevation, landcover }, features: { landcover: true } }));
	}

	// Satellite imagery with the OSM roads/labels overlay; the terrain variant also needs elevation tiles.
	const osmOverlay = text ? { text } : undefined;
	write(`satellite${suffix}`, satellite({ osmOverlay, urls }));
	write(`satellite-terrain${suffix}`, satellite({ osmOverlay, urls, features: terrain }));
}

// Bare imagery, for servers without OSM tiles: no labels, so no language variants.
write('satellite-nolabel', satellite({ osmOverlay: false, urls }));
write('satellite-terrain-nolabel', satellite({ osmOverlay: false, urls, features: terrain }));

// ── styles.json (Olvid style picker) ─────────────────────────────────────────
const label = (id) => id.replace(/-dark$/, ' dark').replace(/^./, (c) => c.toUpperCase()); // "protocol-dark" → "Protocol dark"
const writeList = (group, entries) => {
	const list = entries.map(([id, file = `${id}[LANG]`]) => ({ id, url: `${urls.base}/${file}.json`, "name": {"en": label(id), "fr": label(id)} }));
	writeFileSync(`${listDir}/${group}.json`, JSON.stringify(list).slice(1, -1));
};
writeList('osm', themes.map((theme) => [theme]));
writeList('osm-landcover', themes.map((theme) => [theme, `${theme}-landcover[LANG]`]));
writeList('satellite', [['satellite']]);
writeList('satellite-terrain', [['satellite-terrain']]);
// Same ids as above, so a user's choice survives OSM tiles being added or removed.
writeList('satellite-nolabel', [['satellite', 'satellite-nolabel']]);
writeList('satellite-terrain-nolabel', [['satellite-terrain', 'satellite-terrain-nolabel']]);
