import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import LazyMapView from "../../components/MapView/LazyMapView";
import PropertyDetailsProvider from "../../components/PropertyDetailsContext/PropertyDetailsContext";
import PropertyDetailsButtonModal from "../../components/PropertyDetailsButtonModal/PropertyDetailsButtonModal";
import { apiFetch } from "../../utils/apiClient";
import { valueLabel } from "../../utils/valueLabels";
import { formatArea } from "../../utils/area";
import { hasBedrooms } from "../../utils/propertyTypes";
import { useOutlines } from "./useOutlines";
import "./SearchMap.css";

//The search on a map: a circle per area with how many listings match there, the area level following the zoom
//(regions → regional units → municipalities → settlements → the listings' own points). Areas outside the viewer's
//plan are grey with a lock; a region's carries what an upgrade would add there. The counts come once per filter
//change (/search/areas); from the settlement level down the settlements and points come for
//the box around the view (/search/points)

//the whole country, for a plan that covers it (and the first frame, before the areas arrive)
const GREECE=[19.3,34.8,29.7,41.8];
const GREECE_CENTER={lat:38.3,lon:24.5};
//each level's circles show below its zoom limit
const BANDS=[["region",7],["regional_unit",9],["municipality",11],["settlement",14],["point",Infinity]];
const levelAt=(zoom)=>BANDS.find(([,limit])=>zoom<limit)[0];
const LEVELS=BANDS.map(([name])=>name);
const levelBelow=(level)=>LEVELS[LEVELS.indexOf(level)+1];
//the closest a click on a settlement lands
const POINTS_ZOOM=14;
//the points request asks for twice the view each way, so small moves need no new one, but no wider than the server
//takes (just under SEARCH_BBOX_MAX_* in property.service.js, so rounding can't pass it) or outside its limits
const MAX_SPAN=[1.59,0.99];
const LIMITS=[17,33,32,43];

//the view, or its middle where a big municipality's view is wider than one request may be
const clippedView=([west,south,east,north])=>{
    const halfWidth=Math.min(east-west,MAX_SPAN[0])/2, halfHeight=Math.min(north-south,MAX_SPAN[1])/2;
    const lon=(west+east)/2, lat=(south+north)/2;
    return [lon-halfWidth,lat-halfHeight,lon+halfWidth,lat+halfHeight];
}
const paddedBox=([west,south,east,north])=>{
    const width=east-west, height=north-south;
    const halfWidth=Math.min(width,MAX_SPAN[0]/2), halfHeight=Math.min(height,MAX_SPAN[1]/2);
    const lon=(west+east)/2, lat=(south+north)/2;
    const round=(value)=>Number(value.toFixed(5));
    return [Math.max(lon-halfWidth,LIMITS[0]),Math.max(lat-halfHeight,LIMITS[1]),
            Math.min(lon+halfWidth,LIMITS[2]),Math.min(lat+halfHeight,LIMITS[3])].map(round);
}
const contains=(outer,[west,south,east,north])=>
    outer[0]<=west && outer[1]<=south && outer[2]>=east && outer[3]>=north;

//the box around a set of boxes
const union=(boxes)=>boxes.reduce((all,box)=>all
    ? [Math.min(all[0],box[0]),Math.min(all[1],box[1]),Math.max(all[2],box[2]),Math.max(all[3],box[3])]
    : box,null);

