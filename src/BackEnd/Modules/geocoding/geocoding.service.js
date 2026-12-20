import { provider, providerName } from './providers/index.js';
import { ValidationError } from '../../utils/validationError.js';
import * as locationService from '../location/location.service.js';

//the same box as properties_pin_check (db/schema.sql): a pin outside it couldn't be saved anyway
const LAT_RANGE=[34,42];
const LON_RANGE=[19,30];
//properties.property_address
const ADDRESS_MAX_LENGTH=60;

const toCoordinate=(value,[min,max])=>{
    const number= typeof value === "string" && value.trim() !== "" ? Number(value) : NaN;
    return Number.isFinite(number) && number>=min && number<=max ? number : null;
}

//what's at a pin, as suggestions for the property form:
//  address: {street, number, label, distanceMeters, source}, or null when the provider finds nothing near. Every
//           provider answers in this one shape, so the frontend never knows which one is in use
//  place:   the settlement (and neighbourhood) the pin is in, as the place search lists it (locationService.placeAt),
//           or null. Always from our own ELSTAT/OSM tables, whatever the provider: a listing needs our location ids
const reverseGeocode= async (payload)=>{
    const lat=toCoordinate(payload.lat,LAT_RANGE);
    const lon=toCoordinate(payload.lon,LON_RANGE);
    if(lat===null || lon===null){
        throw new ValidationError("Invalid point", {
            ...(lat===null && {lat:`A latitude between ${LAT_RANGE[0]} and ${LAT_RANGE[1]} is required`}),
            ...(lon===null && {lon:`A longitude between ${LON_RANGE[0]} and ${LON_RANGE[1]} is required`})
        });
    }

    const [found,place]= await Promise.all([
        provider.reverse({database:payload.database,lat:lat,lon:lon}),
        locationService.placeAt({database:payload.database,lat:lat,lon:lon})
    ]);
    let address=null;
    if(found && found.street){
        address={
            street: found.street,
            number: found.number ?? null,
            label: (found.number ? `${found.street} ${found.number}` : found.street).slice(0,ADDRESS_MAX_LENGTH),
            distanceMeters: found.distanceMeters ?? null,
            source: providerName
        };
    }
    return {success:true,address:address,place:place};
}

export {reverseGeocode}
