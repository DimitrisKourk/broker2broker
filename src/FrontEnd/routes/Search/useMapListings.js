import { useEffect, useRef, useState } from "react";
import { apiFetch } from "../../utils/apiClient";

//the map settles this long before its listings are asked for, so a drag or a folding column asks once
const MOVE_DELAY_MS=250;
//a search that answers faster than this swaps the cards in without dimming them first
const REFRESH_DIM_DELAY_MS=200;

//What the listings column and the map share: the cards for one clicked circle, for the municipality the map is
//zoomed in to, or for whatever the map shows, and which of them the map should light up or go to.
//active: the map is showing; query: the search's filters (no places, sort or paging); version: moves when a property is
//saved. setBox takes the map's view as [west,south,east,north], or null where it's too far out for listings.
//setMunicipality takes {id,name}, or null at the other levels. circle: {title, points:[{lat,lon}]} or null.
//scope: the circle, else the municipality, else null; wholeView: the switch that shows everything in view instead. lit: the property pointed at. focused: {property,key}, the last card clicked
export const useMapListings=({active,query,sort,version})=>{
    const [box,setBox]=useState(undefined);     //undefined until the map reports one
    const [circle,setCircle]=useState(null);
    const [municipality,setMunicipality]=useState(null);
    const [wholeView,setWholeView]=useState(false);
    const [lit,setLit]=useState(null);
    const [focused,setFocused]=useState(null);
    const [properties,setProperties]=useState([]);
    const [total,setTotal]=useState(0);
    const [status,setStatus]=useState("loading");   //loading | ready | error | tooFar
    const [refreshing,setRefreshing]=useState(false);
    const [loadingMore,setLoadingMore]=useState(false);
    const [loadMoreFailed,setLoadMoreFailed]=useState(false);
    const [attempt,setAttempt]=useState(0);
    //goes up with every new list, for the column to start back at the top; a "load more" leaves it
    const [listId,setListId]=useState(0);
    //answers older than the latest request are dropped (apiFetch can't abort)
    const latest=useRef(0);
    //the request whose first page is the one showing: no "load more" until it's also the latest
    const landed=useRef(0);

    //what the cards are for, as the request's own parameters; "" too far out, null not known yet
    const picked=!wholeView && circle;
    const area=picked ? circle.points.map(({lat,lon})=>`point=${lat},${lon}`).join("&")
        : municipality && !wholeView ? `municipality=${municipality.id}`
        : box===undefined ? null : box===null ? "" : `bbox=${box.join(",")}`;
    const url=(offset)=>`/api/property/search/in-view?${query}&sort=${sort}&${area}${offset ? `&offset=${offset}` : ""}`;

    //other filters, or the map gone: whatever was picked on it no longer stands
    useEffect(()=>{
        setCircle(null);
        setLit(null);
        setFocused(null);
        if(active) return;
        //back on the map, the old cards could be for another search
        setBox(undefined);
        setMunicipality(null);
        setProperties([]);
        setTotal(0);
        setRefreshing(false);
        setStatus("loading");
    },[query,active]);

    useEffect(()=>{
        const requestId=++latest.current;
        setLoadingMore(false);
        setLoadMoreFailed(false);
        if(!active || area===null) return;
        if(area===""){
            setProperties([]);
            setTotal(0);
            setRefreshing(false);
            setStatus("tooFar");
            return;
        }
        //cards already showing stay until the new ones replace them
        setStatus(current=>current==="ready" ? current : "loading");
        let dim;
        const timer=setTimeout(()=>{
            dim=setTimeout(()=>setRefreshing(true),REFRESH_DIM_DELAY_MS);
            apiFetch(url(0))
                .then(res=>{
                    if(requestId!==latest.current) return;
                    if(res.success!==true) throw new Error(res.message);
                    landed.current=requestId;
                    setProperties(res.properties);
                    //a card that went from under the pointer sends no mouseleave
                    setLit(current=>res.properties.find(property=>property.property_id===current?.property_id) ?? null);
                    setTotal(res.total);
                    setStatus("ready");
                    setListId(id=>id+1);
                })
                .catch(e=>{
                    if(requestId!==latest.current) return;
                    console.log(e);
                    setStatus("error");
                })
                .finally(()=>{
                    if(requestId!==latest.current) return;
                    clearTimeout(dim);
                    setRefreshing(false);
                });
        },picked ? 0 : MOVE_DELAY_MS);
        return ()=>{
            clearTimeout(timer);
            clearTimeout(dim);
        };
        //area stands for the box, the municipality and the circle
        // eslint-disable-next-line react-hooks/exhaustive-deps
    },[active,area,query,sort,version,attempt]);

    const loadMore=()=>{
        if(loadingMore || landed.current!==latest.current) return;
        const requestId=latest.current;
        setLoadingMore(true);
        setLoadMoreFailed(false);
        apiFetch(url(properties.length))
            .then(res=>{
                if(requestId!==latest.current) return;
                if(res.success!==true) throw new Error(res.message);
                setProperties(current=>[...current,...res.properties]);
                setTotal(res.total);
            })
            .catch(e=>{
                if(requestId!==latest.current) return;
                console.log(e);
                setLoadMoreFailed(true);
            })
            .finally(()=>{
                if(requestId===latest.current) setLoadingMore(false);
            });
    }

    return {
        properties,total,status,refreshing,listId,loadMore,loadingMore,loadMoreFailed,
        retry:()=>setAttempt(count=>count+1),
        setBox,setMunicipality,circle:picked || null,scope:circle ?? municipality,wholeView,setWholeView,lit,setLit,focused,
        //a circle picked (or let go of) takes over from the card clicked before it
        setCircle:(next)=>{
            setCircle(next);
            if(!next) return;
            setFocused(null);
            setWholeView(false);
        },
        focusOn:(property)=>setFocused({property,key:Date.now()})
    };
}
