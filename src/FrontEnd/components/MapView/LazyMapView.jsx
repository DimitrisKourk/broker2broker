import { lazy, Suspense } from "react";
import "./MapView.css";
import { loadMapView } from "./loadMapView";

//MapLibre is big and only a few screens show a map, so it loads on first use
const MapView=lazy(loadMapView);

export default function LazyMapView(props) {
    return (
        <Suspense fallback={<div className={props.className ? `map-view map-view-loading ${props.className}` : "map-view map-view-loading"} aria-hidden="true"/>}>
            <MapView {...props}/>
        </Suspense>
    )
}
