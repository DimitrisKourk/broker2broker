import { useMemo } from "react";

//what's drawn under each level's pills: the borders of the level below, but the municipalities keep their own (every
//town's outline at once is too much; SearchMap adds the focused one's). From the settlements down it's the cadastre's
//sectors, cut at each town's outline, or that outline itself where the town has no sectors
const LINES_OF={region:"regional_unit",regional_unit:"municipality",municipality:"municipality",settlement:"sector",point:"sector"};

//level: the pills'; areas: the search's areas, for which are locked. Returns MapView's levelLines, or null until the
//areas have come
export const useLevelLines=(level,areas)=>{
    const layer=LINES_OF[level];
    return useMemo(()=>areas && {layer,locked:areas.filter(area=>area.locked).map(area=>area.id)},[layer,areas]);
}