//two screen boxes (DOMRects) that overlap
const overlaps=(a,b)=>a.left<b.right && b.left<a.right && a.top<b.bottom && b.top<a.bottom;
//where a name can sit around its circle, in the order tried; the gaps match .search-map-name's in SearchMap.css
const NAME_GAP=2, NAME_SIDE_GAP=4;
const NAME_SPOTS={
    below:(circle,width,height)=>({left:(circle.left+circle.right-width)/2,top:circle.bottom+NAME_GAP,width,height}),
    above:(circle,width,height)=>({left:(circle.left+circle.right-width)/2,top:circle.top-NAME_GAP-height,width,height}),
    right:(circle,width,height)=>({left:circle.right+NAME_SIDE_GAP,top:(circle.top+circle.bottom-height)/2,width,height}),
    left:(circle,width,height)=>({left:circle.left-NAME_SIDE_GAP-width,top:(circle.top+circle.bottom-height)/2,width,height})
};
const box=({left,top,width,height})=>({left,top,right:left+width,bottom:top+height});
//the part of a circle a name may not cover: its count (or lock), not its outer ring
const coreOf=(element,circle)=>{
    const count=element.querySelector(".search-map-count");
    if(count) return count.getBoundingClientRect();
    const inset=Math.min(6,(circle.right-circle.left)/4);
    return {left:circle.left+inset,top:circle.top+inset,right:circle.right-inset,bottom:circle.bottom-inset};
}

//a circle grows with its count, slowly, so one with 500 listings doesn't bury its neighbours
const circleSize=(count)=>Math.round(Math.min(64,32+7*Math.log2(1+count)));

//where a point sits on the whole world's map at a zoom, in screen pixels (Web Mercator, MapLibre's 512px tiles): the
//distance between two markers depends on the zoom only, so panning never regroups them
const worldPixel=(lat,lon,zoom)=>{
    const size=512*2**zoom;
    const sin=Math.sin(lat*Math.PI/180);
    return {x:(lon+180)/360*size,y:(0.5-Math.log((1+sin)/(1-sin))/(4*Math.PI))*size};
}
//about how wide a marker draws (the sizes in SearchMap.css), half of it taken as its radius
const digits=(count)=>String(count).length;
const markerRadius=({kind,item})=>{
    if(kind==="point") return Math.max(item.exact ? 24 : 28,digits(item.count)*7+18)/2;
    if(item.locked) return (item.lockedCount>0 ? Math.max(28,(digits(item.lockedCount)+1)*7+28) : 28)/2;
    return Math.max(circleSize(item.count),digits(item.count)*8.5+12)/2;
}
//circles closer than this beyond touching count as overlapping
const MERGE_GAP=2;

//one circle for a group of overlapping ones: the biggest's place and name, everyone's listings
const mergedItem=(kind,items)=>{
    const [first]=items;
    const count=items.reduce((sum,item)=>sum+item.count,0);
    if(kind==="point") return {count,exact:false,members:items};
    const bounds=items.map(item=>item.bounds).filter(Boolean);
    return {...first,count,members:items,bounds:bounds.length ? union(bounds) : null,
        lockedCount:items.reduce((sum,item)=>sum+(item.lockedCount ?? 0),0)};
}

