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

// Style name -> palette. The five upstream palettes, light and dark (what upstream publishes)
const palettes = ['colorful', 'natural', 'muted', 'gray', 'toner'];
const themes = palettes.flatMap((p) => [p, `${p}-dark`]);

// TileJSON of each tile source, written by entrypoint.sh at startup
const urls = {
	base: 'https://tiles.versatiles.org',
	osm: '/tilejson/osm-vector.json',
	satellite: '/tilejson/satellite-raster.json',
	elevation: '/tilejson/elevation-raster.json',
};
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
// The Android app replaces [LANG] with _fr, _en... or nothing.
const osmList = [
	['colorful', 'Colorful', 'Coloré'],
	['muted', 'Muted', 'Douceur'],
	['gray', 'Gray', 'Gris'],
	['natural', 'Natural', 'Naturel'],
	['toner', 'Toner', 'Encre'],
	['colorful-dark', 'Colorful Dark', 'Coloré Sombre'],
	['muted-dark', 'Muted Dark', 'Douceur Sombre'],
	['gray-dark', 'Gray Dark', 'Gris Sombre'],
	['natural-dark', 'Natural Dark', 'Naturel Sombre'],
	['toner-dark', 'Toner Dark', 'Encre Sombre'],
];
const satelliteName = ['Satellite', 'Satellite'];
const terrainName = ['Satellite terrain', 'Satellite relief'];

// Written without the surrounding [ ], so entrypoint.sh can join groups with a comma.
const writeList = (group, entries) => {
	const list = entries.map(([id, en, fr, file = `${id}[LANG]`]) => ({
		id,
		name: { en, fr },
		url: `${urls.base}/${file}.json`,
	}));
	writeFileSync(`${listDir}/${group}.json`, JSON.stringify(list).slice(1, -1));
};
writeList('osm', osmList);
writeList('satellite', [['satellite', ...satelliteName]]);
writeList('satellite-terrain', [['satellite-terrain', ...terrainName]]);
// Same ids as above, so a user's choice survives OSM tiles being added or removed.
writeList('satellite-nolabel', [['satellite', ...satelliteName, 'satellite-nolabel']]);
writeList('satellite-terrain-nolabel', [['satellite-terrain', ...terrainName, 'satellite-terrain-nolabel']]);
