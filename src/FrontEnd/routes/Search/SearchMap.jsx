import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import LazyMapView from "../../components/MapView/LazyMapView";
import { apiFetch } from "../../utils/apiClient";
import { useOutlines } from "./useOutlines";
import { useLevelLines } from "./useLevelLines";
import { useMapTrail } from "./useMapTrail";
import SearchMapTrail from "./SearchMapTrail";
import LockIcon from "./LockIcon";
import { clippedView, contains, paddedBox, requestBox, union } from "./mapBox";
import { LEVELS, closestZoom, levelAt, levelBelow } from "./mapLevels";
import { holdsListing, holdsPoint, pointsOf } from "./markerListings";
import { loadPlaces, placesView } from "./placesView";
import "./SearchMap.css";

//The search on a map: a pill per area with how many listings match there, the area level following the zoom
//(regions → regional units → municipalities → settlements → the listings' own points). Areas outside the viewer's
//plan are grey with a lock; a region's carries what an upgrade would add there. The counts come once per filter
//change (/search/areas); from the settlement level down the settlements and points come for
//the box around the view (/search/points)

//the whole country, for a plan that covers it (and the first frame, before the areas arrive)
const GREECE=[19.3,34.8,29.7,41.8];
const GREECE_CENTER={lat:38.3,lon:24.5};
//as wide as one points request may be: just under SEARCH_BBOX_MAX_* in property.service.js, so rounding can't pass it
const MAX_SPAN=[1.59,0.99];
//as many points as one circle's request may name (SEARCH_MAX_POINTS in property.service.js)
const MAX_CIRCLE_POINTS=200;

//the key of the fit a clicked card asks for
const FOCUS_KEY="listing:";

//two screen boxes (DOMRects) that overlap
const overlaps=(a,b)=>a.left<b.right && b.left<a.right && a.top<b.bottom && b.top<a.bottom;
//where a pill's name can go, in the order tried: it continues the pill on that side, and the upgrade badge on the other
const NAME_SIDES=["right","left"];
const besideOf=(pill,width,side)=>({top:pill.top,bottom:pill.bottom,
    left:side==="right" ? pill.right : pill.left-width,right:side==="right" ? pill.right+width : pill.left});

//where a point sits on the whole world's map at a zoom, in screen pixels (Web Mercator, MapLibre's 512px tiles): the
//distance between two markers depends on the zoom only, so panning never regroups them
const worldPixel=(lat,lon,zoom)=>{
    const size=512*2**zoom;
    const sin=Math.sin(lat*Math.PI/180);
    return {x:(lon+180)/360*size,y:(0.5-Math.log((1+sin)/(1-sin))/(4*Math.PI))*size};
}
//about how big a marker draws, without its name (the sizes in SearchMap.css)
const PILL_HEIGHT=22;
//an exact location's pin stands on its point, so its middle is half its height above it (rise). Its width here is less
//than the 27px it draws: MERGE_GAP covers the rest, so a pin beside a pill stays a pin unless they'd really touch
const PIN_SIZE={width:20,height:36,rise:18};
const digits=(count)=>String(count).length;
const markerSize=({kind,item})=>{
    if(kind==="point" && item.exact) return PIN_SIZE;
    const width=!item.locked ? digits(item.count)*7.5+14
        : item.lockedCount>0 ? (digits(item.lockedCount)+1)*7.5+28 : 0;
    return {width:Math.max(PILL_HEIGHT,width),height:PILL_HEIGHT,rise:0};
}
//pills closer than this count as overlapping: room for each one's click area, which reaches 2px past its edge
const MERGE_GAP=4;

//one pill for a group of overlapping ones: the biggest's place and name, everyone's listings
const mergedItem=(kind,items)=>{
    const [first]=items;
    const count=items.reduce((sum,item)=>sum+item.count,0);
    if(kind==="point") return {count,exact:false,members:items};
    const bounds=items.map(item=>item.bounds).filter(Boolean);
    return {...first,count,members:items,bounds:bounds.length ? union(bounds) : null,
        lockedCount:items.reduce((sum,item)=>sum+(item.lockedCount ?? 0),0)};
}

