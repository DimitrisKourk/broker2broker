import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import maplibregl from "maplibre-gl";
import { Protocol, PMTiles, FetchSource } from "pmtiles";
import { useTranslation } from "react-i18next";
import "maplibre-gl/dist/maplibre-gl.css";
import { buildStyle, token } from "./mapStyle";
import "./MapView.css";

//The map adapter: the only file that knows the map library. Everything outside it passes plain {lat,lon}, so moving
//to another map vendor means rewriting this folder and nothing else. Load it through LazyMapView, which keeps
//MapLibre (~1 MB) out of the main bundle

//one PMTiles file for Greece, served by the API to active members only, so the tile requests carry the session cookie
const TILES_URL=import.meta.env.VITE_MAP_TILES_URL || `${import.meta.env.VITE_API_URL}/map-tiles/greece.pmtiles`;
const protocol=new Protocol();
maplibregl.addProtocol("pmtiles",protocol.tile);
//the lines under the search map's pills, a second file built by npm run db:outline-tiles
const OUTLINES_URL=import.meta.env.VITE_MAP_OUTLINES_URL || `${import.meta.env.VITE_API_URL}/map-tiles/outlines.pmtiles`;
for(const url of [TILES_URL,OUTLINES_URL]) protocol.add(new PMTiles(new FetchSource(url,new Headers(),"include")));

//a little beyond the tile file's box (19–30, 34–42), so the islands at its edges can still be centred
const MAX_BOUNDS=[[17,33],[32,43]];

//a polygon close enough to a circle of radiusMeters at this size (Greece is small enough for the flat approximation)
const circle=({lat,lon,radius})=>{
    const dLat=radius/111320, dLon=radius/(111320*Math.cos(lat*Math.PI/180));
    const ring=Array.from({length:65},(_,i)=>{
        const angle=(i%64)/64*2*Math.PI;
        return [lon+dLon*Math.cos(angle),lat+dLat*Math.sin(angle)];
    });
    return {type:"Feature",geometry:{type:"Polygon",coordinates:[ring]},properties:{}};
}

//setStyle (a language change) drops added layers, so the area is drawn again on every style.load
const drawArea=(map,area)=>{
    const data=area ? circle(area) : {type:"FeatureCollection",features:[]};
    const source=map.getSource("approx-area");
    if(source){
        source.setData(data);
        return;
    }
    const accent=token("--color-accent");
    map.addSource("approx-area",{type:"geojson",data});
    map.addLayer({id:"approx-area-fill",type:"fill",source:"approx-area",paint:{"fill-color":accent,"fill-opacity":0.18}});
    map.addLayer({id:"approx-area-line",type:"line",source:"approx-area",paint:{"line-color":accent,"line-width":1.5,"line-opacity":0.8}});
}

//what an outline can be, each in its own source for the sake of its credit, which joins the map's corner once one is
//drawn: "cadastre" with the Hellenic Cadastre's in the wording its terms ask for, "area" an administrative border
const OUTLINE_SOURCES={
    cadastre:{id:"outline",credit:'<a href="https://www.ktimatologio.gr" target="_blank" rel="noopener noreferrer">Πηγή δεδομένων: Ν.Π.Δ.Δ. ΕΛΛΗΝΙΚΟ ΚΤΗΜΑΤΟΛΟΓΙΟ</a>'},
    area:{id:"area-border",credit:'<a href="https://www.statistics.gr" target="_blank" rel="noopener noreferrer">Πηγή δεδομένων: ΕΛΣΤΑΤ</a>'}
};

//outline: {polygons, kind, muted, others}; others: polygons of the other kind, whose source is emptied without any
const drawOutline=(map,{polygons,kind,muted,others})=>{
    for(const [name,{id,credit}] of Object.entries(OUTLINE_SOURCES)){
        const shown=name===kind ? polygons : others;
        const source=map.getSource(id);
        if(!source && !shown) continue;
        //muted travels with the shape, so the two always change together
        const data={type:"Feature",geometry:{type:"MultiPolygon",coordinates:shown ?? []},properties:{muted}};
        if(source){
            source.setData(data);
            continue;
        }
        const color=["case",["get","muted"],token("--color-text-muted"),token("--color-accent")];
        //under the map's labels, so place names stay readable
        const labels=map.getStyle().layers.find(layer=>layer.type==="symbol")?.id;
        map.addSource(id,{type:"geojson",data,attribution:credit});
        map.addLayer({id:`${id}-fill`,type:"fill",source:id,paint:{"fill-color":color,"fill-opacity":0.14}},labels);
        map.addLayer({id:`${id}-line`,type:"line",source:id,layout:{"line-join":"round"},
            paint:{"line-color":color,"line-width":2,"line-opacity":0.9}},labels);
    }
}

