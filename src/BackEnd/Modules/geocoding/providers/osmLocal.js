import * as geocodingRepository from '../geocoding.repository.js';

//reverse geocoding from our own copy of OpenStreetMap (see geocoding.repository.js). OSM in Greece names most
//streets in towns but few house numbers, so the result is usually a street alone, which the broker completes
const STREET_RADIUS=50;     //metres: named streets this close
const NUMBER_RADIUS=25;     //metres: house numbers this close
const CANDIDATES=10;

const reverse= async ({database,lat,lon})=>{
    const [streets,numbers]= await Promise.all([
        geocodingRepository.nearbyStreets(database,lat,lon,STREET_RADIUS,CANDIDATES),
        geocodingRepository.nearbyAddressPoints(database,lat,lon,NUMBER_RADIUS,CANDIDATES)
    ]);

    //a house number says which street a building is on, which beats the closest road: a pin on a corner building
    //can be nearer the side street. It counts only on a street that's actually near, so a stray or misspelt
    //addr:street doesn't win; names compare by normalize_text(), so "Ερμού" and "ΕΡΜΟΥ" are one street
    const nearNames=new Set(streets.map(street=>street.search_name));
    const number=numbers.find(point=>nearNames.has(point.search_name));
    if(number){
        const street=streets.find(street=>street.search_name===number.search_name);
        return {street:street.name,number:number.housenumber,distanceMeters:number.distance};
    }
    if(streets.length){
        return {street:streets[0].name,number:null,distanceMeters:streets[0].distance};
    }
    //no named street near: a village address often has only a place and a number (addr:place)
    if(numbers.length){
        return {street:numbers[0].street,number:numbers[0].housenumber,distanceMeters:numbers[0].distance};
    }
    return null;
}

export {reverse}
