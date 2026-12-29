# Listings column on the search map

Approved 29 December 2026.

**Intent:** browse the listings and see where they are at the same time, instead of clicking circles one by one.

## Approaches

- **The listings in the map's view** (picked): nearly every card has a circle on screen.
- **The listings of the places picked in the search bar:** works at any zoom, but empty until a place is picked, and
  cards can be off the map.

## Design

- Map view only: a column right of the filters, folding as they do, on its own, to a rail reading "Listings (34)".
- The cards are the grid layout's cards, one per row (asked for by Dimitris). Sort on top; more load on scrolling.
- The column follows the map's view, from where one points request covers it (about zoom 11, sooner on a small map).
  Further out it asks to zoom in or click an area.
- Hovering a card, or focusing it, lights up the circle its listing is in, merged ones included, above the others.
- Clicking a card zooms to its circle, which stays lit. Listings with a hidden or approximate pin go to their shared
  point, never the pin. Details, profile and favourite keep their own clicks.
- Zoomed in to a municipality (its settlements' circles showing), the column lists all of its listings, on the map or
  not. Closer in, and further out, it lists what's in view.
- Clicking a circle of listings shows only its listings. This replaces the panel at the bottom of the map; the locked
  areas' message stays there. Zooming out until those circles go lets go of it.
- "Show all in view" is a switch, there whenever a municipality or a circle narrows the list: on, the list is what the map
  shows; off, the municipality's or the circle's again. Clicking a circle turns it off.
- Under 900px a "Listings" button opens the column as a panel; clicking a card closes it.

## Calls made while planning

- After a card click the list stays as it was until the map is next moved by hand: narrowing to the new view would lose
  the broker's place in it.
- A clicked circle unfolds the column (or opens the panel), as its answer shows only there.
- 900–1199px has no room for both columns and the map: opening one folds the other, the listings open first.
- In map view the header's result count goes, as the column has its own, and the list's request isn't sent.
