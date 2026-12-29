//which listings a marker on the search map stands for; a merged marker answers for all its parts

const partsOf=({item})=>item.members ?? [item];

//property: a card of /search/in-view, with its search point and the ids of the places it's in
export const holdsListing=(marker,property)=>partsOf(marker).some(part=>
    marker.kind==="point" ? part.lat===property.search_lat && part.lon===property.search_lon
    : marker.kind==="settlement" ? part.id===property.location_id
    : part.id===property[`${part.level}_id`]);

//a listings marker's points, each once: an exact pin can sit on the same spot as an area's point
export const pointsOf=(marker)=>[...new Map(partsOf(marker).map(({lat,lon})=>[`${lat},${lon}`,{lat,lon}])).values()];

export const holdsPoint=(marker,points)=>marker.kind==="point" &&
    partsOf(marker).some(part=>points.some(({lat,lon})=>lat===part.lat && lon===part.lon));
