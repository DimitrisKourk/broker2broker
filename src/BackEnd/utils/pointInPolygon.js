//whether a point lies in a polygon set shaped like GeoJSON's MultiPolygon coordinates: [polygon][ring][[lon, lat]].
//Even-odd across a polygon's rings, so a point in a hole (the first ring is the outline, the rest are holes) is out.
//Flat lon/lat, which is exact enough for boundaries already simplified to metres
const inPolygon=(lon,lat,rings)=>{
    let inside=false;
    for(const ring of rings){
        for(let i=0,j=ring.length-1;i<ring.length;j=i++){
            const [xi,yi]=ring[i], [xj,yj]=ring[j];
            if((yi>lat)!==(yj>lat) && lon<(xj-xi)*(lat-yi)/(yj-yi)+xi){
                inside=!inside;
            }
        }
    }
    return inside;
}

const pointInPolygons=(lon,lat,polygons)=>polygons.some(rings=>inPolygon(lon,lat,rings));

export {pointInPolygons}
