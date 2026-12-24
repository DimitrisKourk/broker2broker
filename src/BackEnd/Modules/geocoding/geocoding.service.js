import { provider, providerName } from './providers/index.js';
import { ValidationError } from '../../utils/validationError.js';
import { parsePoint } from '../../utils/coordinates.js';
import * as locationService from '../location/location.service.js';

//properties.property_address
const ADDRESS_MAX_LENGTH=60;

//what's at a pin, as suggestions for the property form:
//  address: {street, number, label, distanceMeters, source}, or null when the provider finds nothing near. Every
//           provider answers in this one shape, so the frontend never knows which one is in use
//  place:   the settlement (and neighbourhood) the pin is in, as the place search lists it (locationService.placeAt),
//           or null. Always from our own ELSTAT/OSM tables, whatever the provider: a listing needs our location ids
const reverseGeocode= async (payload)=>{
    const {lat,lon,errors}=parsePoint(payload.lat,payload.lon);
    if(errors) throw new ValidationError("Invalid point",errors);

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
