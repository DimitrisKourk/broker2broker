import { useEffect, useMemo, useRef, useState } from "react";
import { apiFetch } from "../../utils/apiClient";

//how many areas the trail names under each level's pills: the ones above them. The settlements are named by their pills
const DEPTH={region:0,regional_unit:1,municipality:2,settlement:3,point:3};

//the area a click or the search bar led to, while the map is still where that put it: the middle of its box may be outside it
//(Αττική's reaches Κύθηρα). null once the map has moved
const clickedArea=(view,level)=>{
    const {fitted,center}=view ?? {};
    if(!fitted?.areaId || (fitted.level && fitted.level!==level)) return null;
    const still=Math.abs(fitted.center.lat-center.lat)<1e-4 && Math.abs(fitted.center.lon-center.lon)<1e-4;
    return still ? fitted.areaId : null;
}

const inView=(area,view)=>Boolean(area?.bounds) && area.bounds[0]<=view.bounds[2] && area.bounds[2]>=view.bounds[0]
    && area.bounds[1]<=view.bounds[3] && area.bounds[3]>=view.bounds[1];

//the search map's breadcrumbs: the areas the middle of the view is in, from the region down, as deep as the pills'
//level; empty over the whole country. view: MapView's; areas: the search's areas, or null until they've come
export const useMapTrail=(view,level,areas)=>{
    //the last area found: the municipality in the middle of the view, or the one clicked
    const [found,setFound]=useState(null);
    const latest=useRef(0);
    const byId=useMemo(()=>new Map((areas ?? []).map(area=>[area.id,area])),[areas]);
    const clicked=clickedArea(view,level);

    useEffect(()=>{
        //an answer still on its way is for an older view
        const requestId=++latest.current;
        if(!view) return;
        if(level==="region" || clicked){
            setFound(clicked);
            return;
        }
        //over the sea (or without an answer), the last area stays while it's in view
        const keep=()=>setFound(last=>inView(byId.get(last),view) ? last : null);
        apiFetch(`/api/location/municipality?lat=${view.center.lat}&lon=${view.center.lon}`)
            .then(res=>{
                if(requestId!==latest.current) return;
                if(res.municipality_id) setFound(res.municipality_id);
                else keep();
            })
            .catch(e=>{
                console.log(e);
                if(requestId===latest.current) keep();
            });
        //a filter change brings new counts, not new areas: nothing to look up again
        // eslint-disable-next-line react-hooks/exhaustive-deps
    },[view,level,clicked]);

    return useMemo(()=>{
        const trail=[];
        for(let area=byId.get(clicked ?? found);area;area=byId.get(area.parentId)) trail.unshift(area);
        return trail.slice(0,DEPTH[level]);
    },[byId,clicked,found,level]);
}
