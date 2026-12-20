// Builds db/data/addresses/community-areas.csv: ELSTAT's 2021 community (κοινότητα) boundaries, for finding which
// settlement a map pin is in (location.service.js placeAt). One row per community: its 8-digit code (a settlement's
// 10-digit ELSTAT code starts with it), its bounding box, and its polygons as JSON ([polygon][ring][[lon, lat]]),
// simplified to 5 m. Git-ignored like the rest of the folder; loaded by `npm run db:addresses`.
// Source: LAU2021.shp from ELSTAT's digital cartographic data (see db/data/README.md), read with GDAL's ogr2ogr.
// Usage: node scripts/build-community-areas.js [path/to/LAU2021.shp]
import {readFile, readdir, writeFile, mkdir, mkdtemp, rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import process from 'node:process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const ELSTAT_DIR = fileURLToPath(new URL('../db/data/elstat/', import.meta.url));
// the zip's folder names vary (some come out in the wrong codepage), so look for the file by name
const elstatFiles = await readdir(ELSTAT_DIR, {recursive: true}).catch(() => []);
const LAU = process.argv[2] ?? join(ELSTAT_DIR, elstatFiles.find(f => f.endsWith('LAU2021.shp')) ?? 'LAU2021.shp');
const OUT_DIR = fileURLToPath(new URL('../db/data/addresses/', import.meta.url));
const SIMPLIFY = 5; // metres, in the source's GGRS87 / EPSG:2100

const work = await mkdtemp(join(tmpdir(), 'community-areas-'));
const geojson = join(work, 'lau.geojson');
execFileSync('ogr2ogr', ['-f', 'GeoJSON', '-t_srs', 'EPSG:4326', '-simplify', String(SIMPLIFY),
    '-lco', 'COORDINATE_PRECISION=6', '-select', 'KAL2022', geojson, LAU], {stdio: ['ignore', 'ignore', 'inherit']});
const features = JSON.parse(await readFile(geojson, 'utf8')).features;
await rm(work, {recursive: true});

// a community drawn as several features (islands) becomes one row
const communities = new Map();
let skipped = 0;
for (const f of features) {
    const code = f.properties.KAL2022;
    const polygons = f.geometry?.type === 'Polygon' ? [f.geometry.coordinates]
        : f.geometry?.type === 'MultiPolygon' ? f.geometry.coordinates : null;
    if (!/^\d{8}$/.test(code ?? '') || !polygons) {
        skipped++;
        continue;
    }
    if (!communities.has(code)) communities.set(code, []);
    communities.get(code).push(...polygons);
}

const csvField = v => /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v);
const rows = ['community_code,min_lat,min_lon,max_lat,max_lon,polygons'];
for (const [code, polygons] of [...communities].sort(([a], [b]) => a.localeCompare(b))) {
    let [minLat, minLon, maxLat, maxLon] = [90, 180, -90, -180];
    for (const polygon of polygons) {
        for (const [lon, lat] of polygon[0]) { // the outer ring holds the holes
            minLat = Math.min(minLat, lat); maxLat = Math.max(maxLat, lat);
            minLon = Math.min(minLon, lon); maxLon = Math.max(maxLon, lon);
        }
    }
    rows.push([code, minLat, minLon, maxLat, maxLon, JSON.stringify(polygons)].map(csvField).join(','));
}

await mkdir(OUT_DIR, {recursive: true});
await writeFile(join(OUT_DIR, 'community-areas.csv'), rows.join('\n') + '\n');
console.log(`communities: ${communities.size} (from ${features.length} features, ${skipped} skipped)`);
