import { UsePropertyStepForm } from "../../PropertyStepFormContext/PropertyStepFormContext"
import { useTranslation } from "react-i18next"
import { valueLabel } from "../../../utils/valueLabels";
import PropertyDetailsTable from "../../PropertyDetailsTable/PropertyDetailsTable";
import { parsePrice } from "../../../utils/price";
import LostImagesNotice from "../../LostImagesNotice/LostImagesNotice";
import GoToStepButton from "../../GoToStepButton/GoToStepButton";
import '../StepsStyles/Step9.css';
import { usesStremmata } from "../../../utils/area";

//where each field the server checks (property.service.js) is entered, so a 400's field errors can link to it
//labels are property.fields.<field> in i18n/*.json
const FIELD_STEPS={
    rental:1,
    property_type:2,
    location_id:3, neighbourhood_id:3, property_address:3, pin_lat:3, pin_visibility:3,
    square_meters:4, beds:4, baths:4, floor:4, elevator:4,
    heating_type:6, heating_means:6, energy_class:6,
    construction_date:5, property_state:5, parking_space:5, balcony:5, balcony_square_meters:5, property_orientation:5,
    files:7,
    price:8, visibility:8, property_owner_name:8, property_owner_phone:8, description:8,
};

//who sees a set pin, by pin_visibility
const PIN_SUMMARY={hidden:'propertyForm.pinHidden',approximate:'propertyForm.pinApproximate',exact:'propertyForm.pinShown'};

const PropertyStepFormStep9 = ({type}) => {
    const context=UsePropertyStepForm();
    const { t } = useTranslation();
    const property=context.property;
    const missing=[
        property.rental!==0 && property.rental!==1 && {step:1,text:t('propertyForm.missingRental')},
        !property.property_type && {step:2,text:t('propertyForm.missingType')},
        !property.location_id && {step:3,text:t('propertyForm.missingSettlement')},
        !(Number(property.square_meters)>0) && {step:4,text:t(usesStremmata(property.property_type) ? 'propertyForm.missingArea' : 'propertyForm.missingSqm')},
        parsePrice(property.price)===null && {step:8,text:t('propertyForm.missingPrice')},
    ].filter(Boolean);

    //what the specs table doesn't cover, so the whole submission can be checked here
    //the municipality tells apart the many same-named settlements, as in Step 3's picker
    const place=[property.neighborhood,property.city,property.municipality && `Δ. ${property.municipality}`].filter(Boolean).join(", ");
    const visibility=property.visibility || "Private";
    //whether there is a pin and who sees it; the coordinates themselves are on the map in step 3
    const hasPin=property.pin_lat!==null && property.pin_lat!==undefined && property.pin_lat!=="";
    //without one, the smallest place picked stands in (as on step 3's map)
    let pinSummary=t('common.notDefined');
    if(hasPin) pinSummary=`${t('propertyForm.pinSet')} · ${t(PIN_SUMMARY[property.pin_visibility] ?? PIN_SUMMARY.hidden)}`;
    else if(property.neighbourhood_id && property.neighborhood) pinSummary=t('propertyForm.pinDefaultNeighbourhood',{name:property.neighborhood});
    else if(property.location_id && property.city) pinSummary=t('propertyForm.pinDefaultSettlement',{name:property.city});

  return (
    <div className="PropertyStepFormStep9">
        {/* the title shares its line with the submit button, at the far right */}
        <div className="PropertyStepFormStep9-header">
            <h2>{t('propertyForm.reviewTitle')}</h2>
            {/* a new property already saved by a failed attempt is updated on retry, not created again */}
            {type==='upload'?<button disabled={missing.length>0 || context.submitting} onClick={()=>{context.uploadProperty()}}>
                    {context.submitting ? t('propertyForm.uploading') : context.createdPropertyId!==null ? t('propertyForm.retryUpload') : t('propertyForm.uploadProperty')}</button>
                 : <button disabled={missing.length>0 || context.submitting} onClick={()=>{context.updateProperty()}}>
                    {context.submitting ? t('propertyForm.updating') : t('propertyForm.updateProperty')}</button>}
        </div>
        {/* what still blocks the submit comes first, right under the title and button.
            The slider can jump here past the required steps, and the server turns an incomplete property away */}
        {missing.length>0 &&
            <div className="PropertyStepFormStep9-missing">
                <span>{t('propertyForm.missingLabel')}</span>
                <ul>
                    {missing.map(({step,text})=>
                        <li key={step}>{text}<GoToStepButton step={step}/></li>)}
                </ul>
            </div>}
        {context.submitError &&
            <div className="PropertyStepFormStep9-error" role="alert">
                <p className="PropertyStepFormStep9-error-message">{context.submitError.message}</p>
                {Object.entries(context.submitError.errors).map(([field,message])=>
                    <p key={field}>
                        {FIELD_STEPS[field] ? t(`property.fields.${field}`) : field}: {message}
                        {FIELD_STEPS[field] && <GoToStepButton step={FIELD_STEPS[field]}/>}
                    </p>)}
            </div>}
        {property.rental===1 && <h3>{t('propertyForm.forRent')}</h3>}
        {property.rental===0 && <h3>{t('propertyForm.forSale')}</h3>}
        <dl className="listing-summary">
            <dt>{t('propertyForm.summaryType')}</dt><dd>{valueLabel("propertyType",property.property_type) || t('common.notDefined')}</dd>
            <dt>{t('propertyForm.summaryLocation')}</dt><dd>{place ? `${place}${property.region ? ` (${property.region})` : ""}` : t('common.notDefined')}</dd>
            <dt>{t('property.fields.property_address')}</dt><dd>{property.property_address?.trim() || t('common.notDefined')}</dd>
            <dt>{t('property.fields.pin_lat')}</dt>
            <dd>{pinSummary}</dd>
            <dt>{t('property.fields.visibility')}</dt>
            <dd>{valueLabel("visibility",visibility)}</dd>
        </dl>
        <PropertyDetailsTable parent="stepForm"/>
        <LostImagesNotice/>
    </div>
  )
}

export default PropertyStepFormStep9
