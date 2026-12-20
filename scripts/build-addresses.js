// Builds the reverse-geocoding data (the osm-local provider in src/BackEnd/Modules/geocoding/) from a Geofabrik
// Greece extract, read with GDAL's ogr2ogr (see db/data/README.md):
//   db/data/addresses/streets.csv          one row per named OSM street way: street_id (the way id), name
//   db/data/addresses/street-segments.csv  each way cut into straight pieces of at most MAX_SEGMENT metres
//   db/data/addresses/address-points.csv   OSM house numbers (address nodes, and addressed buildings at their middle)
// The files are git-ignored (~100+ MB). Load them with `npm run db:addresses`.
// Usage: node scripts/build-addresses.js [path/to/greece-latest.osm.pbf]
import {createReadStream, createWriteStream} from 'node:fs';
import {mkdir, mkdtemp, rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createInterface} from 'node:readline';
import {once} from 'node:events';
import process from 'node:process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const PBF = process.argv[2] ?? fileURLToPath(new URL('../db/data/osm/greece-latest.osm.pbf', import.meta.url));
const OUT_DIR = fileURLToPath(new URL('../db/data/addresses/', import.meta.url));

// the roads a property's address can be on: no motorways or their links, no paths or tracks
const HIGHWAYS = ['trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street',
    'pedestrian', 'service', 'road'];
// the lookup searches segments by their middle, so a long straight piece is cut into shorter ones: with pieces of at
// most 100 m, every piece within 50 m of a pin has its middle within 100 m of it (the box the provider searches)
const MAX_SEGMENT = 100;
const EARTH = 6371008.8;
const RAD = Math.PI / 180;

// OSM names sometimes mix in a Latin lookalike ("Iλίσια"); in a Greek name, swap them for the Greek letter
const LOOKALIKES = Object.fromEntries([...'ABEHIKMNOPTXYZoi'].map((c, i) => [c, 'ΑΒΕΗΙΚΜΝΟΡΤΧΥΖοι'[i]]));
const fixScript = name => /\p{Script=Greek}/u.test(name) ? name.replace(/[ABEHIKMNOPTXYZoi]/g, c => LOOKALIKES[c]) : name;
const clean = s => s ? fixScript(s.replace(/\s+/g, ' ').trim()) : '';

// GDAL's other_tags: "key"=>"value","key2"=>"value2"
const parseTags = s => Object.fromEntries([...(s ?? '').matchAll(/"((?:[^"\\]|\\.)*)"=>"((?:[^"\\]|\\.)*)"/g)]
    .map(([, k, v]) => [k, v.replace(/\\(.)/g, '$1')]));

const csvField = v => /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v);
const fixed = n => n.toFixed(6);

function distance([lon1, lat1], [lon2, lat2]) {
    const x = (lon2 - lon1) * RAD * Math.cos((lat1 + lat2) / 2 * RAD);
    const y = (lat2 - lat1) * RAD;
    return Math.hypot(x, y) * EARTH;
}

// one feature per line, so a layer of a million features never has to fit in memory
const work = await mkdtemp(join(tmpdir(), 'addresses-'));
async function* extract(layer, where, select) {
    const out = join(work, `${layer}.geojsonl`);
    execFileSync('ogr2ogr', ['-f', 'GeoJSONSeq', out, PBF, layer, '-where', where, '-select', select],
        {env: {...process.env, OSM_USE_CUSTOM_INDEXING: 'NO'}, stdio: ['ignore', 'ignore', 'inherit']});
    for await (const line of createInterface({input: createReadStream(out), crlfDelay: Infinity})) {
        if (line.trim()) yield JSON.parse(line); // .geojsonl: no RS separators
    }
    await rm(out);
}

function writer(name, header) {
    const stream = createWriteStream(join(OUT_DIR, name));
    let rows = 0;
    stream.write(header + '\n');
    return {
        async row(values) {
            rows++;
            if (!stream.write(values.map(csvField).join(',') + '\n')) await once(stream, 'drain');
        },
        async close() {
            stream.end();
            await once(stream, 'finish');
            return rows;
        },
    };
}

await mkdir(OUT_DIR, {recursive: true});

// ---------------------------------------------------------------- streets
const streets = writer('streets.csv', 'street_id,name');
const segments = writer('street-segments.csv', 'street_id,lat1,lon1,lat2,lon2');
const highwayList = HIGHWAYS.map(h => `'${h}'`).join(',');
for await (const f of extract('lines', `highway IN (${highwayList})`, 'osm_id,name,highway,other_tags')) {
    const tags = parseTags(f.properties.other_tags);
    const name = clean(tags['name:el'] || f.properties.name);
    if (!name || f.geometry?.type !== 'LineString') continue;
    await streets.row([f.properties.osm_id, name]);
    const coords = f.geometry.coordinates;
    for (let i = 1; i < coords.length; i++) {
        const [a, b] = [coords[i - 1], coords[i]];
        const pieces = Math.max(1, Math.ceil(distance(a, b) / MAX_SEGMENT));
        for (let p = 0; p < pieces; p++) {
            const from = [a[0] + (b[0] - a[0]) * p / pieces, a[1] + (b[1] - a[1]) * p / pieces];
            const to = [a[0] + (b[0] - a[0]) * (p + 1) / pieces, a[1] + (b[1] - a[1]) * (p + 1) / pieces];
            await segments.row([f.properties.osm_id, fixed(from[1]), fixed(from[0]), fixed(to[1]), fixed(to[0])]);
        }
    }
}

// ---------------------------------------------------------------- house numbers
// a number with no street but an addr:place (common in villages: "Άνω Χώρα 12") keeps the place as its street
const points = writer('address-points.csv', 'street,housenumber,lat,lon');
async function addressRow(tags, [lon, lat]) {
    const street = clean(tags['addr:street:el'] || tags['addr:street'] || tags['addr:place']);
    const number = clean(tags['addr:housenumber']);
    if (!street || !number || number.length > 20 || street.length > 150) return;
    await points.row([street, number, fixed(lat), fixed(lon)]);
}
for await (const f of extract('points', `other_tags LIKE '%"addr:housenumber"%'`, 'other_tags')) {
    await addressRow(parseTags(f.properties.other_tags), f.geometry.coordinates);
}
// an addressed building stands at the mean of its outer ring's corners: close enough for a 25 m match
for await (const f of extract('multipolygons', `other_tags LIKE '%"addr:housenumber"%'`, 'other_tags')) {
    const ring = f.geometry?.type === 'MultiPolygon' ? f.geometry.coordinates[0]?.[0] : f.geometry?.coordinates?.[0];
    if (!ring?.length) continue;
    const corners = ring.length > 1 ? ring.slice(0, -1) : ring; // the last corner repeats the first
    const middle = [0, 1].map(axis => corners.reduce((sum, c) => sum + c[axis], 0) / corners.length);
    await addressRow(parseTags(f.properties.other_tags), middle);
}

console.log(`streets: ${await streets.close()}`);
console.log(`street segments: ${await segments.close()}`);
console.log(`address points: ${await points.close()}`);
await rm(work, {recursive: true});
