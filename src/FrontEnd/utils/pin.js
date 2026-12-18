//a stored pin (numbers, or the strings the API sends) as Step 3 shows it under the map; "" when there's none
const formatPin=(lat,lon)=>lat===null || lat===undefined || lat==="" ? "" : `${Number(lat)}, ${Number(lon)}`;

export {formatPin};
