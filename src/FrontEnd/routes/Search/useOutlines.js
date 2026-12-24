import { useEffect, useRef, useState } from "react";
import { apiFetch } from "../../utils/apiClient";

//a pointer crossing a circle on its way elsewhere asks for nothing
const HOVER_DELAY=80;

//paths: the API paths of the outlines to show (none: nothing shown). Returns their polygons as one list for MapView's
//outline, or null while they load or when there are none. Each is asked for once; one that fails is left out and
//asked for again next time
export const useOutlines=(paths)=>{
    const cache=useRef(new Map());
    const [loaded,setLoaded]=useState({key:"",polygons:null});
    const key=paths.join("|");

    useEffect(()=>{
        if(!key) return;
        let current=true;
        const load=(path)=>{
            if(!cache.current.has(path)){
                cache.current.set(path,apiFetch(path).then(res=>{
                    if(res.success!==true) throw new Error(res.message);
                    return res.outline;
                }).catch(e=>{
                    console.log(e);
                    cache.current.delete(path);
                    return null;
                }));
            }
            return cache.current.get(path);
        }
        const timer=setTimeout(async ()=>{
            const outlines=(await Promise.all(key.split("|").map(load))).filter(Boolean);
            if(!current) return;
            //two points can share a sector: drawn once
            const unique=[...new Map(outlines.map(outline=>[outline.id,outline])).values()];
            setLoaded({key,polygons:unique.length ? unique.flatMap(outline=>outline.polygons) : null});
        },HOVER_DELAY);
        return ()=>{
            current=false;
            clearTimeout(timer);
        };
    },[key]);

    return key && loaded.key===key ? loaded.polygons : null;
}
