import OsmCredit from "../../OsmCredit/OsmCredit";
import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next"
import Select from 'react-select';
import {UsePropertyStepForm} from "../../PropertyStepFormContext/PropertyStepFormContext";
import TextInputComponent from "../../TextInputComponent/TextInputComponent"
import LocationPicker from "../../LocationPicker/LocationPicker"
import { apiFetch } from "../../../utils/apiClient";
import "../StepsStyles/Step3.css"

//same look as the Step 4 selects
const customStyles = {
    container: provided => ({
    ...provided,
    width:"100%",
  }),
    //the menu is portaled to body so the text inputs (z-index 100) can never cover it
    menuPortal: provided => ({...provided, zIndex: 1000}),
    control: (provided,state)=>({
        ...provided,
        backgroundColor:"none",
        color:"white",
        borderColor: state.isFocused?'#f67d00':"white",
        boxShadow: state.isFocused?'0 0 0 1px #f67d00':'0 0 0 1px white',
        "&:hover":{
                borderColor: '#f67d00',
                boxShadow:'0 0 0 1px #f67d00'
        },
    }),
    singleValue:(provided,state) => ({
      ...provided,
      color: state.isDisabled?'#ccc':'white',
    }),
    input:(provided) => ({
      ...provided,
      color: 'white',
    }),
    option: (provided,state) => ({
      ...provided,
      backgroundColor: state.isSelected?'#f67d00':"white",
      color:state.isSelected?'white':'black',
      "&:hover":{
              backgroundColor: '#ff9020ff',
              color:' #ffffffff'
      },
  }),
  }

const PropertyStepFormStep3 = () => {
    const context=UsePropertyStepForm();
    const { t } = useTranslation();
    const [neighbourhoods,setNeighbourhoods]=useState([]);
    const [loadingNeighbourhoods,setLoadingNeighbourhoods]=useState(false);
    const [neighbourhoodsFailed,setNeighbourhoodsFailed]=useState(false);
    const locationId=context.property.location_id;

    useEffect(()=>{
        setNeighbourhoodsFailed(false);
        if(!locationId){
            setNeighbourhoods([]);
            return;
        }
        //a quick settlement change can answer out of order, so drop a response for a settlement no longer picked
        let current=true;
        setLoadingNeighbourhoods(true);
        apiFetch(`/api/location/${encodeURIComponent(locationId)}/neighbourhoods`)
            .then(res=>{
                if(!current) return;
                setNeighbourhoods(res.success ? res.neighbourhoods : []);
                setNeighbourhoodsFailed(!res.success);
            })
            .catch(e=>{
                if(current){
                    setNeighbourhoods([]);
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
    const handleOwnerNameChange=(event)=>{
        context.setProperty({...context.property,property_owner_name:event.target.value});
    }
    const handleOwnerPhoneChange=(event)=>{
        context.setProperty({...context.property,property_owner_phone:event.target.value});
    }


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
        <div className='PropertyStepFormStep3'>
            <LocationPicker label={t('propertyForm.searchPlace')} inputId="settlement" value={pickerValue} onSelect={handleLocationSelect}/>
            <p className="PropertyStepFormStep3-current-location">{currentLocation || t('propertyForm.noLocation')}</p>
            <div className="PropertyStepFormStep3-neighbourhood">
                <label htmlFor="neighbourhood">{t('property.fields.neighbourhood_id')}:</label>
                <Select inputId="neighbourhood"
                        options={neighbourhoodOptions}
                        value={neighbourhoodValue}
                        placeholder={neighbourhoodPlaceholder}
                        isDisabled={!locationId || loadingNeighbourhoods || !neighbourhoods.length}
                        isLoading={loadingNeighbourhoods}
                        onChange={handleNeighbourhoodChange}
                        styles={customStyles}
                        menuPortalTarget={document.body}
                />
            </div>
            <OsmCredit className="PropertyStepFormStep3-osm-credit"/>
            {/* maxLength matches the column widths the service checks; the owner fields aren't the broker's own,
                so the browser shouldn't autofill them. The phone allows room for spacing and a +30 prefix,
                which the service strips before checking for 10 digits */}
            <TextInputComponent mode="text" label={t('property.fields.property_address')} inputId="address" maxLength={60} value={context.property.property_address} onChange={handleAddressChange}/>
            <TextInputComponent mode="text" label={t('property.fields.property_owner_name')} inputId="ownerName" maxLength={45} autoComplete="off" value={context.property.property_owner_name} onChange={handleOwnerNameChange}/>
            <TextInputComponent mode="tel" label={t('property.fields.property_owner_phone')} inputId="ownerPhone" maxLength={20} autoComplete="off" value={context.property.property_owner_phone} onChange={handleOwnerPhoneChange}/>
        </div>
    )
}


export default PropertyStepFormStep3



