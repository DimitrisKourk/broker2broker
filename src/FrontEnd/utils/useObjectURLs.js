import { useEffect, useState } from 'react';

//preview URLs for picked files: made once per files array and released when it changes or the component
//unmounts (a URL made on every render is never freed). Pass a state array, not one rebuilt each render
const useObjectURLs=(files)=>{
    const [urls,setUrls]=useState([]);
    useEffect(()=>{
        const created=files.map(file=>URL.createObjectURL(file));
        setUrls(created);
        return ()=>created.forEach(url=>URL.revokeObjectURL(url));
    },[files]);
    return urls;
}

export {useObjectURLs};
