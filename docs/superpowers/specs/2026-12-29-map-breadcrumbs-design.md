# Breadcrumbs on the search map

Approved 29 December 2026.

**Intent:** a way back up a level, and to know where you are once the big area names are gone.

## Approaches

- **Follow the map** (picked): names the area in the middle of the view, however the broker got there. Costs a small
  lookup after a move.
- **Follow the clicks only:** simpler, but blank or wrong as soon as someone zooms with the wheel or drags.

## Design

`Ελλάδα › Στερεά Ελλάδα › Φθιώτιδα › Λαμία`, a slim bar in the map's top-left corner.

- It grows with the pills' level: only Ελλάδα over the regions, then the region, the regional unit and the municipality.
  It stops there, as the pills name the settlements.
- A click on a name shows that whole area with the pills one level below it; Ελλάδα shows the country. The last name is
  where you are and does nothing.
- Right after a click on a pill or a name, the trail names that area, even where the middle of its box is outside it
  (Αττική's box reaches Κύθηρα). A merged pill gives the area its
  parts share, or if they share none, the middle of the view decides.
- Over the sea it keeps the last area while that's in view, otherwise it goes back to Ελλάδα.
- Areas outside the plan are named too, with the small lock.
- Phones: the last two names, with a "…" button that opens the rest.
- It only moves the map: filters and list stay as they are.
