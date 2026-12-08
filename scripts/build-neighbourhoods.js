// Builds db/data/greek-neighbourhoods.csv: OpenStreetMap neighbourhoods (place=suburb/quarter/neighbourhood),
// each tied to the settlement in db/data/greek-locations.csv it belongs to, for the neighbourhood dropdown.
// Source: a Geofabrik Greece extract (see db/data/README.md), read with GDAL's ogr2ogr.
// Usage: node scripts/build-neighbourhoods.js [path/to/greece-latest.osm.pbf]
import {readFile, writeFile, mkdtemp, rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import process from 'node:process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {transliterate} from './transliterate.js';

const PBF = process.argv[2] ?? fileURLToPath(new URL('../db/data/osm/greece-latest.osm.pbf', import.meta.url));
const LOCATIONS = new URL('../db/data/greek-locations.csv', import.meta.url);
const OUT = new URL('../db/data/greek-neighbourhoods.csv', import.meta.url);

const PLACES = ['suburb', 'quarter', 'neighbourhood'];
// a few administrative areas are tagged as places too ("Δημοτική Ενότητα Αμπελοκήπων")
const ADMIN_NAME = /^(Μητροπολιτική|Δημοτική Ενότητα|Δημοτική Κοινότητα|Δήμος)\s/;
// how far a neighbourhood may be from the OSM point of the settlement it's tied to
const MAX_SETTLEMENT_KM = 10;

// OSM municipality names that differ from the ELSTAT ones by more than dashes and accents
// (older genitives, "Πόλεως"/"Πόλης"), plus the two "Δήμος Ηρακλείου" told apart by hand
const MUNICIPALITY_OVERRIDES = {
    'Δήμος Πετρούπολης': 'Δήμος Πετρουπόλεως',
    'Δήμος Ηλιούπολης': 'Δήμος Ηλιουπόλεως',
    'Δήμος Βύρωνα': 'Δήμος Βύρωνος',
    'Δήμος Ιεράς Πόλεως Μεσολογγίου': 'Δήμος Ιεράς Πόλης Μεσολογγίου',
    'Δήμος Στυλίδας': 'Δήμος Στυλίδος',
    'Δήμος Μινώα Πεδιάδος': 'Δήμος Μινώα Πεδιάδας',
    'Δήμος Νέας Φιλαδέλφειας - Νέας Χαλκηδόνας': 'Δήμος Νέας Φιλαδελφείας - Νέας Χαλκηδόνος',
    'Δήμος Χαλκηδόνας': 'Δήμος Χαλκηδόνος',
    'Δήμος Σαλαμίνας': 'Δήμος Σαλαμίνος',
};
const MUNICIPALITY_IDS = {'Δήμος Ηρακλείου Αττικής': 'OTA-MUN-00204', 'Δήμος Ηρακλείου': 'OTA-MUN-00302'};

// neighbourhood id → settlement location_id, for the ones the nearest-settlement match can't place
// (from a review of the generated file); the row's municipality follows the settlement
const SETTLEMENT_OVERRIDES = {
    'OSM-N-11417835498': 'OTA-SET-11183', // Μετόχι → Βαθύς (Κάλυμνος), not the island town
    'OSM-N-11413627854': 'OTA-SET-11183', // Ρίνα → Βαθύς (Κάλυμνος), its harbour
    'OSM-N-7834863257': 'OTA-SET-00508', // Παχύς → Σκάλα Ραχωνίου
    'OSM-N-6042921735': 'OTA-SET-00936', // Ανθόκηποι → Πολίχνη
    'OSM-N-3918331394': 'OTA-SET-00936', // Κάτω Ανθόκηποι → Πολίχνη
    'OSM-W-1240805008': 'OTA-SET-00936', // Βιομηχανική Περιοχή Πολίχνης → Πολίχνη
    'OSM-N-5709589015': 'OTA-SET-00932', // Τσαλδάρη → Νεάπολη
    'OSM-W-23340911': 'OTA-SET-00845', // Οικισμός Μακεδονία → Διαβατά
    'OSM-N-9033111509': 'OTA-SET-04067', // Αστέρια Αγριάς → Αγριά
    'OSM-N-11962921775': 'OTA-SET-06417', // Γουμενιτσάνικα → Θέα
    'OSM-N-10099560630': 'OTA-SET-09857', // Καλλιθέα → Πεντέλη
    'OSM-N-2850528109': 'OTA-SET-09865', // Άνω Ανάκασα → Άγιοι Ανάργυροι
    'OSM-N-11771605159': 'OTA-SET-09877', // Σούρμενα → Ελληνικό
    'OSM-N-8640809588': 'OTA-SET-10014', // Μαϊστράλι → Ανάβυσσος
    'OSM-N-2407546674': 'OTA-SET-10337', // Κουντουρουδιά → Λουτρά
    'OSM-N-2990867829': 'OTA-SET-11431', // Βούρλα → Αδάμας
    'OSM-N-2990867827': 'OTA-SET-11431', // Νεοχώρι → Αδάμας
    'OSM-N-3592619813': 'OTA-SET-11431', // Περιβόλια → Αδάμας
    'OSM-N-2928336197': 'OTA-SET-11417', // Κάστρο → Μήλος (Πλάκα)
    'OSM-N-2963714581': 'OTA-SET-11417', // Πίσω Πλάκα → Μήλος (Πλάκα)
    'OSM-N-2928105195': 'OTA-SET-11438', // Πελεκούδα → Απολλώνια
    'OSM-N-9841725913': 'OTA-SET-11454', // Κάμπος → Κίμωλος
    'OSM-N-9841725914': 'OTA-SET-11454', // Κάστρο → Κίμωλος
    'OSM-N-3696514258': 'OTA-SET-11498', // Αλεομάντρα → Άγιος Ιωάννης Διακόφτης
    'OSM-N-3702192268': 'OTA-SET-11498', // Άνω Διακόφτης → Άγιος Ιωάννης Διακόφτης
    'OSM-N-3705032987': 'OTA-SET-11498', // Γλυφάδι → Άγιος Ιωάννης Διακόφτης
    'OSM-N-793101120': 'OTA-SET-11763', // Πηγές Καλλιθέας → Κοσκινού
    'OSM-N-4741917022': 'OTA-SET-12169', // ΠΟΣΥΠΑΤΕ → Λυγαριά
    'OSM-N-7297094091': 'OTA-SET-13083', // Άγιοι Απόστολοι → Δαράτσος
    'OSM-N-7297094092': 'OTA-SET-13086', // Κάτω Γαλατάς → Γαλατάς
    'OSM-W-1430316682': 'OTA-SET-09253', // Μπιρμπίτα → Ασπρόχωμα
};

// neighbourhood ids to leave out: duplicates the same-name check can't catch because OSM spells them differently
const SKIP = new Set([
    'OSM-W-1174589042', // Monastiràki, the area mapped alongside the Μοναστηράκι point (OSM-N-2096080283)
]);

// neighbourhood id → corrected name, for OSM typos the generic fixes don't catch and places with no Greek name.
// A name with no Greek letters is printed for review unless it's listed here, even unchanged (Apollo Hills)
const NAME_OVERRIDES = {
    'OSM-N-793101120': {name: 'Πηγές Καλλιθέας'}, // Kalithea Therme
    'OSM-N-4584337899': {name: 'Σχοινάρι'}, // Skinari
    'OSM-N-4322779013': {name: 'Καταυλισμός Σκαραμαγκά'}, // Skaramangas Camp
    'OSM-N-13236518402': {name: 'Apollo Hills'},
    'OSM-N-9176656820': {name: 'Φαρμακαίικα'},
    'OSM-N-9841725913': {name: 'Κάμπος'},
    'OSM-N-7297094091': {name: 'Άγιοι Απόστολοι'},
    'OSM-W-378332324': {name: 'Καταυλισμός Βοήθειας Προσφύγων Ειδομένης'},
    'OSM-N-658612778': {name: 'Τρεις Γέφυρες'}, // Τρείς Γέφυρες
};

// minimal RFC 4180 parser (quoted fields, "" escapes); the source has no embedded newlines
function parseCsv(text) {
    const [header, ...lines] = text.trim().split(/\r?\n/).map(line => {
        const fields = [];
        let field = '', quoted = false;
        for (let i = 0; i < line.length; i++) {
            const c = line[i];
            if (quoted) {
                if (c === '"' && line[i + 1] === '"') { field += '"'; i++; }
                else if (c === '"') quoted = false;
                else field += c;
            } else if (c === '"') quoted = true;
            else if (c === ',') { fields.push(field); field = ''; }
            else field += c;
        }
        fields.push(field);
        return fields;
    });
    return lines.map(fields => Object.fromEntries(header.map((h, i) => [h, fields[i]])));
}

const quote = value => /[",]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;

// same folding as the normalize_text() SQL function, plus dash spacing ("Α-Β", "Α – Β" → "α - β")
const normalize = s => (s ?? '').normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase()
    .replaceAll('ς', 'σ').replace(/\s*[-–]\s*/g, ' - ').trim();

// OSM names sometimes mix in a Latin lookalike ("Iλίσια"); in a Greek name, swap them for the Greek letter
const LOOKALIKES = Object.fromEntries([...'ABEHIKMNOPTXYZoi'].map((c, i) => [c, 'ΑΒΕΗΙΚΜΝΟΡΤΧΥΖοι'[i]]));
const fixScript = name => /\p{Script=Greek}/u.test(name) ? name.replace(/[ABEHIKMNOPTXYZoi]/g, c => LOOKALIKES[c]) : name;

// GDAL's other_tags: "key"=>"value","key2"=>"value2"
const parseTags = s => Object.fromEntries([...(s ?? '').matchAll(/"((?:[^"\\]|\\.)*)"=>"((?:[^"\\]|\\.)*)"/g)]
    .map(([, k, v]) => [k, v.replace(/\\(.)/g, '$1')]));

const work = await mkdtemp(join(tmpdir(), 'neighbourhoods-'));
async function extract(layer, where, select) {
    const out = join(work, `${layer}-${Math.random().toString(36).slice(2)}.geojson`);
    execFileSync('ogr2ogr', ['-f', 'GeoJSON', out, PBF, layer, '-where', where, '-select', select],
        {env: {...process.env, OSM_USE_CUSTOM_INDEXING: 'NO'}, stdio: ['ignore', 'ignore', 'inherit']});
    return JSON.parse(await readFile(out, 'utf8')).features;
}

const placeList = PLACES.map(p => `'${p}'`).join(',');
console.log(`reading ${PBF} (the polygon pass takes a couple of minutes)`);
const [pointPlaces, settlementPoints, polygons] = await Promise.all([
    extract('points', `place IN (${placeList})`, 'osm_id,name,place,other_tags'),
    extract('points', `place IN ('city','town','village','hamlet')`, 'osm_id,name,place'),
    extract('multipolygons', `(boundary='administrative' AND admin_level='7') OR place IN (${placeList})`,
        'osm_id,osm_way_id,name,admin_level,place,other_tags'),
]);
await rm(work, {recursive: true});

const polygonsOf = g => g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates];

function inRing([x, y], ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i], [xj, yj] = ring[j];
        if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
}
const inPolygons = (point, polygons) =>
    polygons.some(([outer, ...holes]) => inRing(point, outer) && !holes.some(h => inRing(point, h)));

