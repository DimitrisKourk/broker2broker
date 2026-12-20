import {UsePropertyStepForm} from "../../PropertyStepFormContext/PropertyStepFormContext";
import { useTranslation } from "react-i18next"
import ToggleSwitch from '../../ToggleSwitch/ToggleSwitch';
import Select from 'react-select';
import { selectStyles } from "../../../utils/selectStyles";
import { useSlidingMenu } from "../../../utils/useSlidingMenu";
import '../StepsStyles/Step4.css';
import TextInputComponent from '../../TextInputComponent/TextInputComponent';
import { floorOptions } from '../../../utils/floors';
import { hasBedrooms, hasBathrooms, hasElevator, isLand } from '../../../utils/propertyTypes';
import { useState } from 'react';
import { usesStremmata, cleanStremmataText, stremmataTextToSqm, sqmToStremmataText } from '../../../utils/area';

//0-10, where 10 stands for "10 and up"; the range is mirrored by ROOMS_MAX in property.service.js
const ROOM_OPTIONS=[0,1,2,3,4,5,6,7,8,9,10].map(value=>({value,label:value===10?"10+":String(value)}));

//the picked option by value, so 0 (ground floor, no bedrooms) shows as picked rather than as the placeholder
const pickedOption=(options,value)=>
    value===undefined || value===null || value==="" ? null : options.find(option=>option.value===Number(value)) ?? null;

const PropertyStepFormStep4 = () => {
    const context=UsePropertyStepForm();
    const bedsMenu=useSlidingMenu();
    const bathsMenu=useSlidingMenu();
    const floorMenu=useSlidingMenu();
    const { t } = useTranslation();
    const FLOOR_OPTIONS=floorOptions();
    //only the fields the type has; the server stores 0 for the rest (utils/propertyTypes.js)
    const type=context.property?.property_type;
    const showBeds=hasBedrooms(type);
    const showBaths=hasBathrooms(type);

    const handleSelectChange=(key)=>(option)=>{
        context.setProperty({...context.property,[key]:option.value});
    }
    const handleElevatorChange=(event)=>{
        context.setProperty({...context.property,elevator:event.target.checked});
    }
    //whole square meters only; the server rejects anything else
    const handleSqmChange=(event)=>{
        context.setProperty({...context.property,square_meters:event.target.value.replace(/\D/g,"")});
    }
    //land is typed in stremmata (utils/area.js) but kept in square meters like every other type. The text as typed
    //("4," halfway through "4,5") shows for as long as it still means the stored value; otherwise (an edited listing,
    //a cleared field) the stored value shows, converted
    const stremmata=usesStremmata(type);
    const [stremmataText,setStremmataText]=useState("");
    const sqm=context.property?.square_meters ?? "";
    const shownStremmata=stremmataTextToSqm(stremmataText)===String(sqm) ? stremmataText : sqmToStremmataText(sqm);
    const handleStremmataChange=(event)=>{
        const text=cleanStremmataText(event.target.value);
        setStremmataText(text);
        context.setProperty({...context.property,square_meters:stremmataTextToSqm(text)});
    }

    return (
        <div className='PropertyStepFormStep4 form-fields'>
                {stremmata
                    ? <TextInputComponent mode="decimal" label={t('property.fields.area_stremmata')} inputId="sqm" maxLength={9} value={shownStremmata} onChange={handleStremmataChange}/>
                    : <TextInputComponent mode="numeric" label={t('property.fields.square_meters')} inputId="sqm" maxLength={6} value={context.property?.square_meters ?? ""} onChange={handleSqmChange}/>}
                {(showBeds || showBaths) &&
                <div className='form-field-pair'>
                {showBeds &&
                <div className='form-field'>
                    <label htmlFor="beds">{t('property.fields.beds')}</label>
                    <Select inputId="beds" {...bedsMenu}
                            options={ROOM_OPTIONS}
                            value={pickedOption(ROOM_OPTIONS,context.property?.beds)}
                            placeholder={t('propertyForm.selectBedrooms')}
                            onChange={handleSelectChange("beds")}
                            styles={selectStyles}
                            menuPortalTarget={document.body}
                    />
                </div>}

                {showBaths &&
                <div className='form-field'>
                    <label htmlFor="baths">{t('property.fields.baths')}</label>
                    <Select inputId="baths" {...bathsMenu}
                            options={ROOM_OPTIONS}
                            value={pickedOption(ROOM_OPTIONS,context.property?.baths)}
                            placeholder={t('propertyForm.selectBathrooms')}
                            onChange={handleSelectChange("baths")}
                            styles={selectStyles}
                            menuPortalTarget={document.body}
                    />
                </div>}
                </div>}

                {!isLand(type) &&
                <div className='form-field'>
                    <label htmlFor="floor">{t('property.fields.floor')}</label>
                    <Select inputId="floor" {...floorMenu}
                            options={FLOOR_OPTIONS}
                            value={pickedOption(FLOOR_OPTIONS,context.property?.floor)}
                            placeholder={t('propertyForm.selectFloor')}
                            onChange={handleSelectChange("floor")}
                            styles={selectStyles}
                            menuPortalTarget={document.body}
                    />
                </div>}

                {hasElevator(type) &&
                <div>
                    <ToggleSwitch label={t('property.fields.elevator')} isChecked={!!context.property?.elevator} onToggle={handleElevatorChange}/>
                </div>}
        </div>
    )
}


export default PropertyStepFormStep4
