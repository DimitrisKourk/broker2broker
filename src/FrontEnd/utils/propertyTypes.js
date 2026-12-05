//types without bedrooms or bathrooms: Step 4 hides them, the card and details table leave them out, and the
//server stores 0 (TYPES_WITHOUT_ROOMS in property.service.js). A parking space also has no elevator (Parking only)
const TYPES_WITHOUT_ROOMS=["Parking","Storage Unit"];
//every stored type, as PROPERTY_TYPES in property.service.js (the search's type filter lists them)
const PROPERTY_TYPES=["Appartment","Monokatoikia","Parking","Storage Unit"];

const hasRooms=(propertyType)=>!TYPES_WITHOUT_ROOMS.includes(propertyType);

export {hasRooms,PROPERTY_TYPES};
