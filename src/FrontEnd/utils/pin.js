//Greece's bounding box, mirrored by validatePin in property.service.js and properties_pin_check in db/schema.sql
const PIN_LAT_MIN=34, PIN_LAT_MAX=42, PIN_LON_MIN=19, PIN_LON_MAX=30;

//two numbers as maps and the land registry give them: "37.9756, 23.7348", "37.9756 23.7348", or with Greek decimal
//commas, "37,9756 23,7348" (then split by a space or ";")
const DOT_DECIMALS=/^(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)$/;
const COMMA_DECIMALS=/^(-?\d+(?:,\d+)?)\s*[;\s]\s*(-?\d+(?:,\d+)?)$/;

const inGreece=(lat,lon)=>lat>=PIN_LAT_MIN && lat<=PIN_LAT_MAX && lon>=PIN_LON_MIN && lon<=PIN_LON_MAX;

//the pasted text as {lat,lon} kept to the 6 decimals the server stores, null when it's empty, or "invalid" when it
//isn't two numbers inside Greece. Greece's latitudes and longitudes don't overlap, so "lon, lat" is turned around
const parsePin=(text)=>{
    const value=(text ?? "").trim();
    if(value==="") return null;
    const match=value.match(DOT_DECIMALS) ?? value.match(COMMA_DECIMALS);
    if(!match) return "invalid";
    let [lat,lon]=[match[1],match[2]].map(n=>Number(n.replace(",",".")));
    if(!inGreece(lat,lon) && inGreece(lon,lat)) [lat,lon]=[lon,lat];
    if(!inGreece(lat,lon)) return "invalid";
    const round=n=>Math.round(n*1e6)/1e6;
    return {lat:round(lat),lon:round(lon)};
}

//a stored pin (numbers, or the strings the API sends) as the field shows it; "" when there's none
const formatPin=(lat,lon)=>lat===null || lat===undefined || lat==="" ? "" : `${Number(lat)}, ${Number(lon)}`;

export {parsePin,formatPin};