// area-weighted centroid of the largest outer ring, good enough for a neighbourhood-sized shape
function centroid(geometry) {
    const ringArea = ring => ring.reduce((a, [x, y], i) => { const [x2, y2] = ring[(i + 1) % ring.length]; return a + x * y2 - x2 * y; }, 0) / 2;
    const ring = polygonsOf(geometry).map(p => p[0]).sort((a, b) => Math.abs(ringArea(b)) - Math.abs(ringArea(a)))[0];
    let cx = 0, cy = 0;
    ring.forEach(([x, y], i) => { const [x2, y2] = ring[(i + 1) % ring.length]; const f = x * y2 - x2 * y; cx += (x + x2) * f; cy += (y + y2) * f; });
    const a = ringArea(ring);
    return [cx / (6 * a), cy / (6 * a)];
}

const km = ([x1, y1], [x2, y2]) => Math.hypot((x2 - x1) * Math.cos((y1 + y2) / 2 * Math.PI / 180), y2 - y1) * 111.32;

const locations = parseCsv(await readFile(LOCATIONS, 'utf8'));
const byId = new Map(locations.map(r => [r.id, r]));
const municipalityByName = new Map(locations.filter(r => r.level === 'municipality' && !Object.values(MUNICIPALITY_IDS).includes(r.id))
    .map(r => [normalize(r.name), r]));
