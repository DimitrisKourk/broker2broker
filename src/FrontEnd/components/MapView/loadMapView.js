//the MapView chunk (MapLibre, ~1 MB): LazyMapView loads it on first use, and a screen that will show a map soon
//(the property form, before step 3) can call this early so the chunk is there by then. The browser fetches it once
export const loadMapView=()=>import("./MapView");