//circles that overlap at this zoom become one: the one with the most listings takes in every circle it touches,
//growing with what it takes, until none touches it; then the next biggest left does the same. Open and locked
//areas never mix, so a merged circle is wholly openable or wholly not
const mergeOverlapping=(markers,zoom)=>{
    const left=markers.map(marker=>({marker,...worldPixel(marker.lat,marker.lon,zoom),radius:markerRadius(marker)}))
        .sort((a,b)=>b.marker.weight-a.marker.weight);
    const merged=[];
    while(left.length){
        const seed=left.shift();
        const group=[seed];
        let radius=seed.radius;
        for(let grew=true;grew;){
            grew=false;
            for(let index=0;index<left.length;index++){
                const other=left[index];
                if(other.marker.locked!==seed.marker.locked) continue;
                if(Math.hypot(other.x-seed.x,other.y-seed.y)>=radius+other.radius+MERGE_GAP) continue;
                group.push(other);
                left.splice(index--,1);
                const {kind}=seed.marker;
                radius=markerRadius({kind,item:mergedItem(kind,group.map(entry=>entry.marker.item))});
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

//the outlines a circle stands for, as API paths: an area's border; a settlement's own; for listings, the cadastre
//sector their neighbourhood's point is in. Listings with no one neighbourhood sit on their settlement's point, which
//says nothing about the sector, so they get the settlement's. None for an exact pin
const outlinePaths=({kind,item})=>{
    const parts=item.members ?? [item];
    if(kind==="area" || kind==="settlement") return parts.map(part=>`/api/location/${part.id}/outline`);
    return parts.filter(part=>!part.exact && part.place_id).map(part=>part.neighbourhood_name
        ? `/api/location/sector?lat=${part.lat}&lon=${part.lon}`
        : `/api/location/${part.place_id}/outline`);
}
//a circle's outline as the map draws it: its paths, whose data it is, and grey for an area outside the plan
const outlineOf=(marker)=>({paths:outlinePaths(marker),kind:marker.kind==="area" ? "area" : "cadastre",muted:Boolean(marker.locked)});
const NO_OUTLINE={paths:[],kind:"cadastre",muted:false};

function LockIcon() {
    return (
        <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
            <path fill="currentColor" d="M8 1a3.5 3.5 0 0 0-3.5 3.5V7H4a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V8a1 1 0 0 0-1-1h-.5V4.5A3.5 3.5 0 0 0 8 1zm2 6H6V4.5a2 2 0 1 1 4 0V7z"/>
        </svg>
    )
}

//query: the search's filters as a query string (no places, sort or paging: each circle keeps its own count)
function SearchMap({query}) {
    const { t } = useTranslation();
    const [areas,setAreas]=useState(null);
    const [areasFailed,setAreasFailed]=useState(false);
    const [view,setView]=useState(null);
    //{query, box, settlements, points, truncated}: the last points answer, for the box it was asked for
    const [pointsData,setPointsData]=useState(null);
    const [fit,setFit]=useState(null);
    //the open panel: {kind:"point", id, point} or {kind:"locked", area} (a merged one's parts in its members)
    const [selected,setSelected]=useState(null);
    const [retry,setRetry]=useState(0);
    //the map first fits the viewer's plan, once; later filter changes leave the view where the broker put it
    const fitted=useRef(false);
    const latestPoints=useRef(0);
    //the marker that opened the panel, to give focus back when it closes
    const opener=useRef(null);
    const panelRef=useRef(null);
    const rootRef=useRef(null);
    //the outline drawn is the circle's under the pointer or focus, else the last one clicked's, which is all a
    //touch screen has. picked: an outlineOf() with the levels it stays up for
    const [hovered,setHovered]=useState(null);
    const [picked,setPicked]=useState(null);
    //circle id → where its name shows (below, above, right, left): those that fit without covering another circle's
    //count or a name or badge already there
    const [named,setNamed]=useState(()=>new Map());

    useEffect(()=>{
        let current=true;
        setAreasFailed(false);
        setSelected(null);
        apiFetch(`/api/property/search/areas?${query}`)
            .then(res=>{
                if(!current) return;
                if(res.success!==true) throw new Error(res.message);
                setAreas(res.areas);
                if(!fitted.current){
                    fitted.current=true;
                    const open=res.areas.filter(area=>area.level==="regional_unit" && !area.locked && area.bounds);
                    const bounds=res.all || open.length===0 ? GREECE : union(open.map(area=>area.bounds));
                    setFit({bounds,maxZoom:10,key:"zone"});
                }
            })
            .catch(e=>{
                if(!current) return;
                console.log(e);
                setAreasFailed(true);
            });
        return ()=>{ current=false; };
    },[query,retry]);

    //the level follows the zoom, except that a clicked circle's next level holds from the zoom its fit led to, however
    //far out that is; zooming out from there lets go of it
    const zoomLevel=view ? levelAt(view.zoom) : "region";
    const heldLevel=view?.fitted?.level && view.zoom>=view.fitted.zoom-0.05 ? view.fitted.level : "region";
    const level=LEVELS[Math.max(LEVELS.indexOf(zoomLevel),LEVELS.indexOf(heldLevel))];
    const needsPoints=level==="settlement" || level==="point";

    //from the settlement level down, the settlements and points around the view, unless the last answer already covers it
    useEffect(()=>{
        if(!view || !needsPoints) return;
        const seen=clippedView(view.bounds);
        if(pointsData && pointsData.query===query && contains(pointsData.box,seen)) return;
        const box=paddedBox(seen);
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

    useEffect(()=>{
        if(selected) panelRef.current?.focus();
    },[selected]);

    //after each move, place the names: circles with more listings first (open before locked), each name tried below,
    //above, right and left of its circle and kept in the first spot that covers no circle's count (a neighbour's outer
    //ring is fine), no upgrade badge and no name placed before it. The rest show on hover/focus, like any circle's
    useEffect(()=>{
        const root=rootRef.current;
        if(!root) return;
        const circles=[...root.querySelectorAll(".search-map-circle[data-id]")].map(element=>{
            const circle=element.getBoundingClientRect();
            const name=element.querySelector(".search-map-name")?.getBoundingClientRect();
            const badge=element.querySelector(".search-map-badge")?.getBoundingClientRect();
            return {id:element.dataset.id,weight:Number(element.dataset.weight),circle,name,core:coreOf(element,circle),badge};
        }).filter(item=>item.name).sort((a,b)=>b.weight-a.weight);
        const taken=[...circles.map(item=>item.core),...circles.map(item=>item.badge).filter(Boolean)];
        const kept=new Map();
        for(const item of circles){
            for(const [spot,place] of Object.entries(NAME_SPOTS)){
                const name=box(place(item.circle,item.name.width,item.name.height));
                if(taken.some(other=>overlaps(other,name))) continue;
                kept.set(item.id,spot);
                taken.push(name);
                break;
            }
        }
        setNamed(previous=>previous.size===kept.size && [...kept].every(([id,spot])=>previous.get(id)===spot) ? previous : kept);
        //the markers are drawn from these: the names only need placing again when they or the view change
    },[view,areas,pointsData]);

    const closePanel=()=>{
        setSelected(null);
        if(opener.current?.isConnected) opener.current.focus();
    }
    const open=(event,panel)=>{
        opener.current=event.currentTarget;
        setSelected(panel);
    }

    const pointsReady=pointsData && pointsData.query===query;
    //zoomed in before the settlements and points have come: the municipalities stay up meanwhile
    const shownLevel=needsPoints && !pointsReady ? "municipality" : level;

    const zoom=view?.zoom ?? 6;
    //weight: which circle leads when they merge (and names first); locked ones by what an upgrade would add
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

    //looked up in what's on the map now: a circle that left under the pointer sends no mouseleave or blur, so it's
    //forgotten here, or its outline would be back with the circle when nothing points at it any more
    const hoveredMarker=markers.find(marker=>marker.id===hovered);
    const hoverGone=hovered!==null && !hoveredMarker;
    useEffect(()=>{
        if(hoverGone) setHovered(null);
    },[hoverGone]);
    const hoveredOutline=hoveredMarker ? outlineOf(hoveredMarker) : NO_OUTLINE;
    const pickedOutline=picked?.levels.includes(shownLevel) ? picked : NO_OUTLINE;
    const shownOutline=hoveredOutline.paths.length ? hoveredOutline : pickedOutline;
    const outline=useOutlines(shownOutline.paths);
    const pick=(marker,levels)=>setPicked({...outlineOf(marker),levels});
    const leave=(id)=>setHovered(current=>current===id ? null : current);
    const hoverProps=(id)=>({onMouseEnter:()=>setHovered(id),onMouseLeave:()=>leave(id),
        onFocus:()=>setHovered(id),onBlur:()=>leave(id)});

    //a click on an area or settlement goes one level down, with the whole of it in view: no closer than the next
    //level's band, but as far out as it takes (that level then shows all the same, see heldLevel)
    const zoomInto=(bounds,fromLevel)=>{
        const nextLevel=levelBelow(fromLevel);
        const limit=BANDS.find(([name])=>name===nextLevel)[1];
        const maxZoom=limit===Infinity ? POINTS_ZOOM : limit-0.01;
        setFit({bounds,maxZoom,level:nextLevel,key:`${fromLevel}:${bounds.join(",")}:${Date.now()}`});
    }

    //its border stays up from its own level to the one the click leads to
    const openArea=(marker)=>{
        const {item}=marker;
        pick(marker,[item.level,levelBelow(item.level)]);
        zoomInto(item.bounds,item.level);
    }

    const nameClass=(id)=>named.has(id) ? ` named name-${named.get(id)}` : "";

    const placeName=(point)=>[point.neighbourhood_name,point.settlement_name].filter(Boolean).join(", ");
    //a point's place as one line: its place, or for an exact pin its settlement
    const pointPlace=(point)=>point.exact ? point.settlement_name || t('map.search.exactTitle') : placeName(point);
    //a merged circle shows the biggest's name and how many more it holds; read out, every name
    const shownName=(item)=>item.members ? `${item.name} +${item.members.length-1}` : item.name;
    const allNames=(item)=>item.members ? item.members.map(member=>member.name).join(", ") : item.name;

    const renderMarker=(marker)=>{
        const {kind,item}=marker;
        if(kind==="point"){
            const isSelected=selected?.kind==="point" && selected.id===marker.id;
            const label=item.members
                ? t('map.search.pointLabel',{place:item.members.map(pointPlace).join("; "),count:item.count})
                : item.exact
                ? t('map.search.exactLabel',{count:item.count})
                : t('map.search.pointLabel',{place:placeName(item),count:item.count});
            return (
                <button type="button" aria-label={label} aria-pressed={isSelected} {...hoverProps(marker.id)}
                    className={`search-map-point${item.exact ? " exact" : ""}${isSelected ? " is-selected" : ""}`}
                    onClick={(event)=>{ pick(marker,["settlement","point"]); open(event,{kind:"point",id:marker.id,point:item}); }}>
                    {item.count>1 || !item.exact ? item.count : ""}
                </button>
            )
        }
        if(kind==="settlement"){
            return (
                <button type="button" className={`search-map-circle${nameClass(marker.id)}`}
                    style={{"--size":`${circleSize(item.count)}px`}} data-id={marker.id} data-weight={item.count}
                    aria-label={t('map.search.areaLabel',{name:allNames(item),count:item.count})} {...hoverProps(marker.id)}
                    onClick={()=>{ pick(marker,["settlement","point"]); zoomInto(item.bounds,"settlement"); }}>
                    <span className="search-map-count">{item.count}</span>
                    <span className="search-map-name" aria-hidden="true">{shownName(item)}</span>
                </button>
            )
        }
        //an area: its name beside the circle when there's room (see the names effect), else on hover/focus
        if(item.locked){
            const upgrade=item.lockedCount>0;
            return (
                <button type="button" className={`search-map-circle locked${nameClass(marker.id)}`} data-id={marker.id} data-weight={-1}
                    aria-label={upgrade ? t('map.search.lockedCountLabel',{name:allNames(item),count:item.lockedCount}) : t('map.search.lockedLabel',{name:allNames(item)})}
                    {...hoverProps(marker.id)}
                    onClick={(event)=>{ pick(marker,[item.level]); open(event,{kind:"locked",area:item}); }}>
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
            <button type="button" className={`search-map-circle${nameClass(marker.id)}`} style={{"--size":`${circleSize(item.count)}px`}}
                data-id={marker.id} data-weight={item.count}
                aria-label={label} {...hoverProps(marker.id)} onClick={()=>item.bounds && openArea(marker)}>
                <span className="search-map-count">{item.count}</span>
                {item.lockedCount>0 && <span className="search-map-badge"><LockIcon/>+{item.lockedCount}</span>}
                <span className="search-map-name" aria-hidden="true">{shownName(item)}</span>
            </button>
        )
    }

    const listingList=(point)=><>
        <ul className="search-map-listings">
            {point.listings.map(listing=>
                <li key={listing.property_id} className="search-map-listing">
                    <div className="search-map-listing-text">
                        <span className="search-map-listing-type">
                            {valueLabel('propertyType',listing.property_type)} · {t(listing.rental===1 ? 'values.listingType.rent' : 'values.listingType.sale')}
                        </span>
                        <span className="search-map-listing-price">
                            {listing.price ? `${listing.price.toLocaleString('el-GR')} €` : '—'}
                            {listing.rental===1 && ` ${t('property.perMonth')}`}
                        </span>
                        <span className="search-map-listing-facts">
                            {[listing.square_meters>0 && formatArea(listing.square_meters,listing.property_type,t),
                              hasBedrooms(listing.property_type) && listing.beds>0 && t('property.bedrooms',{count:listing.beds})]
                                .filter(Boolean).join(" · ")}
                        </span>
                    </div>
                    <PropertyDetailsProvider>
                        <PropertyDetailsButtonModal propertyId={listing.property_id}/>
                    </PropertyDetailsProvider>
                </li>)}
        </ul>
        {point.count>point.listings.length &&
            <p className="search-map-panel-sub">{t('map.search.more',{count:point.count-point.listings.length})}</p>}
    </>

    const panelTitle=selected?.kind==="locked" ? allNames(selected.area)
        : selected?.point.members ? t('map.search.placesTitle',{count:selected.point.members.length})
        : selected?.point.exact ? t('map.search.exactTitle') : selected ? placeName(selected.point) : "";

    return (
        <div ref={rootRef} className="search-map" onKeyDown={(event)=>{ if(event.key==="Escape" && selected) closePanel(); }}>
            <LazyMapView className="search-map-view" center={GREECE_CENTER} zoom={6} cooperative={false}
                label={t('map.search.title')} markers={markers} renderMarker={renderMarker}
                onViewChange={setView} fit={fit}
                outline={outline} outlineKind={shownOutline.kind} outlineMuted={shownOutline.muted}/>

            {(areasFailed || !areas || (pointsReady && pointsData.truncated && shownLevel===level)) &&
                <div className="search-map-status" role="status">
                    {areasFailed
                        ? <>{t('map.search.error')} <button type="button" onClick={()=>setRetry(count=>count+1)}>{t('search.retry')}</button></>
                        : !areas ? t('common.loading') : t('map.search.truncated')}
                </div>}

            {selected &&
                <section className="search-map-panel" aria-labelledby="search-map-panel-title">
                    <header className="search-map-panel-header">
                        <h3 id="search-map-panel-title" ref={panelRef} tabIndex={-1}>{panelTitle}</h3>
                        <button type="button" className="search-map-panel-close" aria-label={t('map.search.close')} onClick={closePanel}>
                            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.6"/></svg>
                        </button>
                    </header>
                    {selected.kind==="locked" ? <>
                        <p>{t('map.search.lockedText')}</p>
                        {selected.area.lockedCount>0 && <p>{t('map.search.lockedCount',{count:selected.area.lockedCount})}</p>}
                        <p><Link to="/pricing">{t('search.zone.seePlans')}</Link></p>
                    </> : selected.point.members ? <>
                        <p className="search-map-panel-sub">{t('map.search.listingsHere',{count:selected.point.count})}</p>
                        {selected.point.members.map(point=>
                            <section key={`${point.lat},${point.lon}`} className="search-map-place">
                                <h4>{pointPlace(point)}</h4>
                                {listingList(point)}
                            </section>)}
                    </> : <>
                        <p className="search-map-panel-sub">
                            {t('map.search.listingsHere',{count:selected.point.count})}
                            {selected.point.exact && selected.point.settlement_name ? ` · ${selected.point.settlement_name}` : ""}
                        </p>
                        {listingList(selected.point)}
                    </>}
                </section>}
        </div>
    )
}

export default SearchMap
