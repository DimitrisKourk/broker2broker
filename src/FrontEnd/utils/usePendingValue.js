import { useState } from "react";

const NONE=Symbol("none");

//React Router applies URL changes in a transition, so a control bound straight to a URL parameter snaps back to
//its old value for a moment after a change, then jumps to the new one. This shows the picked value until the URL
//catches up: returns [value to show, setter to call alongside the URL update]. Any change of the URL value (the
//pick landing, a removed chip, back/forward) drops the pick and the URL is followed again
export function usePendingValue(fromUrl){
    const urlKey=JSON.stringify(fromUrl);
    const [pending,setPending]=useState(NONE);
    const [seenKey,setSeenKey]=useState(urlKey);
    //reset during render rather than in an effect, so a stale pick never shows for a frame
    if(urlKey!==seenKey){
        setSeenKey(urlKey);
        setPending(NONE);
    }
    return [pending!==NONE && urlKey===seenKey ? pending : fromUrl, setPending];
}