//pills that overlap at this zoom become one: the one with the most listings takes in every pill it touches,
//growing with what it takes, until none touches it; then the next biggest left does the same. Open and locked
//areas never mix, so a merged pill is wholly openable or wholly not
const mergeOverlapping=(markers,zoom)=>{
    const left=markers.map(marker=>({marker,...worldPixel(marker.lat,marker.lon,zoom),size:markerSize(marker)}))
        .sort((a,b)=>b.marker.weight-a.marker.weight);
    const merged=[];
    while(left.length){
        const seed=left.shift();
        const group=[seed];
        let size=seed.size;
        for(let grew=true;grew;){
            grew=false;
            for(let index=0;index<left.length;index++){
                const other=left[index];
                if(other.marker.locked!==seed.marker.locked) continue;
                if(Math.abs(other.x-seed.x)>=(size.width+other.size.width)/2+MERGE_GAP) continue;
                if(Math.abs((other.y-other.size.rise)-(seed.y-size.rise))>=(size.height+other.size.height)/2+MERGE_GAP) continue;
                group.push(other);
                left.splice(index--,1);
                const {kind}=seed.marker;
                size=markerSize({kind,item:mergedItem(kind,group.map(entry=>entry.marker.item))});
                grew=true;
            }
        }
        if(group.length===1){
            merged.push(seed.marker);
            continue;
        }
        const item=mergedItem(seed.marker.kind,group.map(entry=>entry.marker.item));
        merged.push({...seed.marker,item,zIndex:seed.marker.locked ? 1 : 10+item.count});
    }
    return merged;
}

//the outlines a pill stands for, as API paths: an area's border; a settlement's own; for listings, the cadastre
//sector their neighbourhood's point is in, or their settlement's outline where there is no sector. Listings with no one
//neighbourhood sit on their settlement's point, which says nothing about the sector, so they get the settlement's.
//None for an exact pin
const outlinePaths=({kind,item})=>{
    const parts=item.members ?? [item];
    if(kind==="area" || kind==="settlement") return parts.map(part=>`/api/location/${part.id}/outline`);
    return parts.filter(part=>!part.exact && part.place_id).map(part=>part.neighbourhood_name
        ? `/api/location/sector?lat=${part.lat}&lon=${part.lon}&settlement=${part.settlement_id}`
        : `/api/location/${part.place_id}/outline`);
}
//the settlement outlines inside a municipality's pill, as API paths
const settlementPaths=({kind,item})=>kind==="area" && item.level==="municipality"
    ? (item.members ?? [item]).map(part=>`/api/location/${part.id}/settlement-outlines`) : [];
//a pill's outline as the map draws it: its paths, whose data it is, and grey for an area outside the plan
const outlineOf=(marker)=>({paths:outlinePaths(marker),kind:marker.kind==="area" ? "area" : "cadastre",muted:Boolean(marker.locked),
    settlementPaths:settlementPaths(marker),townPaths:[]});
const NO_OUTLINE={paths:[],settlementPaths:[],townPaths:[],kind:"cadastre",muted:false};

//the pin a broker places on the property form (MapLibre's own marker, without its shadow), its tip at the bottom middle;
//several listings at the one spot show their count in its white circle
function PinIcon({count}) {
    return (
        <svg width="27" height="36" viewBox="0 0 27 36" aria-hidden="true" focusable="false">
            <path className="search-map-pin-shape" d="M27,13.5C27,19.07 20.25,27 14.75,34.5C14.02,35.5 12.98,35.5 12.25,34.5C6.75,27 0,19.22 0,13.5C0,6.04 6.04,0 13.5,0C20.96,0 27,6.04 27,13.5Z"/>
            <circle className="search-map-pin-hole" cx="13.5" cy="13.5" r={count>1 ? 10 : 5.5}/>
            {count>1 && <text className="search-map-pin-count" x="13.5" y="13.5" textAnchor="middle" dominantBaseline="central">{count}</text>}
        </svg>
    )
}

