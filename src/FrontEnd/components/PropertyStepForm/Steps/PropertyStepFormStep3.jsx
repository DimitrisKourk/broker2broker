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
import { parsePin, formatPin } from "../../../utils/pin";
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
    //pin_input keeps the text as typed (the server ignores it), so a half-pasted pin survives moving between steps;
    //pin_lat/pin_lon are set only while it reads as a pin, and Step 9 holds the submit while it doesn't.
    //Emptying the field also hides the pin again, so one pasted later doesn't start out shown
    const handlePinChange=(event)=>{
        const pin=parsePin(event.target.value);
        const valid=pin!==null && pin!=="invalid";
        context.setProperty({...context.property,
            pin_input:event.target.value,
            pin_lat:valid ? pin.lat : null,
            pin_lon:valid ? pin.lon : null,
            ...(pin===null && {pin_visibility:"hidden"})});
    }
    //a click or drag on the map writes the pin into the field as text, so the two never disagree
    const handleMapPin=(lat,lon)=>{
        const round=n=>Math.round(n*1e6)/1e6;
        context.setProperty({...context.property,
            pin_input:formatPin(round(lat),round(lon)),
            pin_lat:round(lat),
            pin_lon:round(lon)});
    }
    const handleRemovePin=()=>{
        context.setProperty({...context.property,pin_input:"",pin_lat:null,pin_lon:null,pin_visibility:"hidden"});
    }
    const handlePinVisibilityChange=(event)=>{
        context.setProperty({...context.property,pin_visibility:event.target.checked ? "exact" : "hidden"});
    }
    const handleOwnerNameChange=(event)=>{
        context.setProperty({...context.property,property_owner_name:event.target.value});
    }
    const handleOwnerPhoneChange=(event)=>{
        context.setProperty({...context.property,property_owner_phone:event.target.value});
    }


    //an edit loads the stored pin as numbers' strings; a new property has none
    const pinText=context.property.pin_input ?? formatPin(context.property.pin_lat,context.property.pin_lon);
    const pin=parsePin(pinText);
    const validPin=pin!==null && pin!=="invalid" ? pin : null;

    //the map looks at the pin, else the picked neighbourhood, else the settlement, else all of Greece
    const neighbourhood=neighbourhoods.find(n=>n.neighbourhood_id===context.property.neighbourhood_id);
    const asPoint=(point)=>({lat:Number(point.lat),lon:Number(point.lon)});
    let mapCenter=GREECE, mapZoom=ZOOM.greece;
    if(validPin){ mapCenter=validPin; mapZoom=ZOOM.pin; }
    else if(neighbourhood){ mapCenter=asPoint(neighbourhood); mapZoom=ZOOM.neighbourhood; }
    else if(settlementPoint){ mapCenter=asPoint(settlementPoint); mapZoom=ZOOM.settlement; }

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

    return (
        <div className='PropertyStepFormStep3 form-fields'>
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
            {/* maxLength matches the column widths the service checks; the owner fields aren't the broker's own,
                so the browser shouldn't autofill them. The phone allows room for spacing and a +30 prefix,
                which the service strips before checking for 10 digits */}
            <TextInputComponent mode="text" label={t('property.fields.property_address')} inputId="address" maxLength={60} value={context.property.property_address} onChange={handleAddressChange}/>
            <TextInputComponent mode="text" label={t('propertyForm.pinLabel')} inputId="pin" maxLength={60} autoComplete="off" value={pinText} onChange={handlePinChange}/>
            {pin==="invalid"
                ? <p className="PropertyStepFormStep3-pin-hint PropertyStepFormStep3-pin-error" role="alert">{t('propertyForm.pinInvalid')}</p>
                : <p className="PropertyStepFormStep3-pin-hint">{t('propertyForm.pinHint')}</p>}
            <LazyMapView className="PropertyStepFormStep3-map" center={mapCenter} zoom={mapZoom} pin={validPin}
                         onPinChange={handleMapPin} label={t('propertyForm.pinMapLabel')}/>
            {validPin &&
                <>
                    <button type="button" className="PropertyStepFormStep3-remove-pin" onClick={handleRemovePin}>{t('propertyForm.pinRemove')}</button>
                    <ToggleSwitch label={t('propertyForm.pinShow')} isChecked={context.property.pin_visibility==="exact"} onToggle={handlePinVisibilityChange}/>
                </>}
            <TextInputComponent mode="text" label={t('property.fields.property_owner_name')} inputId="ownerName" maxLength={45} autoComplete="off" value={context.property.property_owner_name} onChange={handleOwnerNameChange}/>
            <TextInputComponent mode="tel" label={t('property.fields.property_owner_phone')} inputId="ownerPhone" maxLength={20} autoComplete="off" value={context.property.property_owner_phone} onChange={handleOwnerPhoneChange}/>
        </div>
    )
}


export default PropertyStepFormStep3



