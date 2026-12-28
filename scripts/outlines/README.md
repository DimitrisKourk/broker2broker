# Settlement outlines from the cadastre

Draws the built-up outline of each settlement, along real streets and plots, by combining the Hellenic Cadastre's
parcels (grouped by their KAEK code) with Microsoft's building footprints, and ties each outline to our own
`location_id`. Run so far for Στερεά Ελλάδα, Αττική, Κεντρική Μακεδονία, Κρήτη,
Δυτική Ελλάδα, Πελοπόννησος, Θεσσαλία and Νότιο Αιγαίο.

The outlines are **estimates, not legal boundaries**. Never present one as an official settlement limit (όριο
οικισμού) or as proof that a property is inside a town plan.

## KAEK

A KAEK has 12 characters, e.g. `46 084 21 26 003`. Keep it as text: some start with 0.

| characters | meaning                        | used for                        |
|------------|--------------------------------|---------------------------------|
| 1-2        | prefecture                     |                                 |
| 1-5        | municipality or old community  | cutting villages apart          |
| 1-7        | sector, a survey division      | shown as they are when zoomed in |
| 1-9        | unit, in town about one block  | telling town plan from farmland |
| 10-12      | parcel                         |                                 |

Road parcels have the Greek capitals `ΕΚ` as characters 6-7. They count for the community only.

## Running it

Python packages go in a git-ignored environment; downloads and results in git-ignored `db/data/cadastre/`.

```bash
python3 -m venv scripts/outlines/.venv
scripts/outlines/.venv/bin/pip install -r scripts/outlines/requirements.txt
```

Download a region's parcels ("Γεωτεμάχια (όρια και ΚΑΕΚ) των περιοχών του Λειτουργούντος Κτηματολογίου") from
[data.gov.gr](https://data.gov.gr/dataset/geotemachia-oria-kai-kaek-ton-periochon-toy-leitoyrgoyntos-ktimatologioy)
and unzip them under `db/data/cadastre/parcels/`. The server is slow; `curl -C -` resumes a broken download. Then:

```bash
cd scripts/outlines
DATA=../../db/data/cadastre
.venv/bin/python 1_prepare.py $DATA/parcels/stereas_elladas/*.shp $DATA/work/lamia --center 46084 --radius 6000
.venv/bin/python 2_buildings.py $DATA/work/lamia
.venv/bin/python 3_outlines.py $DATA/work/lamia
.venv/bin/python 4_borders.py $DATA/work/lamia $DATA/out/lamia
.venv/bin/python 5_link.py $DATA/out/lamia
.venv/bin/python 6_export.py $DATA/out/lamia      # name every finished area, not just the new one
cd ../.. && npm run db:outlines
```

That's for one area. A whole region runs in batches of neighbouring communities, each also seeing the land within 500 m
around it, with two batches at once by default:

```bash
.venv/bin/python region.py $DATA/parcels/stereas_elladas/*.shp stereas_elladas
```

It runs steps 1 to 5 and leaves the region's results in `db/data/cadastre/out/<region>`, ready for step 6. Finished
batches are skipped when it's run again, so an interrupted region carries on where it stopped.

A single step can use close to 4 GB. On a machine with 12 GB or less, run one batch at a time (add `1` at the end), one
region at a time, and outside the editor with a memory cap, so that running out stops a batch and not the editor. systemd
needs full paths:

```bash
systemd-run --user --unit=outlines --collect -p MemoryMax=5G -p MemorySwapMax=1G -p OOMPolicy=continue \
  -p WorkingDirectory=$PWD $PWD/.venv/bin/python -u region.py $PWD/$DATA/parcels/stereas_elladas/<file>.shp stereas_elladas 1
journalctl --user -u outlines -f      # follow it
```

| step | does |
|------|------|
| 1 | reads the area's parcels; splits them into parcels, units and communities |
| 2 | loads the buildings, downloading the tiles it needs (release fixed in the script) |
| 3 | decides which plots are built-up and draws a raw outline around them |
| 4 | extends areas to the street centre lines, straightens the borders, exports GeoJSON |
| 5 | cuts outlines at community borders and ties each piece to a settlement |
| 6 | cuts the sectors at the outlines and writes the CSVs for the `settlement_outlines`, `cadastre_sectors` and `settlement_sectors` tables |

The thresholds are named at the top of each script, with what they do. They were tuned against satellite images of
Lamia; look at the result on a real map before trusting them somewhere new.

## Area borders

The borders of municipalities, regional units and regions, which the search map shows below zoom 11, are separate from
the steps above: they cover the whole country and come from ELSTAT's 2021 communities alone. With `LAU2021.shp` in
place (see `db/data/README.md`), from the project root:

```bash
scripts/outlines/.venv/bin/python scripts/outlines/area_borders.py   # about 10 seconds
npm run db:borders
```

It merges the communities by our own `location_id`s and simplifies each level (50, 100 and 200 m) with neighbours
keeping the same shared line. It reads the original file rather than the `community_areas` table, whose polygons were
simplified one by one, so neighbours may not meet exactly. It stops without writing if an area is missing, a border is
broken or the total area changes by more than 0.1%.

ELSTAT leaves out a few islets and gives some to a neighbouring municipality, so 28 settlement points, nearly all
uninhabited, fall outside their municipality's border.

## Results

In `db/data/cadastre/out/<area>/`, all EPSG:4326:

- `settlement_outlines`: `location_id`, `name`, `area_ha`
- `unlinked_outlines`: `kaek5`, `area_ha`. Built-up pieces with no settlement of ours near; for review, not for the map
- `communities`, `sectors`, `sectors_builtup`, `builtup_outlines`: step 4's own output, by KAEK

Sectors aren't neighbourhoods: grouping them around our neighbourhood points was tried and didn't match reality, so the
map shows each sector as the cadastre has it.

## On the search map

Thin lines always show the level below the circles (`GET /api/location/outlines?level=&bbox=`): regional units under
the regions, municipalities under the regional units, and under the settlements and listings the sectors, cut at the
settlement's outline (`settlement_sectors`). The municipalities keep their own borders, and the one whose circle is
hovered, focused or tapped also shows its settlement outlines, simplified to 25 m
(`GET /api/location/:locationId/settlement-outlines`). Lines are grey outside the broker's plan.

Hovering, focusing or tapping a circle draws its area's border below zoom 11 (grey for an area outside the broker's
plan), its settlement's outline from zoom 11, and from zoom 14 the sector its
neighbourhood's point is in (`GET /api/location/:locationId/outline`, `GET /api/location/sector?lat=&lon=`). A listing
with no neighbourhood gets its settlement's outline there too, since its point says nothing about which sector it's
in. An exact pin gets none.

## Known limits

- Outlines follow single plots, so narrow strips can stick out at the edges
- Large single properties at the edge (army camps) are left out, and scattered hamlets lose their isolated houses
- Buildings are machine-detected, some from old images, so new houses may be missing
- The cadastre only covers areas where it's already operating
- A region is processed on its own, so a settlement that crosses into the next region is judged only by its own side

## Licences

- **Hellenic Cadastre** ([terms](https://www.ktimatologio.gr/oroi-xrisis)): credit required ("Πηγή δεδομένων:
  Ν.Π.Δ.Δ. ΕΛΛΗΝΙΚΟ ΚΤΗΜΑΤΟΛΟΓΙΟ"). Altering the content, or reselling it directly or indirectly, needs their written
  permission. **Settle whether that covers these outlines before they go live in a paid product**
- **Microsoft building footprints**: CDLA Permissive 2.0
- **ELSTAT** (the settlement points and the area borders, credited on the map): see `db/data/README.md`