//source → the shapes it holds, so lines that haven't changed aren't sent again when the other kind's have
const drawnShapes=new WeakMap();
//many places' lines at once, under the outline: thin and unfilled, so they stay in the background. Each kind has its own
//source, hidden when it's not the one shown, which also takes its credit off the map
const drawLines=(map,lines)=>{
    for(const [name,{id,credit}] of Object.entries(OUTLINE_SOURCES)){
        const source=map.getSource(`${id}-lines`);
        const shapes=lines?.find(line=>line.kind===name)?.shapes;
        const shown=shapes?.length>0;
        if(source) map.setLayoutProperty(`${id}-lines`,"visibility",shown ? "visible" : "none");
        if(!shown || (source && drawnShapes.get(source)===shapes)) continue;
        const data={type:"FeatureCollection",features:shapes.map(({polygons,muted})=>
            ({type:"Feature",geometry:{type:"MultiPolygon",coordinates:polygons},properties:{muted}}))};
        if(source){
            source.setData(data);
            drawnShapes.set(source,shapes);
            continue;
        }
        const layers=map.getStyle().layers;
        const above=layers.find(layer=>Object.values(OUTLINE_SOURCES).some(outline=>layer.id===`${outline.id}-fill`))
            ?? layers.find(layer=>layer.type==="symbol");
        map.addSource(`${id}-lines`,{type:"geojson",data,attribution:credit});
        drawnShapes.set(map.getSource(`${id}-lines`),shapes);
        map.addLayer({id:`${id}-lines`,type:"line",source:`${id}-lines`,layout:{"line-join":"round"},
            paint:{"line-color":["case",["get","muted"],token("--color-text-muted"),token("--color-accent")],
                   "line-width":1,"line-opacity":["case",["get","muted"],0.35,0.5]}},above?.id);
    }
}

//the tile file's layers, by whose data they are: each kind is a source of its own over the same file, so the map's
//corner credits only the one shown
const LEVEL_LAYERS={regional_unit:"area",municipality:"area",sector:"cadastre"};
const levelId=(name)=>`level-${name}`;
//the borders of a whole level under everything else drawn on the map, only one level's at a time
const drawLevelLines=(map,levelLines)=>{
    for(const [name,kind] of Object.entries(LEVEL_LAYERS)){
        const id=levelId(name), shown=levelLines?.layer===name;
        if(map.getLayer(id)) map.setLayoutProperty(id,"visibility",shown ? "visible" : "none");
        if(!shown) continue;
        const {locked}=levelLines;
        const byLock=(muted,open)=>locked.length ? ["match",["get","area_id"],locked,muted,open] : open;
        const paint={"line-color":byLock(token("--color-text-muted"),token("--color-accent")),"line-width":1,
                     "line-opacity":byLock(0.35,0.5)};
        if(map.getLayer(id)){
            for(const property of ["line-color","line-opacity"]) map.setPaintProperty(id,property,paint[property]);
            continue;
        }
        const source=levelId(kind);
        if(!map.getSource(source)) map.addSource(source,{type:"vector",url:`pmtiles://${OUTLINES_URL}`,attribution:OUTLINE_SOURCES[kind].credit});
        const outlines=Object.values(OUTLINE_SOURCES).flatMap(outline=>[`${outline.id}-lines`,`${outline.id}-fill`]);
        const above=map.getStyle().layers.find(layer=>outlines.includes(layer.id) || layer.type==="symbol");
        map.addLayer({id,type:"line",source,"source-layer":name,layout:{"line-join":"round"},paint},above?.id);
    }
}

