import { useEffect, useRef, useState } from "react";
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
protocol.add(new PMTiles(new FetchSource(TILES_URL,new Headers(),"include")));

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

const samePoint=(a,b)=>a && b && a.lat===b.lat && a.lon===b.lon;

//center/zoom: where to look; the map flies there whenever they change (except to a pin the map just placed itself).
//pin: {lat,lon} or null; pinDefault: the pin is a stand-in (drawn faded) until one is placed by hand.
//onPinChange(lat,lon): when given, the map is a picker (a click or a drag sets the pin).
//approxArea: {lat,lon,radius} in metres, drawn as a soft circle. label: the map's accessible name
export default function MapView({center, zoom, pin=null, pinDefault=false, onPinChange, approxArea=null, label, className}) {
    const { t, i18n } = useTranslation();
    const lang=i18n.resolvedLanguage==="en" ? "en" : "el";
    const containerRef=useRef(null);
    const mapRef=useRef(null);
    const markerRef=useRef(null);
    //the pin the map placed itself, so the parent echoing it back as the new center doesn't make the map jump
    const placedRef=useRef(null);
    const onPinChangeRef=useRef(onPinChange);
    const areaRef=useRef(approxArea);
    const langRef=useRef(lang);
    const [failed,setFailed]=useState(false);
    //hidden until the first complete frame, then faded in, so the map doesn't build up in visible jumps
    const [drawn,setDrawn]=useState(false);
    const picker=Boolean(onPinChange);

    useEffect(()=>{
        onPinChangeRef.current=onPinChange;
        areaRef.current=approxArea;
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
            cooperativeGestures:true,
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
        map.on("style.load",()=>drawArea(map,areaRef.current));
        map.once("load",()=>setDrawn(true));
        map.on("click",(event)=>{
            if(!onPinChangeRef.current) return;
            const point={lat:event.lngLat.lat,lon:event.lngLat.lng};
            placedRef.current=point;
            onPinChangeRef.current(point.lat,point.lon);
        });
        //the tile file missing or refused (signed out): say so instead of leaving a blank box
        map.on("error",(event)=>{
            if(event.sourceId==="protomaps" || String(event.error?.message).includes("pmtiles")) setFailed(true);
            console.log(event.error);
        });
        mapRef.current=map;
        return ()=>{
            map.remove();
            mapRef.current=null;
            markerRef.current=null;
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

    return (
        //shown on failure too, so a map that can't finish loading isn't left hidden behind the message
        <div className={`map-view${drawn || failed ? " map-view-drawn" : ""}${className ? ` ${className}` : ""}`}>
            <div ref={containerRef} className={picker ? "map-view-canvas map-view-picker" : "map-view-canvas"} role="region" aria-label={label}/>
            {failed && <p className="map-view-failed" role="status">{t('map.unavailable')}</p>}
        </div>
    )
}