// per municipality: normalized official and modern names → settlement
const settlementsByMunicipality = new Map();
for (const r of locations.filter(r => r.level === 'settlement')) {
    if (!settlementsByMunicipality.has(r.municipality_id)) settlementsByMunicipality.set(r.municipality_id, new Map());
    const names = settlementsByMunicipality.get(r.municipality_id);
    for (const n of [r.name, r.short_name]) if (!names.has(normalize(n))) names.set(normalize(n), r);
}

// settlements whose OSM point goes by another name (the island town, the modern or the official form), so
// neighbourhoods and the generated "Κέντρο" can be placed by them
const OSM_SETTLEMENT_NAMES = {
    'OTA-SET-00876': 'Τρίλοφος', 'OTA-SET-03404': 'Φιλιππιάδα', 'OTA-SET-04710': 'Σπερχειάδα',
    'OTA-SET-06137': 'Βαθύ', 'OTA-SET-06320': 'Λευκάδα', 'OTA-SET-08497': 'Λυγουριό',
    'OTA-SET-09998': 'Λιμένας Μαρκόπουλου', 'OTA-SET-10031': 'Αρτέμιδα', 'OTA-SET-10741': 'Νέο Καρλόβασι',
    'OTA-SET-11104': 'Φηρά', 'OTA-SET-11157': 'Χώρα', 'OTA-SET-11180': 'Πόθια', 'OTA-SET-11653': 'Παροικιά',
};
for (const [id, osmName] of Object.entries(OSM_SETTLEMENT_NAMES)) {
    const r = byId.get(id);
    settlementsByMunicipality.get(r.municipality_id).set(normalize(osmName), r);
}

