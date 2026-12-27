import { useEffect, useMemo, useRef, useState } from "react";
import { apiFetch } from "../../utils/apiClient";
import { clippedView, contains, paddedBox } from "./mapBox";

//what's drawn under each level's circles: the borders of the level below, but the municipalities keep their own (every
//town's outline at once is too much; SearchMap adds the focused one's). From the settlements down it's the cadastre's
//sectors, cut at each town's outline
const LINES_OF={region:"regional_unit",regional_unit:"municipality",municipality:"municipality",settlement:"sector",point:"sector"};
//just under SECTOR_BOX_MAX in location.service.js. The levels not here come whole, once
const MAX_SPAN={sector:[1.59,0.99]};

//level: the circles'; view: MapView's {bounds,zoom}; areas: the search's areas, for which are locked. Returns MapView's
//lines, or null until they've come
export const useLevelLines=(level,view,areas)=>{
    const wanted=LINES_OF[level];
    //what has come, per kind of line: {box, outlines}, box null for the whole country
    const [loaded,setLoaded]=useState({});
    const latest=useRef({});

    useEffect(()=>{
        if(!view) return;
        const span=MAX_SPAN[wanted];
        const have=loaded[wanted];
        const seen=span && clippedView(view.bounds,span);
        if(have && (!span || contains(have.box,seen))) return;
        const box=span ? paddedBox(seen,span) : null;
        const request=latest.current[wanted]=(latest.current[wanted] ?? 0)+1;
        apiFetch(`/api/location/outlines?level=${wanted}${box ? `&bbox=${box.join(",")}` : ""}`)
            .then(res=>{
                if(res.success!==true) throw new Error(res.message);
                if(request===latest.current[wanted]) setLoaded(previous=>({...previous,[wanted]:{box,outlines:res.outlines}}));
            })
            //the map works without its lines; the next move asks again
            .catch(e=>console.log(e));
        //loaded is what this effect sets; reading it here only decides whether to ask
        // eslint-disable-next-line react-hooks/exhaustive-deps
    },[wanted,view]);

    const outlines=loaded[wanted]?.outlines;
    return useMemo(()=>{
        if(!outlines || !areas) return null;
        const locked=new Set(areas.filter(area=>area.locked).map(area=>area.id));
        return {kind:wanted==="sector" ? "cadastre" : "area",
            shapes:outlines.map(({area_id,polygons})=>({polygons,muted:locked.has(area_id)}))};
    },[outlines,areas,wanted]);
}
