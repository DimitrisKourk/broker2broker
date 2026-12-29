import { apiFetch } from "../../utils/apiClient";
import { union } from "./mapBox";
import { LEVELS, closestZoom, levelBelow } from "./mapLevels";

//the places picked in the search bar, as the search map shows them

//ids (the URL's) with what the map needs of each: {id, level, bounds, areaId (its own, or its municipality's), and a
//settlement's or neighbourhood's outlinePath}. areas: the search's areas, which hold the municipalities and regional
//units; the rest are asked for. Unknown ids, and places without a point, are left out
export const loadPlaces=async(ids,areas)=>{
    const byId=new Map(areas.map(area=>[area.id,area]));
    const others=ids.filter(id=>!byId.has(id));
    const found=new Map();
    if(others.length){
        const query=new URLSearchParams(others.map(id=>["id",id]));
        const res=await apiFetch(`/api/location/places?${query}`);
        if(res.success!==true) throw new Error(res.message);
        for(const place of res.places) found.set(place.id,place);
    }
    return ids.map(id=>{
        const area=byId.get(id);
        if(area) return {id,level:area.level,bounds:area.bounds,areaId:id};
        const place=found.get(id);
        if(!place) return null;
        //a neighbourhood is only a point: its outline is the cadastre sector there, as for its listings' pill
        return {id,level:"settlement",bounds:place.bounds,areaId:place.municipality_id,
            outlinePath:id===place.settlement_id ? `/api/location/${id}/outline`
                : `/api/location/sector?lat=${place.lat}&lon=${place.lon}&settlement=${place.settlement_id}`};
    }).filter(place=>place?.bounds);
}

//the move and the outline that show all of the places: {fit (MapView's, without a key), outline (SearchMap's picked)}
export const placesView=(places,areas,maxSpan)=>{
    const byId=new Map(areas.map(area=>[area.id,area]));
    //an area with the ones above it, deepest first
    const chain=(id)=>{
        const ids=[];
        for(let area=byId.get(id);area;area=byId.get(area.parentId)) ids.push(area.id);
        return ids;
    }
    const bounds=union(places.map(place=>place.bounds));
    const top=LEVELS[Math.min(...places.map(place=>LEVELS.indexOf(place.level)))];
    //outside the plan there's nothing below the municipalities: stop where their locks still show
    const muted=places.every(place=>byId.get(place.areaId)?.locked);
    const level=muted && LEVELS.indexOf(top)>=LEVELS.indexOf("municipality") ? "municipality" : levelBelow(top);
    //places far apart don't hold the level below them: too many pills, and more than one points request covers
    const held=places.length===1 || (bounds[2]-bounds[0]<=maxSpan[0] && bounds[3]-bounds[1]<=maxSpan[1]);
    const chains=places.map(place=>chain(place.areaId));
    const areaId=chains[0].find(id=>chains.every(ids=>ids.includes(id))) ?? null;

    const areaPlaces=places.filter(place=>!place.outlinePath);
    const areaPaths=areaPlaces.map(({id})=>`/api/location/${id}/outline`);
    const townPaths=places.map(place=>place.outlinePath).filter(Boolean);
    return {
        fit:{bounds,maxZoom:closestZoom(level),level:held ? level : null,areaId},
        outline:{
            ...(areaPaths.length ? {paths:areaPaths,kind:"area",townPaths} : {paths:townPaths,kind:"cadastre",townPaths:[]}),
            settlementPaths:areaPlaces.filter(place=>place.level==="municipality").map(({id})=>`/api/location/${id}/settlement-outlines`),
            muted,
            levels:held ? [top,level,levelBelow(top)] : LEVELS
        }
    };
}