const samePoint=(a,b)=>a && b && a.lat===b.lat && a.lon===b.lon;

//the visible box as [west,south,east,north], its middle and the zoom, for onViewChange
const viewOf=(map)=>{
    const bounds=map.getBounds();
    const {lat,lng}=map.getCenter();
    return {bounds:[bounds.getWest(),bounds.getSouth(),bounds.getEast(),bounds.getNorth()],center:{lat,lon:lng},zoom:map.getZoom()};
}

//center/zoom: where to look; the map flies there whenever they change (except to a pin the map just placed itself).
//pin: {lat,lon} or null; pinDefault: the pin is a stand-in (drawn faded) until one is placed by hand.
//onPinChange(lat,lon): when given, the map is a picker (a click or a drag sets the pin).
//approxArea: {lat,lon,radius} in metres, drawn as a soft circle. label: the map's accessible name.
//outline: a place's shape as [polygon][ring][[lon,lat]], or null; pass the same array until it changes.
//outlineKind: whose data it is, "cadastre" or "area" (see OUTLINE_SOURCES); outlineMuted: grey, for a locked place.
//outlineOthers: like outline, places of the other kind shown with it, or null.
//lines: [{kind, shapes:[{polygons, muted}]}] or null, at most one of each kind: many places' borders drawn thin under the outline, with the kinds
//and grey of outline; pass the same object until it changes.
//levelLines: {layer, locked} or null: every border of a level, from the outlines' tile file, under all of these; layer is
//"regional_unit", "municipality" or "sector", locked the ids of the areas to draw grey; pass the same object until it changes.
//markers: [{id,lat,lon,zIndex}], each drawn by renderMarker(marker) as ordinary React content (a button, so it can be
//focused and named) pinned to its point; the map only places them. onViewChange({bounds,center,zoom,fitted}): after
//the map settles, bounds as [west,south,east,north], fitted the last fit with the center and zoom it led to, or null.
//fit: {bounds,maxZoom,key}: the map moves to show the whole box, no closer than maxZoom, whenever key changes.
//cooperative: false lets the wheel and one finger move a map that is the page's main content, rather than one inside a
//scrolling form
export default function MapView({center, zoom, pin=null, pinDefault=false, onPinChange, approxArea=null, outline=null,
                                 outlineKind="cadastre", outlineMuted=false, outlineOthers=null, lines=null, levelLines=null, label, className,
                                 markers=null, renderMarker, onViewChange, fit=null, cooperative=true}) {
    const { t, i18n } = useTranslation();
    const lang=i18n.resolvedLanguage==="en" ? "en" : "el";
    const containerRef=useRef(null);
    const mapRef=useRef(null);
    const markerRef=useRef(null);
    //the pin the map placed itself, so the parent echoing it back as the new center doesn't make the map jump
    const placedRef=useRef(null);
    const onPinChangeRef=useRef(onPinChange);
    const onViewChangeRef=useRef(onViewChange);
    //marker id → {element, marker}: the element is made on first render (the portal needs it), the map marker after
    const markerItems=useRef(new Map());
    //the last fit, with the center and zoom it led to, reported with each view
    const fittedRef=useRef(null);
    //a fit is cutting off the one before: where that got to isn't a view to report
    const interrupting=useRef(false);
    const areaRef=useRef(approxArea);
    const outlineRef=useRef({polygons:outline,kind:outlineKind,muted:outlineMuted,others:outlineOthers});
    const linesRef=useRef(lines);
    const levelLinesRef=useRef(levelLines);
    //whether the style takes new sources; map.isStyleLoaded() is also false whenever tiles are still coming
    const styleReady=useRef(false);
    const langRef=useRef(lang);
    const [failed,setFailed]=useState(false);
    //hidden until the first complete frame, then faded in, so the map doesn't build up in visible jumps
    const [drawn,setDrawn]=useState(false);
    const picker=Boolean(onPinChange);

    useEffect(()=>{
        onPinChangeRef.current=onPinChange;
        onViewChangeRef.current=onViewChange;
        areaRef.current=approxArea;
        outlineRef.current={polygons:outline,kind:outlineKind,muted:outlineMuted,others:outlineOthers};
        linesRef.current=lines;
        levelLinesRef.current=levelLines;
    });

    //created once; the effects below keep it in step with the props
    useEffect(()=>{
        const map=new maplibregl.Map({
            container:containerRef.current,
            style:buildStyle(TILES_URL,langRef.current),
            center:[center.lon,center.lat],
            zoom,
            minZoom:5,
            maxZoom:18,
            maxBounds:MAX_BOUNDS,
            dragRotate:false,
            pitchWithRotate:false,
            touchPitch:false,
            //the map sits inside scrolling forms and modals: the wheel and one finger keep scrolling the page
            cooperativeGestures:cooperative,
            //OSM's credit stays in view, never folded behind an info button
            attributionControl:{compact:false},
            locale:{
                "CooperativeGesturesHandler.WindowsHelpText":t('map.ctrlScroll'),
                "CooperativeGesturesHandler.MacHelpText":t('map.cmdScroll'),
                "CooperativeGesturesHandler.MobileHelpText":t('map.twoFingers'),
                "NavigationControl.ZoomIn":t('map.zoomIn'),
                "NavigationControl.ZoomOut":t('map.zoomOut'),
                "Marker.Title":t('map.pin')
            }
        });
        map.touchZoomRotate.disableRotation();
        map.addControl(new maplibregl.NavigationControl({showCompass:false}),"top-right");
        map.on("style.load",()=>{
            styleReady.current=true;
            drawArea(map,areaRef.current);
            drawOutline(map,outlineRef.current);
            drawLines(map,linesRef.current);
            drawLevelLines(map,levelLinesRef.current);
        });
        //moves before the first load (the opening fit) aren't reported; map.loaded() can't tell that apart, as it is
        //false whenever tiles are still coming, which is most moveends after a zoom
        let ready=false;
        map.once("load",()=>{
            ready=true;
            setDrawn(true);
            onViewChangeRef.current?.({...viewOf(map),fitted:fittedRef.current});
        });
        map.on("moveend",()=>{ if(ready && !interrupting.current) onViewChangeRef.current?.({...viewOf(map),fitted:fittedRef.current}); });
        map.on("click",(event)=>{
            if(!onPinChangeRef.current) return;
            const point={lat:event.lngLat.lat,lon:event.lngLat.lng};
            placedRef.current=point;
            onPinChangeRef.current(point.lat,point.lon);
        });
        //the tile file missing or refused (signed out): say so instead of leaving a blank box
        map.on("error",(event)=>{
            //the map works without the lines' file
            const lines=Object.values(LEVEL_LAYERS).some(kind=>event.sourceId===levelId(kind));
            if(!lines && (event.sourceId==="protomaps" || String(event.error?.message).includes("pmtiles"))) setFailed(true);
            console.log(event.error);
        });
        mapRef.current=map;
        const items=markerItems.current;
        return ()=>{
            map.remove();
            mapRef.current=null;
            styleReady.current=false;
            markerRef.current=null;
            items.forEach(item=>{ item.marker=null; });
        };
        //built once from the first props; the effects below follow later changes
        // eslint-disable-next-line react-hooks/exhaustive-deps
    },[]);

    useEffect(()=>{
        const map=mapRef.current;
        if(!map || langRef.current===lang) return;
        langRef.current=lang;
        map.setStyle(buildStyle(TILES_URL,lang));
    },[lang]);

    useEffect(()=>{
        const map=mapRef.current;
        if(!map) return;
        if(!pin){
            markerRef.current?.remove();
            markerRef.current=null;
            return;
        }
        if(!markerRef.current){
            markerRef.current=new maplibregl.Marker({color:token("--color-accent"),draggable:picker})
                .setLngLat([pin.lon,pin.lat])
                .addTo(map);
            markerRef.current.on("dragend",()=>{
                const {lat,lng}=markerRef.current.getLngLat();
                placedRef.current={lat,lon:lng};
                onPinChangeRef.current?.(lat,lng);
            });
        }
        else{
            markerRef.current.setLngLat([pin.lon,pin.lat]);
            markerRef.current.setDraggable(picker);
        }
        markerRef.current.getElement().classList.toggle("map-view-marker-default",pinDefault);
    },[pin?.lat,pin?.lon,picker,pinDefault]); // eslint-disable-line react-hooks/exhaustive-deps

    //the parent rounds a placed pin to 6 decimals, so "the pin the map placed" is compared to that precision
    useEffect(()=>{
        const map=mapRef.current;
        if(!map) return;
        const placed=placedRef.current && {lat:Math.round(placedRef.current.lat*1e6)/1e6,lon:Math.round(placedRef.current.lon*1e6)/1e6};
        if(samePoint(placed,center)) return;
        const at=map.getCenter();
        if(Math.abs(at.lat-center.lat)<1e-7 && Math.abs(at.lng-center.lon)<1e-7 && map.getZoom()===zoom) return;
        //flyTo jumps straight there under prefers-reduced-motion
        map.flyTo({center:[center.lon,center.lat],zoom,duration:800});
        //the parent builds a new center object every render, so only its numbers count
    },[center.lat,center.lon,zoom]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(()=>{
        const map=mapRef.current;
        if(map?.isStyleLoaded()) drawArea(map,approxArea);
    },[approxArea?.lat,approxArea?.lon,approxArea?.radius]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(()=>{
        //before the style is in, its style.load draws whatever outline is current by then
        if(mapRef.current && styleReady.current) drawOutline(mapRef.current,{polygons:outline,kind:outlineKind,muted:outlineMuted,others:outlineOthers});
    },[outline,outlineKind,outlineMuted,outlineOthers]);

    useEffect(()=>{
        if(mapRef.current && styleReady.current) drawLines(mapRef.current,lines);
    },[lines]);

    useEffect(()=>{
        if(mapRef.current && styleReady.current) drawLevelLines(mapRef.current,levelLines);
    },[levelLines]);

    //the markers: placed on the map once their elements exist, moved, and taken off when they leave the list
    useEffect(()=>{
        const map=mapRef.current;
        if(!map) return;
        const ids=new Set((markers ?? []).map(item=>item.id));
        for(const [id,item] of markerItems.current){
            if(!ids.has(id)){
                item.marker?.remove();
                markerItems.current.delete(id);
            }
        }
        for(const point of markers ?? []){
            const item=markerItems.current.get(point.id);
            if(!item) continue;
            if(!item.marker) item.marker=new maplibregl.Marker({element:item.element}).setLngLat([point.lon,point.lat]).addTo(map);
            else item.marker.setLngLat([point.lon,point.lat]);
            item.element.style.zIndex=point.zIndex ?? "";
        }
    });

    useEffect(()=>{
        const map=mapRef.current;
        if(!map || !fit?.bounds) return;
        const [west,south,east,north]=fit.bounds;
        const camera=map.cameraForBounds([[west,south],[east,north]],{padding:48,maxZoom:fit.maxZoom ?? 18});
        if(!camera) return;
        const zoom=Math.max(camera.zoom,map.getMinZoom());
        const center=maplibregl.LngLat.convert(camera.center);
        interrupting.current=true;
        map.stop();
        interrupting.current=false;
        fittedRef.current={...fit,zoom,center:{lat:center.lat,lon:center.lng}};
        map.flyTo({center,zoom,duration:800});
    },[fit?.key]); // eslint-disable-line react-hooks/exhaustive-deps

    //an element per marker for the portals below, made while rendering so the content can go in on the first pass
    const elementFor=(id)=>{
        let item=markerItems.current.get(id);
        if(!item){
            const element=document.createElement("div");
            element.className="map-view-marker-slot";
            item={element,marker:null};
            markerItems.current.set(id,item);
        }
        return item.element;
    }

    return (
        //shown on failure too, so a map that can't finish loading isn't left hidden behind the message
        <div className={`map-view${drawn || failed ? " map-view-drawn" : ""}${className ? ` ${className}` : ""}`}>
            <div ref={containerRef} className={picker ? "map-view-canvas map-view-picker" : "map-view-canvas"} role="region" aria-label={label}/>
            {failed && <p className="map-view-failed" role="status">{t('map.unavailable')}</p>}
            {markers && renderMarker && markers.map(point=>createPortal(renderMarker(point),elementFor(point.id),point.id))}
        </div>
    )
}
