//every stored type, as PROPERTY_TYPES in property.service.js (Step 2 and the search's type filter list them in this order)
const PROPERTY_TYPES=["Appartment","Monokatoikia","Commercial Space","Parking","Storage Unit","Plot","Agricultural Land"];

//which fields each type has, mirrored by the same lists in property.service.js. The form hides the rest, the card
//and details table leave them out, and the server stores them as 0 or ""
//land has no building: no rooms, floor or elevator, and none of Steps 5 and 6
const LAND_TYPES=["Plot","Agricultural Land"];
const TYPES_WITHOUT_BEDROOMS=["Commercial Space","Parking","Storage Unit",...LAND_TYPES];
const TYPES_WITHOUT_BATHROOMS=["Parking","Storage Unit",...LAND_TYPES];
const TYPES_WITHOUT_ELEVATOR=["Parking",...LAND_TYPES];

const isLand=(propertyType)=>LAND_TYPES.includes(propertyType);
const hasBedrooms=(propertyType)=>!TYPES_WITHOUT_BEDROOMS.includes(propertyType);
const hasBathrooms=(propertyType)=>!TYPES_WITHOUT_BATHROOMS.includes(propertyType);
const hasElevator=(propertyType)=>!TYPES_WITHOUT_ELEVATOR.includes(propertyType);

export {PROPERTY_TYPES,isLand,hasBedrooms,hasBathrooms,hasElevator};