const municipalities = [];
const unmatchedMunicipalities = [];
for (const f of polygons.filter(f => f.properties.admin_level === '7')) {
    const name = f.properties.name;
    const row = MUNICIPALITY_IDS[name] ? byId.get(MUNICIPALITY_IDS[name])
        : municipalityByName.get(normalize(MUNICIPALITY_OVERRIDES[name] ?? name));
    if (!row) { unmatchedMunicipalities.push(name); continue; }
    const polys = polygonsOf(f.geometry);
    const xs = polys.flatMap(p => p[0].map(c => c[0])), ys = polys.flatMap(p => p[0].map(c => c[1]));
    municipalities.push({row, polys, bbox: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]});
}
if (unmatchedMunicipalities.length) throw new Error(`OSM municipalities with no match: ${unmatchedMunicipalities.join(', ')}`);

const municipalityAt = ([x, y]) => municipalities.find(({bbox: [x1, y1, x2, y2], polys}) =>
    x >= x1 && x <= x2 && y >= y1 && y <= y2 && inPolygons([x, y], polys))?.row;

// per municipality: OSM points named after one of its settlements, to place neighbourhoods by. Athens-area
// settlements (Βάρη, Καματερό) are often tagged place=suburb rather than town, so those count too, but only
// for a settlement with no city/town/village point: a city quarter can share a name with a village nearby
// (Πάτρα's Προφήτης Ηλίας)
const anchors = new Map();
const anchored = new Set();
for (const [features, fallback] of [[settlementPoints, false], [pointPlaces, true]]) {
    for (const f of features) {
        const municipality = municipalityAt(f.geometry.coordinates);
        const settlement = municipality && settlementsByMunicipality.get(municipality.id)?.get(normalize(f.properties.name));
        if (!settlement || (fallback && anchored.has(settlement.id))) continue;
        if (!fallback) anchored.add(settlement.id);
        if (!anchors.has(municipality.id)) anchors.set(municipality.id, []);
        anchors.get(municipality.id).push({settlement, point: f.geometry.coordinates});
    }
}

// the anchor in the neighbourhood's own municipality that's nearest relative to the settlement's size
// (distance / √population), so a city's outer quarters go to the city rather than to a village on its edge
function nearestSettlement(point, municipalityId) {
    const distinct = new Set(settlementsByMunicipality.get(municipalityId)?.values());
    if (distinct.size === 1) return {settlement: [...distinct][0], distance: 0};
    let best = null;
    for (const anchor of anchors.get(municipalityId) ?? []) {
        const distance = km(point, anchor.point);
        const score = distance / Math.sqrt(Math.max(Number(anchor.settlement.population_2021) || 0, 1));
        if (!best || score < best.score) best = {settlement: anchor.settlement, distance, score};
    }
    return best;
}

