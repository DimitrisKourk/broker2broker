import { useTranslation } from "react-i18next";
import { UsePropertyDetails } from "../PropertyDetailsContext/PropertyDetailsContext";
import LazyMapView from "../MapView/LazyMapView";
import "./PropertyDetailsMap.css";

//the circle's radius when the server sends none
const AREA_RADIUS=500;

//The server sends the pin only to the owner, admins, and everyone else when the broker chose to show it.
//Without one, the map shows the circle the server sends (area_*): near the pin when the broker chose an approximate
//area, else around the neighbourhood's or settlement's point; with neither, no map at all. The owner of an
//approximate pin sees both, so they know what the others see
function PropertyDetailsMap() {
    const context=UsePropertyDetails();
    const { t } = useTranslation();
    const property=context.property;
    const hasPin=property.pin_lat!==null && property.pin_lat!==undefined;
    const hasArea=property.area_lat!==null && property.area_lat!==undefined;
    if(!hasPin && !hasArea) return null;

    const pin=hasPin ? {lat:Number(property.pin_lat),lon:Number(property.pin_lon)} : null;
    const area=hasArea ? {lat:Number(property.area_lat),lon:Number(property.area_lon),radius:Number(property.area_radius) || AREA_RADIUS} : null;
    //only the owner and admins get pin_visibility
    const ownApproximate=hasPin && hasArea && property.pin_visibility==="approximate";
    const showArea=!hasPin || ownApproximate;

    let caption=t('map.approximate');
    if(ownApproximate) caption=t('map.exactApproximate');
    else if(hasPin) caption=property.pin_visibility==="hidden" ? t('map.exactHidden') : t('map.exact');

    //a wider circle needs the map further out to fit
    let center=pin, zoom=16;
    if(showArea){
        center=area;
        zoom=area.radius>AREA_RADIUS ? 12.5 : 14;
    }

    return (
        <section className="property-details-map" aria-labelledby="property-details-map-title">
            <h3 id="property-details-map-title" className="property-details-map-title">{t('map.detailsTitle')}</h3>
            {/* the key starts a fresh map when the modal moves to another property */}
            <LazyMapView key={property.property_id} center={center} zoom={zoom} pin={pin}
                         approxArea={showArea ? area : null} label={t('map.detailsTitle')}/>
            <p className="property-details-map-caption">{caption}</p>
        </section>
    )
}

export default PropertyDetailsMap
