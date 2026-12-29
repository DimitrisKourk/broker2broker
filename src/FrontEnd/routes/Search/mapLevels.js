//the search map's levels of pills

//each level's pills show below its zoom limit
const BANDS=[["region",7],["regional_unit",9],["municipality",11],["settlement",14],["point",Infinity]];
export const LEVELS=BANDS.map(([name])=>name);
export const levelAt=(zoom)=>BANDS.find(([,limit])=>zoom<limit)[0];
export const levelBelow=(level)=>LEVELS[LEVELS.indexOf(level)+1];
//the closest a move that's meant to show a level lands: inside its band, or where the listings' own points start
const POINTS_ZOOM=14;
export const closestZoom=(level)=>{
    const [,limit]=BANDS.find(([name])=>name===level);
    return limit===Infinity ? POINTS_ZOOM : limit-0.01;
}