const candidates = [
    ...pointPlaces.map(f => ({id: `OSM-N-${f.properties.osm_id}`, f, point: f.geometry.coordinates})),
    ...polygons.filter(f => PLACES.includes(f.properties.place)).map(f => ({
        id: f.properties.osm_id ? `OSM-R-${f.properties.osm_id}` : `OSM-W-${f.properties.osm_way_id}`,
        f, point: centroid(f.geometry),
    })),
];

const skipped = {listed: [], unnamed: [], admin: [], outside: [], isSettlement: [], unresolved: [], duplicate: []};
const latinNames = [];
const kept = new Map(); // location_id + normalized name → row, to drop same-name duplicates
const PLACE_RANK = {suburb: 0, quarter: 1, neighbourhood: 2};
for (const {id, f, point} of candidates.sort((a, b) => PLACE_RANK[a.f.properties.place] - PLACE_RANK[b.f.properties.place])) {
    if (SKIP.has(id)) { skipped.listed.push(id); continue; }
    const tags = parseTags(f.properties.other_tags);
    const name = NAME_OVERRIDES[id]?.name ?? fixScript((tags['name:el'] ?? f.properties.name ?? '').trim());
    if (!name) { skipped.unnamed.push(id); continue; }
    if (ADMIN_NAME.test(name)) { skipped.admin.push(name); continue; }
    const municipality = municipalityAt(point);
    if (!municipality) { skipped.outside.push(`${name} (${id})`); continue; }
    // OSM tags some of ELSTAT's own settlements (Χολαργός, Γαλάτσι) as suburbs; the location picker already has those
    if (settlementsByMunicipality.get(municipality.id)?.has(normalize(name))) { skipped.isSettlement.push(name); continue; }

    let settlement = byId.get(SETTLEMENT_OVERRIDES[id]);
    if (!settlement) {
        const nearest = nearestSettlement(point, municipality.id);
        if (!nearest || nearest.distance > MAX_SETTLEMENT_KM) {
            skipped.unresolved.push(`${id} ${name} · Δ. ${municipality.short_name}` +
                (nearest ? ` (nearest ${nearest.settlement.short_name}, ${nearest.distance.toFixed(1)} km)` : ''));
            continue;
        }
        settlement = nearest.settlement;
    }

    const key = `${settlement.id} ${normalize(name)}`;
    if (kept.has(key)) { skipped.duplicate.push(`${name} · ${settlement.short_name}`); continue; }
    if (!NAME_OVERRIDES[id] && !/\p{Script=Greek}/u.test(name)) latinNames.push(`${id} ${name} · ${settlement.short_name}`);
    // an override can move a place across a municipality boundary, so take the municipality from the settlement
    const settlementMunicipality = byId.get(settlement.municipality_id);
    // name_latin is transliterated rather than OSM's name:en, which mixes in translations ("Refuge Help Camp")
    kept.set(key, [id, name, transliterate(name), f.properties.place,
        settlement.short_name, settlementMunicipality.short_name, settlement.id, settlementMunicipality.id,
        point[1].toFixed(6), point[0].toFixed(6)]);
}

// OSM maps some Athens quarters twice: a point with the plain name and a "Συνοικία" area with it in the
// genitive ("Συνοικία Κολωνακίου" / "Κολωνάκι"). Keep the plain one. Words match when one is the other's
// stem plus at most a 3-letter case ending, so "Συνοικία Ριζουπόλεως" finds "Ριζούπολη"
const DISTRICT = /^Συνοικία\s+/;
const sameStem = (a, b) => {
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    return i >= 3 && a.length - i <= 3 && b.length - i <= 3;
};
const sameName = (a, b) => {
    const [wa, wb] = [a, b].map(s => normalize(s).split(/\s+/));
    return wa.length === wb.length && wa.every((w, i) => sameStem(w, wb[i]));
};
const merged = [];
for (const [key, row] of kept) {
    if (!DISTRICT.test(row[1])) continue;
    const plain = row[1].replace(DISTRICT, '');
    const match = [...kept.values()].find(r => r !== row && r[6] === row[6] && !DISTRICT.test(r[1]) && sameName(plain, r[1]));
    if (match) { kept.delete(key); merged.push(`${row[1]} → ${match[1]} · ${match[4]}`); }
}

