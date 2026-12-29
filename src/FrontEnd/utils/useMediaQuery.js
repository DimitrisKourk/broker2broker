import { useCallback, useSyncExternalStore } from "react";

//whether a CSS media query matches now, following it as the window changes
export function useMediaQuery(query){
    const subscribe=useCallback((changed)=>{
        const list=window.matchMedia(query);
        list.addEventListener("change",changed);
        return ()=>list.removeEventListener("change",changed);
    },[query]);
    return useSyncExternalStore(subscribe,()=>window.matchMedia(query).matches);
}
