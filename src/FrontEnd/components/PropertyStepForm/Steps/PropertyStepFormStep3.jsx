import OsmCredit from "../../OsmCredit/OsmCredit";
import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next"
import Select from 'react-select';
import { selectStyles } from "../../../utils/selectStyles";
import { useSlidingMenu } from "../../../utils/useSlidingMenu";
import {UsePropertyStepForm} from "../../PropertyStepFormContext/PropertyStepFormContext";
import TextInputComponent from "../../TextInputComponent/TextInputComponent"
import LocationPicker from "../../LocationPicker/LocationPicker"
import ToggleSwitch from "../../ToggleSwitch/ToggleSwitch"
import LazyMapView from "../../MapView/LazyMapView"
import { formatPin } from "../../../utils/pin";
import { apiFetch } from "../../../utils/apiClient";
import "../StepsStyles/Step3.css"

//the map's view before a place is picked, and how close it comes to each kind of point
const GREECE={lat:38.4,lon:24.2};
const ZOOM={greece:5.3,settlement:14,neighbourhood:15,pin:16};


const PropertyStepFormStep3 = () => {
    const context=UsePropertyStepForm();
    const neighbourhoodMenu=useSlidingMenu();
    const { t } = useTranslation();
    const [neighbourhoods,setNeighbourhoods]=useState([]);
    const [loadingNeighbourhoods,setLoadingNeighbourhoods]=useState(false);
    const [neighbourhoodsFailed,setNeighbourhoodsFailed]=useState(false);
    //the settlement's own point, sent with its neighbourhoods; the map centres on it
    const [settlementPoint,setSettlementPoint]=useState(null);
    const locationId=context.property.location_id;

    useEffect(()=>{
        setNeighbourhoodsFailed(false);
        if(!locationId){
            setNeighbourhoods([]);
            setSettlementPoint(null);
            return;
        }
        //a quick settlement change can answer out of order, so drop a response for a settlement no longer picked
        let current=true;
        setLoadingNeighbourhoods(true);
        apiFetch(`/api/location/${encodeURIComponent(locationId)}/neighbourhoods`)
            .then(res=>{
                if(!current) return;
                setNeighbourhoods(res.success ? res.neighbourhoods : []);
                setSettlementPoint(res.success ? res.point : null);
                setNeighbourhoodsFailed(!res.success);
            })
            .catch(e=>{
                if(current){
                    setNeighbourhoods([]);
                    setSettlementPoint(null);
                    setNeighbourhoodsFailed(true);
                }
                console.log(e);
            })
            .finally(()=>{
                if(current) setLoadingNeighbourhoods(false);
            });
        return ()=>{current=false;};
    },[locationId]);
    
    
    //a picked neighbourhood sets both; a neighbourhood belongs to one settlement, so picking another settlement clears it
    const handleLocationSelect=(location)=>{
        const sameLocation=location.location_id===context.property.location_id;
        let neighbourhood={neighbourhood_id:null,neighborhood:""};
        if(location.neighbourhood_id){
            neighbourhood={neighbourhood_id:location.neighbourhood_id,neighborhood:location.neighbourhood_name};
        }
        else if(sameLocation){
            neighbourhood={neighbourhood_id:context.property.neighbourhood_id,neighborhood:context.property.neighborhood};
        }
        context.setProperty({...context.property,
            location_id:location.location_id,
            region:location.region_name,
            regional_unit:location.regional_unit_name,
            municipality:location.municipality_name,
            city:location.settlement_name,
            ...neighbourhood});
    }
    //the names set here are only for showing the pick; the server fills the stored names from the ids
    const handleNeighbourhoodChange=(option)=>{
        context.setProperty({...context.property,
            neighbourhood_id:option.value,
            neighborhood:option.value ? option.label : ""});
    }
        const handleAddressChange=(event)=>{
        context.setProperty({...context.property,property_address:event.target.value});
    }
    //the map is the only way to set the pin: a click or a drag, kept to the 6 decimals the server stores
    const handleMapPin=(lat,lon)=>{
        const round=n=>Math.round(n*1e6)/1e6;
        context.setProperty({...context.property,pin_lat:round(lat),pin_lon:round(lon)});
    }
    //back to the default point; also hidden again, so a pin set later doesn't start out shown
    const handleRemovePin=()=>{
        context.setProperty({...context.property,pin_lat:null,pin_lon:null,pin_visibility:"hidden"});
    }
    const handlePinVisibilityChange=(event)=>{
        context.setProperty({...context.property,pin_visibility:event.target.checked ? "exact" : "hidden"});
    }


    //an edit loads the stored pin as numbers' strings; a new property has none
    const hasPin=context.property.pin_lat!==null && context.property.pin_lat!==undefined && context.property.pin_lat!=="";
    const validPin=hasPin ? {lat:Number(context.property.pin_lat),lon:Number(context.property.pin_lon)} : null;

    //without a pin set by hand, the exact location defaults to the smallest place picked: the neighbourhood's point,
    //else the settlement's. Only shown here, never stored as the pin: property_search_point() (db/schema.sql) falls
    //back the same way, and a stored copy would go stale when the place changes
    const neighbourhood=neighbourhoods.find(n=>n.neighbourhood_id===context.property.neighbourhood_id);
    const hasPoint=(point)=>point && point.lat!==null && point.lat!==undefined;
    const asPoint=(point)=>({lat:Number(point.lat),lon:Number(point.lon)});
    let defaultPoint=null, defaultLabel=null, mapCenter=GREECE, mapZoom=ZOOM.greece;
    if(hasPoint(neighbourhood)){
        defaultPoint=asPoint(neighbourhood);
        defaultLabel=t('propertyForm.pinDefaultNeighbourhood',{name:neighbourhood.name});
        mapZoom=ZOOM.neighbourhood;
    }
    else if(hasPoint(settlementPoint)){
        defaultPoint=asPoint(settlementPoint);
        defaultLabel=t('propertyForm.pinDefaultSettlement',{name:context.property.city});
        mapZoom=ZOOM.settlement;
    }
    //the map looks at the pin, else the default point, else all of Greece
    if(validPin){ mapCenter=validPin; mapZoom=ZOOM.pin; }
    else if(defaultPoint) mapCenter=defaultPoint;

    //the stored short names are genitive ("Κοζάνης"), so they read as "Δ. Κοζάνης", "Π.Ε. Κοζάνης"
    const currentLocation=[
        context.property.city,
        context.property.municipality && `Δ. ${context.property.municipality}`,
        context.property.regional_unit && `Π.Ε. ${context.property.regional_unit}`,
        context.property.region && `Περιφέρεια ${context.property.region}`
    ].filter(Boolean).join(" · ");
    //same "[neighbourhood ·] settlement · Δ. municipality" shape as the search labels, rebuilt from the stored columns
    const pickerValue=context.property.city
        ? [context.property.neighbourhood_id && context.property.neighborhood,
           context.property.city,
           context.property.municipality && `Δ. ${context.property.municipality}`].filter(Boolean).join(" · ")
        : "";

    const neighbourhoodOptions=[{value:null,label:t('propertyForm.noNeighbourhood')},...neighbourhoods.map(n=>({value:n.neighbourhood_id,label:n.name}))];
    const neighbourhoodValue=context.property.neighbourhood_id
        ? neighbourhoodOptions.find(option=>option.value===context.property.neighbourhood_id) ?? null
        : null;
    let neighbourhoodPlaceholder=t('propertyForm.selectNeighbourhood');
    if(!locationId) neighbourhoodPlaceholder=t('propertyForm.pickSettlementFirst');
    else if(neighbourhoodsFailed) neighbourhoodPlaceholder=t('propertyForm.neighbourhoodsFailed');
    else if(!loadingNeighbourhoods && !neighbourhoods.length) neighbourhoodPlaceholder=t('propertyForm.noNeighbourhoods');

    //fields and the pin's Show switch on the left; the hint, the map, Remove pin and the coordinates (or the default) on the right; stacked in that order on a narrow panel
    return (
        <div className='PropertyStepFormStep3 form-fields form-columns'>
            <div className="form-columns-grid">
                <div className="form-column">
                    <LocationPicker label={t('propertyForm.searchPlace')} inputId="settlement" value={pickerValue} onSelect={handleLocationSelect}/>
                    <p className="PropertyStepFormStep3-current-location">{currentLocation || t('propertyForm.noLocation')}</p>
                    <div className="form-field">
                        <label htmlFor="neighbourhood">{t('property.fields.neighbourhood_id')}</label>
                        <Select inputId="neighbourhood" {...neighbourhoodMenu}
                                options={neighbourhoodOptions}
                                value={neighbourhoodValue}
                                placeholder={neighbourhoodPlaceholder}
                                isDisabled={!locationId || loadingNeighbourhoods || !neighbourhoods.length}
                                isLoading={loadingNeighbourhoods}
                                onChange={handleNeighbourhoodChange}
                                styles={selectStyles}
                                menuPortalTarget={document.body}
                        />
                    </div>
                    <OsmCredit className="PropertyStepFormStep3-osm-credit"/>
                    {/* maxLength matches the column widths the service checks */}
                    <TextInputComponent mode="text" label={t('property.fields.property_address')} inputId="address" maxLength={60} value={context.property.property_address} onChange={handleAddressChange}/>
                    {validPin &&
                        <ToggleSwitch label={t('propertyForm.pinShow')} isChecked={context.property.pin_visibility==="exact"} onToggle={handlePinVisibilityChange}/>}
                </div>
                <div className="form-column PropertyStepFormStep3-map-column">
                    <p className="PropertyStepFormStep3-pin-hint">{t('propertyForm.pinHint')}</p>
                    <LazyMapView className="PropertyStepFormStep3-map" center={mapCenter} zoom={mapZoom}
                                 pin={validPin ?? defaultPoint} pinDefault={!validPin}
                                 onPinChange={handleMapPin} label={t('propertyForm.pinMapLabel')}/>
                    {validPin &&
                        <div className="PropertyStepFormStep3-pin-controls">
                            <button type="button" className="PropertyStepFormStep3-remove-pin" onClick={handleRemovePin}>
                                {t(defaultPoint ? 'propertyForm.pinReset' : 'propertyForm.pinRemove')}</button>
                            <span className="PropertyStepFormStep3-pin-coordinates">{formatPin(validPin.lat,validPin.lon)}</span>
                        </div>}
                    {!validPin && defaultLabel &&
                        <p className="PropertyStepFormStep3-pin-default">{defaultLabel}</p>}
                </div>
            </div>
        </div>
    )
}


export default PropertyStepFormStep3