// OSM rarely maps a city centre as a place, but brokers list by it, so every settlement of at least 5,000 people,
// and every municipality seat of at least 1,000, gets a "Κέντρο" under our own id (CTR-<location_id>), stable
// however OSM redraws it. An OSM "Κέντρο" in the settlement lends its point; otherwise it sits at the settlement's
// OSM point, or the middle of its neighbourhoods. A settlement with none of those gets no centre and is printed.
// An OSM "Κέντρο" in a settlement that doesn't qualify is dropped
const CENTRE = 'Κέντρο';
const CENTRE_MIN_POPULATION = 5000;
const SEAT_MIN_POPULATION = 1000;
const seats = new Set(locations.filter(r => r.level === 'municipality').map(r => r.seat_id));
const population = r => Number(r.population_2021) || 0;
const centreSettlements = locations.filter(r => r.level === 'settlement'
    && (population(r) >= CENTRE_MIN_POPULATION || (seats.has(r.id) && population(r) >= SEAT_MIN_POPULATION)));
const settlementPoint = new Map([...anchors.values()].flat().map(a => [a.settlement.id, a.point]));
const centres = {fromOsm: [], fallback: [], unplaced: [], droppedOsm: []};
const qualifies = new Set(centreSettlements.map(r => r.id));
for (const [key, row] of kept) {
    if (key.endsWith(` ${normalize(CENTRE)}`) && !qualifies.has(row[6])) { kept.delete(key); centres.droppedOsm.push(`${row[0]} · ${row[4]}`); }
}
for (const settlement of centreSettlements) {
    const locationId = settlement.id;
    const key = `${locationId} ${normalize(CENTRE)}`;
    const osm = kept.get(key);
    const siblings = [...kept.values()].filter(r => r[6] === locationId && r !== osm);
    let point = osm ? [Number(osm[9]), Number(osm[8])] : settlementPoint.get(locationId);
    if (!point && siblings.length) {
        point = [0, 1].map(i => siblings.reduce((sum, r) => sum + Number(r[9 - i]), 0) / siblings.length);
        centres.fallback.push(settlement.short_name);
    }
    if (!point) { centres.unplaced.push(`${locationId} · ${settlement.short_name} · ${settlement.municipality}`); continue; }
    if (osm) centres.fromOsm.push(`${osm[0]} · ${osm[4]}`);
    kept.set(key, [`CTR-${locationId}`, CENTRE, transliterate(CENTRE), 'quarter',
        settlement.short_name, byId.get(settlement.municipality_id).short_name, locationId, settlement.municipality_id,
        point[1].toFixed(6), point[0].toFixed(6)]);
}

const rows = [...kept.values()].sort((a, b) => a[6].localeCompare(b[6]) || a[1].localeCompare(b[1], 'el'));
const header = ['id', 'name', 'name_latin', 'place', 'settlement', 'municipality', 'location_id', 'municipality_id', 'lat', 'lon'];
await writeFile(OUT, [header, ...rows].map(r => r.map(v => quote(v ?? '')).join(',')).join('\n') + '\n');

console.log(`wrote ${rows.length} neighbourhoods in ${new Set(rows.map(r => r[6])).size} settlements to ${OUT.pathname}`);
console.log(`skipped: ${skipped.listed.length} in SKIP, ${skipped.unnamed.length} unnamed, ${skipped.admin.length} admin areas, ${skipped.isSettlement.length} already settlements, ` +
    `${skipped.duplicate.length} duplicates, ${merged.length} merged into a plain name, ${skipped.outside.length} outside every municipality, ${skipped.unresolved.length} unresolved`);
console.log(`centres: ${centreSettlements.length - centres.unplaced.length} of ${centreSettlements.length} qualifying settlements, ` +
    `${centres.fromOsm.length} placed at an OSM "Κέντρο", ${centres.fallback.length} at the middle of their neighbourhoods, ${centres.unplaced.length} with no point`);
// a name with no Greek letters is either a translation or a Latin spelling that may duplicate a Greek one
// (Monastiràki); give it a Greek name, confirm it, or skip it
const review = {outside: skipped.outside, duplicate: skipped.duplicate, merged, unresolved: skipped.unresolved, 'kept, no Greek name': latinNames,
    'centre took the OSM "Κέντρο"': centres.fromOsm, 'centre at the middle of its neighbourhoods': centres.fallback,
    'no centre, no point to place it at': centres.unplaced, 'OSM "Κέντρο" dropped, settlement too small': centres.droppedOsm};
for (const [reason, list] of Object.entries(review)) {
    if (list.length) console.log(`\n${reason}:\n  ${list.join('\n  ')}`);
}