//query: the search's filters as a query string (no places, sort or paging: each pill keeps its own count).
//places: the ids of the places picked in the search bar, which the map goes to
//the listings themselves are in the column beside the map (useMapListings): onBox takes the box they're wanted for, null
//too far out; circle is the one showing there, onCircle(circle) a click on another, onCircleGone when a new place or
//zooming out lets go of it. onMunicipality takes the {id,name} the map is zoomed in to, null at the other levels. lit: the listing to light up; focused: {property,key}, the one to go to
function SearchMap({query,places,onBox,onMunicipality,circle,onCircle,onCircleGone,lit,focused}) {
    const { t } = useTranslation();
    const [areas,setAreas]=useState(null);
    const [areasFailed,setAreasFailed]=useState(false);
    const [view,setView]=useState(null);
    //{query, box, settlements, points, truncated}: the last points answer, for the box it was asked for
    const [pointsData,setPointsData]=useState(null);
    const [fit,setFit]=useState(null);
    //the locked area whose panel is open (a merged one's parts in its members)
    const [selected,setSelected]=useState(null);
    const [retry,setRetry]=useState(0);
    //the map first fits the picked places or, without any, the viewer's plan (zoneBounds); after that only a change
    //of places moves it, so filter changes leave the view where the broker put it
    const fitted=useRef(false);
    const zoneBounds=useRef(GREECE);
    const latestPoints=useRef(0);
    //the marker that opened the panel, to give focus back when it closes
    const opener=useRef(null);
    const panelRef=useRef(null);
    const rootRef=useRef(null);
    //the outline drawn is the pill's under the pointer or focus, else the last one clicked's, which is all a
    //touch screen has. picked: an outlineOf() with the levels it stays up for
    const [hovered,setHovered]=useState(null);
    const [picked,setPicked]=useState(null);
    //pill id → {side, shown}: the side its name goes, and whether there's room to keep it up (else on hover/focus)
    const [named,setNamed]=useState(()=>new Map());

    useEffect(()=>{
        let current=true;
        setAreasFailed(false);
        setSelected(null);
        apiFetch(`/api/property/search/areas?${query}`)
            .then(res=>{
                if(!current) return;
                if(res.success!==true) throw new Error(res.message);
                const open=res.areas.filter(area=>area.level==="regional_unit" && !area.locked && area.bounds);
                zoneBounds.current=res.all || open.length===0 ? GREECE : union(open.map(area=>area.bounds));
                setAreas(res.areas);
            })
            .catch(e=>{
                if(!current) return;
                console.log(e);
                setAreasFailed(true);
            });
        return ()=>{ current=false; };
    },[query,retry]);

    const placesKey=places.join("|");
    const areasReady=areas!==null;
    useEffect(()=>{
        if(!areasReady) return;
        const fitZone=()=>{
            if(fitted.current) return;
            fitted.current=true;
            setFit({bounds:zoneBounds.current,maxZoom:10,key:"zone"});
        }
        if(!placesKey){
            //the last one removed: the map stays, without its outline
            setPicked(current=>current?.fromSearch ? null : current);
            fitZone();
            return;
        }
        let current=true;
        loadPlaces(placesKey.split("|"),areas)
            .then(found=>{
                if(!current) return;
                if(found.length===0) return fitZone();
                fitted.current=true;
                const shown=placesView(found,areas,MAX_SPAN);
                setSelected(null);
                onCircleGone();
                setPicked({...shown.outline,fromSearch:true});
                setFit({...shown.fit,key:`places:${placesKey}:${Date.now()}`});
            })
            .catch(e=>{
                if(!current) return;
                console.log(e);
                fitZone();
            });
        return ()=>{ current=false; };
        //a filter change brings new counts, not new areas, and must not move the map
        // eslint-disable-next-line react-hooks/exhaustive-deps
    },[placesKey,areasReady]);

    //the level follows the zoom, except that a clicked pill's next level holds from the zoom its fit led to, however
    //far out that is; zooming out from there lets go of it
    const zoomLevel=view ? levelAt(view.zoom) : "region";
    const heldLevel=view?.fitted?.level && view.zoom>=view.fitted.zoom-0.05 ? view.fitted.level : "region";
    const level=LEVELS[Math.max(LEVELS.indexOf(zoomLevel),LEVELS.indexOf(heldLevel))];
    const needsPoints=level==="settlement" || level==="point";
    const trail=useMapTrail(view,level,areas);
    //zoomed in to a municipality, its settlements' pills showing: the listings are all of its own, on the map or not
    const municipality=level==="settlement" ? trail.find(area=>area.level==="municipality") : undefined;

    //from the settlement level down, the settlements and points around the view, unless the last answer already covers it
    useEffect(()=>{
        if(!view || !needsPoints) return;
        const seen=clippedView(view.bounds,MAX_SPAN);
        if(pointsData && pointsData.query===query && contains(pointsData.box,seen)) return;
        const box=paddedBox(seen,MAX_SPAN);
        const requestId=++latestPoints.current;
        apiFetch(`/api/property/search/points?${query}${query ? "&" : ""}bbox=${box.join(",")}`)
            .then(res=>{
                if(requestId!==latestPoints.current) return;
                if(res.success!==true) throw new Error(res.message);
                setPointsData({query,box,settlements:res.settlements,points:res.points,truncated:res.truncated});
            })
            .catch(e=>{
                if(requestId===latestPoints.current) console.log(e);
            });
        //pointsData is what this effect sets; reading it here only decides whether to ask again
        // eslint-disable-next-line react-hooks/exhaustive-deps
    },[view,query,needsPoints]);

    //what the listings column shows: the municipality, or the box the pills cover. After a card's click it stays as it
    //was until the map is moved again (the next card's click finds it where the last one's led), or the cards would
    //narrow to the ones around the clicked one
    useEffect(()=>{
        if(!view) return;
        const {fitted,center,zoom}=view;
        const still=focused && fitted?.key.startsWith(FOCUS_KEY) && Math.abs(fitted.zoom-zoom)<0.01
            && Math.abs(fitted.center.lat-center.lat)<1e-4 && Math.abs(fitted.center.lon-center.lon)<1e-4;
        if(still) return;
        const [west,south,east,north]=view.bounds;
        const fits=east-west<=MAX_SPAN[0] && north-south<=MAX_SPAN[1];
        onBox(needsPoints || fits ? requestBox(clippedView(view.bounds,MAX_SPAN)) : null);
        onMunicipality(municipality ? {id:municipality.id,name:municipality.name} : null);
        //onBox and onMunicipality are state setters; the id stands for the municipality
        // eslint-disable-next-line react-hooks/exhaustive-deps
    },[view,needsPoints,focused,municipality?.id]);

    //the circles of listings are gone from the map: so is the one picked
    useEffect(()=>{
        if(level!=="point") onCircleGone();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    },[level]);

    //a clicked card: its circle in the middle, close enough for the listings' own points
    useEffect(()=>{
        if(!focused) return;
        const {search_lat:lat,search_lon:lon}=focused.property;
        if(lat===null) return;
        setSelected(null);
        setFit({bounds:[lon,lat,lon,lat],maxZoom:Math.max(closestZoom("point"),view?.zoom ?? 0),level:"point",key:FOCUS_KEY+focused.key});
        //under the header on small screens
        rootRef.current?.scrollIntoView({block:"nearest"});
        //only a click moves the map, not the view it leads to
        // eslint-disable-next-line react-hooks/exhaustive-deps
    },[focused]);

    useEffect(()=>{
        if(selected) panelRef.current?.focus();
    },[selected]);

    //after each move, place the names: pills with more listings first (open before locked), each name tried right and
    //left of its count, with the upgrade badge on the other side, and kept where neither covers another pill, or a name
    //or badge placed before it, nor runs off the map. The rest show on hover/focus, on a side that's inside the map
    useEffect(()=>{
        const root=rootRef.current;
        if(!root) return;
        const map=root.getBoundingClientRect();
        const widthOf=(element,selector)=>element.querySelector(selector)?.getBoundingClientRect().width ?? 0;
        const pills=[...root.querySelectorAll(".search-map-pill[data-id]")].map(element=>({
            id:element.dataset.id,weight:Number(element.dataset.weight),pill:element.getBoundingClientRect(),
            name:widthOf(element,".search-map-name"),badge:widthOf(element,".search-map-badge")
        })).sort((a,b)=>b.weight-a.weight);
        const taken=pills.map(item=>({id:item.id,box:item.pill}));
        const placed=new Map();
        for(const {id,pill,name,badge} of pills){
            const spots=NAME_SIDES.map(side=>({side,name:besideOf(pill,name,side),
                badge:badge ? besideOf(pill,badge,side==="right" ? "left" : "right") : null}));
            const inside=spots.filter(spot=>spot.name.left>=map.left && spot.name.right<=map.right);
            const free=inside.find(spot=>[spot.name,spot.badge].every(part=>
                !part || !taken.some(other=>other.id!==id && overlaps(other.box,part))));
            const spot=free ?? inside[0] ?? spots[0];
            placed.set(id,{side:spot.side,shown:Boolean(free)});
            if(free) taken.push({id,box:spot.name});
            if(spot.badge) taken.push({id,box:spot.badge});
        }
        setNamed(previous=>previous.size===placed.size && [...placed].every(([id,{side,shown}])=>
            previous.get(id)?.side===side && previous.get(id).shown===shown) ? previous : placed);
        //the markers are drawn from these: the names only need placing again when they or the view change
    },[view,areas,pointsData]);

    const closePanel=()=>{
        setSelected(null);
        if(opener.current?.isConnected) opener.current.focus();
    }
    const openLocked=(event,area)=>{
        opener.current=event.currentTarget;
        setSelected(area);
    }

    const pointsReady=pointsData && pointsData.query===query;
    //zoomed in before the settlements and points have come: the municipalities stay up meanwhile
    const shownLevel=needsPoints && !pointsReady ? "municipality" : level;

    const zoom=view?.zoom ?? 6;
    //weight: which pill leads when they merge (and names first); locked ones by what an upgrade would add
    const markers=useMemo(()=>{
        let markers=[];
        if(shownLevel==="settlement"){
            markers=pointsData.settlements.map(settlement=>({id:`s:${settlement.id}`,lat:settlement.lat,lon:settlement.lon,
                zIndex:10+settlement.count,weight:settlement.count,kind:"settlement",item:settlement}));
        }
        else if(shownLevel==="point"){
            markers=pointsData.points.map(point=>({id:`p:${point.lat},${point.lon}`,lat:point.lat,lon:point.lon,
                zIndex:10+point.count,weight:point.count,kind:"point",item:point}));
        }
        else if(areas){
            markers=areas.filter(area=>area.level===shownLevel && area.point && (area.locked || area.count>0))
                .map(area=>({id:area.id,lat:area.point.lat,lon:area.point.lon,locked:Boolean(area.locked),
                    weight:area.locked ? area.lockedCount ?? 0 : area.count,
                    //bigger counts on top; locked areas under the open ones
                    zIndex:area.locked ? 1 : 10+area.count,kind:"area",item:area}));
        }
        return mergeOverlapping(markers,zoom);
    },[shownLevel,pointsData,areas,zoom]);

    //looked up in what's on the map now: a pill that left under the pointer sends no mouseleave or blur, so it's
    //forgotten here, or its outline would be back with the pill when nothing points at it any more
    const hoveredMarker=markers.find(marker=>marker.id===hovered);
    const hoverGone=hovered!==null && !hoveredMarker;
    useEffect(()=>{
        if(hoverGone) setHovered(null);
    },[hoverGone]);
    const hoveredOutline=hoveredMarker ? outlineOf(hoveredMarker) : NO_OUTLINE;
    const pickedOutline=picked?.levels.includes(shownLevel) ? picked : NO_OUTLINE;
    const shownOutline=hoveredOutline.paths.length ? hoveredOutline : pickedOutline;
    const outline=useOutlines(shownOutline.paths);
    //the settlements of the municipality in focus only, while the municipalities' pills show
    const settlements=useOutlines(level==="municipality" ? shownOutline.settlementPaths : []);
    //the towns picked in the search bar along with whole areas: the same outline, with another credit
    const towns=useOutlines(shownOutline.townPaths);
    const levelLines=useLevelLines(level,areas);
    const lines=useMemo(()=>settlements && [{kind:"cadastre",shapes:[{polygons:settlements,muted:shownOutline.muted}]}],
        [settlements,shownOutline.muted]);
    const pick=(marker,levels)=>setPicked({...outlineOf(marker),levels});
    const leave=(id)=>setHovered(current=>current===id ? null : current);
    const hoverProps=(id)=>({onMouseEnter:()=>setHovered(id),onMouseLeave:()=>leave(id),
        onFocus:()=>setHovered(id),onBlur:()=>leave(id)});

    //a click on an area or settlement goes one level down, with the whole of it in view: no closer than the next
    //level's band, but as far out as it takes (that level then shows all the same, see heldLevel).
    //areaId: the one area it shows, for the breadcrumbs
    const zoomInto=(bounds,fromLevel,areaId=null)=>{
        const nextLevel=levelBelow(fromLevel);
        setFit({bounds,maxZoom:closestZoom(nextLevel),level:nextLevel,areaId,key:`${fromLevel}:${bounds.join(",")}:${Date.now()}`});
    }

    //its border stays up from its own level to the one the click leads to
    const openArea=(marker)=>{
        const {item}=marker;
        pick(marker,[item.level,levelBelow(item.level)]);
        //a merged pill: the area its parts share, if they do
        const {parentId}=item;
        const shared=item.members?.every(member=>member.parentId===parentId) ? parentId : null;
        zoomInto(item.bounds,item.level,item.members ? shared : item.id);
    }

    //a breadcrumb: the same view a click on that area's pill leads to, or the whole country (null)
    const openCrumb=(area)=>{
        setSelected(null);
        if(area) return openArea({kind:"area",item:area,locked:area.locked});
        setPicked(null);
        setFit({bounds:GREECE,maxZoom:closestZoom("region"),level:"region",key:`country:${Date.now()}`});
    }

    //a click on listings: the column shows them, or for more points than one request may name, the map goes closer
    const openListings=(marker,title)=>{
        pick(marker,["settlement","point"]);
        setSelected(null);
        const points=pointsOf(marker);
        if(points.length<=MAX_CIRCLE_POINTS) return onCircle({title,points});
        setFit({bounds:union(points.map(({lat,lon})=>[lon,lat,lon,lat])),maxZoom:18,level:"point",key:`points:${Date.now()}`});
    }

    const litListing=lit ?? focused?.property;
    const litClass=(marker)=>litListing && holdsListing(marker,litListing) ? " is-lit" : "";
    const nameClass=(id)=>`${named.get(id)?.shown ? " named" : ""} name-${named.get(id)?.side ?? NAME_SIDES[0]}`;

    const placeName=(point)=>[point.neighbourhood_name,point.settlement_name].filter(Boolean).join(", ");
    //a point's place as one line: its place, or for an exact pin its settlement
    const pointPlace=(point)=>point.exact ? point.settlement_name || t('map.search.exactTitle') : placeName(point);
    //a merged pill shows the biggest's name and how many more it holds; read out, every name
    const shownName=(item)=>item.members ? `${item.name} +${item.members.length-1}` : item.name;
    const allNames=(item)=>item.members ? item.members.map(member=>member.name).join(", ") : item.name;

    const renderMarker=(marker)=>{
        const {kind,item}=marker;
        if(kind==="point"){
            const isSelected=Boolean(circle) && holdsPoint(marker,circle.points);
            const title=item.members ? t('map.search.placesTitle',{count:item.members.length})
                : item.exact ? [t('map.search.exactTitle'),item.settlement_name].filter(Boolean).join(" · ") : placeName(item);
            const label=item.members
                ? t('map.search.pointLabel',{place:item.members.map(pointPlace).join("; "),count:item.count})
                : item.exact
                ? t('map.search.exactLabel',{count:item.count})
                : t('map.search.pointLabel',{place:placeName(item),count:item.count});
            return (
                <button type="button" aria-label={label} aria-pressed={isSelected} {...hoverProps(marker.id)}
                    className={`search-map-point${item.exact ? " exact" : ""}${isSelected ? " is-selected" : ""}${litClass(marker)}`}
                    onClick={()=>openListings(marker,title)}>
                    {item.exact ? <PinIcon count={item.count}/> : item.count}
                </button>
            )
        }
        if(kind==="settlement"){
            return (
                <button type="button" className={`search-map-pill${nameClass(marker.id)}${litClass(marker)}`} data-id={marker.id} data-weight={item.count}
                    aria-label={t('map.search.areaLabel',{name:allNames(item),count:item.count})} {...hoverProps(marker.id)}
                    onClick={()=>{ pick(marker,["settlement","point"]); zoomInto(item.bounds,"settlement"); }}>
                    <span className="search-map-count">{item.count}</span>
                    <span className="search-map-name" aria-hidden="true">{shownName(item)}</span>
                </button>
            )
        }
        //an area: its name in the pill when there's room (see the names effect), else on hover/focus
        if(item.locked){
            const upgrade=item.lockedCount>0;
            return (
                <button type="button" className={`search-map-pill locked${nameClass(marker.id)}`} data-id={marker.id} data-weight={-1}
                    aria-label={upgrade ? t('map.search.lockedCountLabel',{name:allNames(item),count:item.lockedCount}) : t('map.search.lockedLabel',{name:allNames(item)})}
                    {...hoverProps(marker.id)}
                    onClick={(event)=>{ pick(marker,[item.level]); openLocked(event,item); }}>
                    <LockIcon/>
                    {upgrade && <span className="search-map-upgrade">+{item.lockedCount}</span>}
                    <span className="search-map-name" aria-hidden="true">{shownName(item)}</span>
                </button>
            )
        }
        const label=item.lockedCount>0
            ? t('map.search.areaUpgradeLabel',{name:allNames(item),count:item.count,more:item.lockedCount})
            : t('map.search.areaLabel',{name:allNames(item),count:item.count});
        return (
            <button type="button" className={`search-map-pill${nameClass(marker.id)}${litClass(marker)}`}
                data-id={marker.id} data-weight={item.count}
                aria-label={label} {...hoverProps(marker.id)} onClick={()=>item.bounds && openArea(marker)}>
                <span className="search-map-count">{item.count}</span>
                {item.lockedCount>0 && <span className="search-map-badge"><LockIcon/>+{item.lockedCount}</span>}
                <span className="search-map-name" aria-hidden="true">{shownName(item)}</span>
            </button>
        )
    }

    return (
        <div ref={rootRef} className="search-map" onKeyDown={(event)=>{ if(event.key==="Escape" && selected) closePanel(); }}>
            <LazyMapView className="search-map-view" center={GREECE_CENTER} zoom={6} cooperative={false}
                label={t('map.search.title')} markers={markers} renderMarker={renderMarker}
                onViewChange={setView} fit={fit}
                outline={outline} outlineKind={shownOutline.kind} outlineMuted={shownOutline.muted} outlineOthers={towns} lines={lines} levelLines={levelLines}/>

            <div className="search-map-top">
                {areas && <SearchMapTrail trail={trail} onOpen={openCrumb}/>}
                {(areasFailed || !areas || (pointsReady && pointsData.truncated && shownLevel===level)) &&
                    <div className="search-map-status" role="status">
                        {areasFailed
                            ? <>{t('map.search.error')} <button type="button" onClick={()=>setRetry(count=>count+1)}>{t('search.retry')}</button></>
                            : !areas ? t('common.loading') : t('map.search.truncated')}
                    </div>}
            </div>

            {selected &&
                <section className="search-map-panel" aria-labelledby="search-map-panel-title">
                    <header className="search-map-panel-header">
                        <h3 id="search-map-panel-title" ref={panelRef} tabIndex={-1}>{allNames(selected)}</h3>
                        <button type="button" className="search-map-panel-close" aria-label={t('map.search.close')} onClick={closePanel}>
                            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.6"/></svg>
                        </button>
                    </header>
                    <p>{t('map.search.lockedText')}</p>
                    {selected.lockedCount>0 && <p>{t('map.search.lockedCount',{count:selected.lockedCount})}</p>}
                    <p><Link to="/pricing">{t('search.zone.seePlans')}</Link></p>
                </section>}
        </div>
    )
}

export default SearchMap
