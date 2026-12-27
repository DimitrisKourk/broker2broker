// Builds db/data/greek-locations.csv: one flat row per region, regional unit,
// municipality and settlement, each carrying its parent chain, for location autocomplete.
// Source: the pinned AchillesKal/greek-ota release (ELSTAT data, see db/data/README.md).
// Usage: node scripts/build-locations.js
import {writeFile, mkdir} from 'node:fs/promises';
import {transliterate} from './transliterate.js';

const RELEASE = 'https://github.com/AchillesKal/greek-ota/releases/download/v1.0.0';
const OUT = new URL('../db/data/greek-locations.csv', import.meta.url);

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

async function load(name) {
    const res = await fetch(`${RELEASE}/${name}.csv`);
    if (!res.ok) throw new Error(`${name}.csv: HTTP ${res.status}`);
    return parseCsv(await res.text());
}

const quote = value => /[",]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;

// short_name: what the frontend shows. Admin levels lose their prefix but keep the genitive
// ("Δήμος Κομοτηνής" → "Κομοτηνής"; the UI adds a level label), since the nominative can't be
// derived reliably. Settlements get their modern form ("Μεσοχώριον" → "Μεσοχώρι"), by rule plus
// word overrides where the rules get a well-known place wrong. The official name stays searchable.
// name_latin is short_name per ELOT 743 (genitive for admin levels: "Ampelokipon - Menemenis"), not
// ELSTAT's own nameLatin, which uses an older phonetic scheme ("Abelokipi", "Aghios", "Lagonissi").
const ADMIN_PREFIXES = {region: 'Περιφέρεια ', regional_unit: 'Περιφερειακή ενότητα ', municipality: 'Δήμος '};

// checked before the rules; keyed by word so compound names ("Κάτω Σούλιον") are covered too
const MODERN_WORDS = new Map(Object.entries({
    'Αθήναι': 'Αθήνα', 'Πάτραι': 'Πάτρα', 'Θήβαι': 'Θήβα', 'Πειραιεύς': 'Πειραιάς', 'Χαλκίς': 'Χαλκίδα',
    'Βύρων': 'Βύρωνας', 'Ελευσίς': 'Ελευσίνα', 'Σαλαμίς': 'Σαλαμίνα', 'Πτολεμαΐς': 'Πτολεμαΐδα',
    'Ορεστιάς': 'Ορεστιάδα', 'Αμαλιάς': 'Αμαλιάδα', 'Λεβάδεια': 'Λιβαδειά', 'Στυλίς': 'Στυλίδα',
    'Σαρωνίς': 'Σαρωνίδα', 'Ελασσών': 'Ελασσόνα', 'Μαραθών': 'Μαραθώνας', 'Πλαταμών': 'Πλαταμώνας',
    'Αυλών': 'Αυλώνας', 'Αμπελών': 'Αμπελώνας', 'Χαλκηδών': 'Χαλκηδόνα', 'Φαρκαδών': 'Φαρκαδόνα',
    'Αρτεμών': 'Αρτεμώνας', 'Τροιζήν': 'Τροιζήνα', 'Φοίνιξ': 'Φοίνικας', 'Κερασούς': 'Κερασούντα',
    'Τραπεζούς': 'Τραπεζούντα', 'Σαμψούς': 'Σαμψούντα', 'Εύοσμον': 'Εύοσμος', 'Αμαρούσιον': 'Μαρούσι',
    'Ίλιον': 'Ίλιον', 'Βασιλείαι': 'Βασιλειές', 'Ζευγολατείον': 'Ζευγολατιό', 'Χωρίον': 'Χωριό',
    'Χερσονήσιον': 'Χερσόνησος', 'Ανώγειον': 'Ανώγεια', 'Εξαμίλιον': 'Εξαμίλια', 'Σεσκλίον': 'Σέσκλο',
    'Γωνίαι': 'Γωνιές', 'Κυδωνίαι': 'Κυδωνιές',
    // -άς names whose modern form is -άδα (most -άς names, Λαγκαδάς, Παλαμάς, stay as they are)
    'Λευκάς': 'Λευκάδα', 'Φιλιππιάς': 'Φιλιππιάδα', 'Σπερχειάς': 'Σπερχειάδα', 'Μανολάς': 'Μανολάδα',
    'Κοιλάς': 'Κοιλάδα', 'Ολυμπιάς': 'Ολυμπιάδα', 'Δορκάς': 'Δορκάδα', 'Ξυνιάς': 'Ξυνιάδα',
    'Βασιλειάς': 'Βασιλειάδα', 'Πηνειάς': 'Πηνειάδα', 'Τριάς': 'Τριάδα', 'Λιχάς': 'Λιχάδα',
    'Σηπιάς': 'Σηπιάδα', 'Στεφανιάς': 'Στεφανιάδα', 'Φλεσιάς': 'Φλεσιάδα',
    // -ών names whose modern form is -ώνα/-όνα rather than the rule's -ώνας
    'Σικυών': 'Σικυώνα', 'Αηδών': 'Αηδόνα', 'Τρυγών': 'Τρυγόνα', 'Αλκυών': 'Αλκυόνα', 'Χελιδών': 'Χελιδόνα',
    'Δρυών': 'Δρυώνα', 'Φυλιαδών': 'Φυλιαδώνα', 'Καλυδών': 'Καλυδώνα',
    'Σελινούς': 'Σελινούντας', 'Φοινικούς': 'Φοινικούντα',
    // ELSTAT's name isn't the one in use (or on the map)
    'Άρτεμη': 'Αρτέμιδα', 'Πάρος': 'Παροικιά',
    // -ιον names whose modern form is -ι but don't end in one of I_SUFFIXES
    ...Object.fromEntries([
        'Περιστέριον', 'Χαλάνδριον', 'Κερατσίνιον', 'Γαλάτσιον', 'Γάζιον', 'Ζεφύριον', 'Κρανίδιον',
        'Αλιβέριον', 'Κανάλιον', 'Βραχάτιον', 'Καπανδρίτιον', 'Παραδείσιον', 'Χαλκούτσιον',
        'Πορτοχέλιον', 'Μαντούδιον', 'Κοντοκάλιον', 'Μιντιλόγλιον', 'Πικέρμιον', 'Σούλιον', 'Γαϊτάνιον',
        'Νευροκόπιον', 'Ζαγκλιβέριον', 'Γαλαξίδιον', 'Χάνιον', 'Φιλότιον', 'Μεσημέριον', 'Χιλιομόδιον',
        'Περιγιάλιον', 'Τσοτύλιον', 'Κομπότιον', 'Λιανοβέργιον', 'Περιβόλιον', 'Καστέλλιον', 'Αρσένιον',
        'Γεννάδιον', 'Αφράτιον', 'Μητρούσιον', 'Σκαλάνιον', 'Μαυρομμάτιον', 'Δαμάσιον', 'Πολυδένδριον',
        'Καπαρέλλιον', 'Ασήμιον', 'Μούλκιον', 'Κοκκώνιον', 'Πεταλίδιον', 'Σίσιον', 'Στρατώνιον',
        'Λειανοκλάδιον', 'Κεφαλοβρύσιον', 'Ίνιον', 'Αγιονόριον', 'Αγρίδιον', 'Αθάνιον', 'Ακρογιάλιον',
        'Αλάγνιον', 'Αμπέλιον', 'Αμυγδάλιον', 'Απέριον', 'Απίδιον', 'Αργάσιον', 'Αρδαμέριον', 'Αρκάδιον',
        'Αρκούδιον', 'Ασβέστιον', 'Αχλάδιον', 'Βακούφιον', 'Βαλαμάνδριον', 'Βαλτέτσιον', 'Βατοπέδιον',
        'Βελανίδιον', 'Βρυσίδιον', 'Γλυκορρίζιον', 'Γοργογύριον', 'Δαμακίνιον', 'Δερβένιον', 'Διβούνιον',
        'Ημεροβίγλιον', 'Καμίνιον', 'Καραβοστάσιον', 'Καρβέλιον', 'Καρβούνιον', 'Καρύδιον', 'Καταφύγιον',
        'Κεραμίδιον', 'Κεφάλιον', 'Κιόνιον', 'Κοτρώνιον', 'Κουδούνιον', 'Κουκκούλιον', 'Κουρούνιον',
        'Κουτσομόδιον', 'Πενταμόδιον', 'Τριμόδιον', 'Κρεμμύδιον', 'Κυπαρίσσιον', 'Λεβίδιον', 'Λιβάρτζιον',
        'Λιμάνιον', 'Μετόχιον', 'Μπιζάνιον', 'Ορφάνιον', 'Πλατάνιον', 'Ρουσσοσπίτιον', 'Φαράγγιον',
    ].map(w => [w, w.slice(0, -2)])),
    // names a suffix rule would cut to -ι whose modern form keeps -ιο
    ...Object.fromEntries([
        'Δασύλλιον', 'Θούριον', 'Ισαάκιον', 'Φυλάκιον', 'Φρούριον', 'Μερκούριον', 'Παλλάδιον', 'Αεροδρόμιον', 'Στάδιον',
    ].map(w => [w, w.slice(0, -1)])),
}));

// -ιον suffixes whose modern form drops the -ον ("Μεσοχώριον" → "Μεσοχώρι"); other -ιον keep -ιο
const I_SUFFIXES = ['χώριον', 'νέριον', 'άριον', 'άκιον', 'πλάγιον', 'ίκιον', 'βάδιον', 'όγγιον',
    'στόλιον', 'ήσιον', 'ήριον', 'ύλλιον', 'ούριον', 'βούνιον', 'τόπιον', 'άδιον', 'ούδιον', 'ίτσιον',
    'κεφάλιον', 'κάμπιον', 'πόδιον', 'δρόμιον'];

// words that may come before an -ών name without making it a genitive plural ("Επάνω Καλαμών" is a
// place called Καλαμώνας, "Μονή Ταξιαρχών" is not)
const ON_MODIFIERS = new Set(['Άνω', 'Κάτω', 'Επάνω', 'Νέα', 'Νέος', 'Νέον']);

// onName: the word is an -ών name, not a genitive plural (see ON_MODIFIERS)
function modernWord(w, onName = false) {
    if (MODERN_WORDS.has(w)) return MODERN_WORDS.get(w);
    if (onName && w.length > 3 && w.endsWith('ών')) return w.slice(0, -1) + 'νας';  // Ελαιών → Ελαιώνας
    if (/[^ε]ίς$/.test(w) && w !== 'Κιλκίς') return w.slice(0, -1) + 'δα';     // Πατρίς → Πατρίδα
    if (w.endsWith('ωρ')) return w.slice(0, -2) + 'ορας';                         // Παντοκράτωρ
    if (w.endsWith('αξ')) return w.slice(0, -1) + 'κας';                          // Βώλαξ → Βώλακας
    if (w.endsWith('πολις') || /[σξψ]ις$/.test(w)) return w.slice(0, -2) + 'η'; // Τρίπολις, Μεταμόρφωσις
    if (w.endsWith('ειον')) return w.slice(0, -1);                              // Ηράκλειον
    if (I_SUFFIXES.some(s => w.endsWith(s))) return w.slice(0, -2);
    if (w.length > 4 && /[^αεο]ίον$/.test(w)) return w.slice(0, -2);                            // Πυργίον → Πυργί
    if (w.length > 2 && /[οό]ν$/.test(w)) return w.slice(0, -1);                 // Ψυχικόν, Νέον
    if (w.endsWith('έαι')) return w.slice(0, -3) + 'ιές';                        // Συκέαι
    if (w.length > 3 && w.endsWith('αι')) return w.slice(0, -2) + 'ες';          // Σέρραι
    if (w.length > 3 && w.endsWith('αί')) return w.slice(0, -2) + 'ές';          // Αχαρναί
    return w;
}

function shortName(level, name) {
    if (level === 'settlement') {
        const words = name.split(' ');
        return words.map((w, i) => modernWord(w,
            i === words.length - 1 && words.slice(0, i).every(m => ON_MODIFIERS.has(m)))).join(' ');
    }
    const prefix = ADMIN_PREFIXES[level];
    if (name.startsWith(prefix)) return name.slice(prefix.length);
    return name.replace(/ \(.*\)$/, ''); // "Άγιο Όρος (Αυτοδιοίκητο)"
}

const files = ['regions', 'regional-units', 'municipalities', 'municipal-units', 'communities', 'settlements'];
const [regions, regionalUnits, municipalities, municipalUnits, communities, settlements] =
    await Promise.all(files.map(load));

const byId = new Map([regions, regionalUnits, municipalities, municipalUnits, communities].flat().map(r => [r.id, r]));

// walk parentId up to the first ancestor whose id has the given prefix
function ancestor(row, prefix) {
    for (let r = byId.get(row.parentId); r; r = byId.get(r.parentId)) {
        if (r.id.startsWith(prefix)) return r;
    }
    throw new Error(`${row.id} has no ${prefix} ancestor`);
}

// a settlement's community, for telling apart same-name settlements in one municipality. The
// "Ψευδοδημοτική Κοινότητα" placeholders (municipalities with no real communities) just repeat
// the municipality's name, so they're left empty
function communityName(row) {
    const community = byId.get(row.parentId);
    if (community.isPlaceholder === 'true') return '';
    return community.name.replace(/^Δημοτική Κοινότητα /, '');
}

// a municipality's seat (ELSTAT names it, e.g. "Κομοτηνή") → its settlement id. When the municipality has
// two settlements of that name (Άγιος Νικόλαος, Lasithi), the larger one is the seat
const seatIds = new Map();
for (const m of municipalities) {
    const named = settlements.filter(s => ancestor(s, 'OTA-MUN-').id === m.id
        && [s.name, shortName('settlement', s.name)].includes(m.seat));
    if (!named.length) throw new Error(`${m.name}: no settlement named after its seat "${m.seat}"`);
    seatIds.set(m.id, named.reduce((a, b) => Number(b.population2021) > Number(a.population2021) ? b : a).id);
}

const rows = [];
const add = (level, row) => {
    const chain = {
        region: ['regional_unit', 'municipality', 'settlement'].includes(level) ? ancestor(row, 'OTA-REG-') : undefined,
        regional_unit: ['municipality', 'settlement'].includes(level) ? ancestor(row, 'OTA-RU-') : undefined,
        municipality: level === 'settlement' ? ancestor(row, 'OTA-MUN-') : undefined,
    };
    // closest ancestor that's in the file (a settlement's raw parentId is a community, which isn't)
    const parent = chain.municipality ?? chain.regional_unit ?? chain.region;
    const short = shortName(level, row.name);
    rows.push([
        row.id, level, row.name, short, transliterate(short),
        level === 'settlement' ? row.qualifier : '', level === 'settlement' ? communityName(row) : '',
        chain.municipality?.name, chain.regional_unit?.name, chain.region?.name, row.population2021,
        parent?.id, chain.municipality?.id, chain.regional_unit?.id, chain.region?.id,
        level === 'municipality' ? seatIds.get(row.id) : '', row.elstatCode,
    ]);
};

regions.forEach(r => add('region', r));
regionalUnits.forEach(r => add('regional_unit', r));
municipalities.forEach(r => add('municipality', r));
settlements.forEach(r => add('settlement', r));

const header = ['id', 'level', 'name', 'short_name', 'name_latin', 'qualifier', 'community', 'municipality', 'regional_unit',
    'region', 'population_2021', 'parent_id', 'municipality_id', 'regional_unit_id', 'region_id', 'seat_id',
    'elstat_code'];
const csv = [header, ...rows].map(r => r.map(v => quote(v ?? '')).join(',')).join('\n') + '\n';

await mkdir(new URL('.', OUT), {recursive: true});
await writeFile(OUT, csv);
console.log(`wrote ${rows.length} rows (${regions.length} regions, ${regionalUnits.length} regional units, ` +
    `${municipalities.length} municipalities, ${settlements.length} settlements) to ${OUT.pathname}`);
