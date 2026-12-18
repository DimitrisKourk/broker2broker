import { useTranslation } from "react-i18next";
import { UsePropertyDetails } from "../PropertyDetailsContext/PropertyDetailsContext";
import LazyMapView from "../MapView/LazyMapView";
import "./PropertyDetailsMap.css";

//how far the approximate area reaches around the neighbourhood's or settlement's point
const AREA_RADIUS=500;

//The server sends the pin only to the owner, admins, and everyone else when the broker chose to show it.
//Without one, the map shows an approximate area around the place's public point; with neither, no map at all
function PropertyDetailsMap() {
    const context=UsePropertyDetails();
    const { t } = useTranslation();
    const property=context.property;
    const hasPin=property.pin_lat!==null && property.pin_lat!==undefined;
    const hasArea=property.area_lat!==null && property.area_lat!==undefined;
    if(!hasPin && !hasArea) return null;

    const pin=hasPin ? {lat:Number(property.pin_lat),lon:Number(property.pin_lon)} : null;
    const area=hasArea ? {lat:Number(property.area_lat),lon:Number(property.area_lon),radius:AREA_RADIUS} : null;
    let caption=t('map.approximate');
    if(hasPin){
        //only the owner and admins get pin_visibility, so a hidden pin reads as theirs alone
        caption=property.pin_visibility==="hidden" ? t('map.exactHidden') : t('map.exact');
    }

    return (
        <section className="property-details-map" aria-labelledby="property-details-map-title">
            <h3 id="property-details-map-title" className="property-details-map-title">{t('map.detailsTitle')}</h3>
            {/* the key starts a fresh map when the modal moves to another property */}
            <LazyMapView key={property.property_id} center={pin ?? area} zoom={pin ? 16 : 14} pin={pin}
                         approxArea={pin ? null : area} label={t('map.detailsTitle')}/>
            <p className="property-details-map-caption">{caption}</p>
        </section>
    )
}

export default PropertyDetailsMap
