import { UsePropertyStepForm } from "../../PropertyStepFormContext/PropertyStepFormContext"
import { useTranslation } from "react-i18next"
import { valueLabel } from "../../../utils/valueLabels";
import PropertyDetailsTable from "../../PropertyDetailsTable/PropertyDetailsTable";
import { parsePrice } from "../../../utils/price";
import LostImagesNotice from "../../LostImagesNotice/LostImagesNotice";
import GoToStepButton from "../../GoToStepButton/GoToStepButton";
import '../StepsStyles/Step9.css';

//where each field the server checks (property.service.js) is entered, so a 400's field errors can link to it
//labels are property.fields.<field> in i18n/*.json
const FIELD_STEPS={
    rental:1,
    property_type:2,
    location_id:3, neighbourhood_id:3, property_address:3, property_owner_name:3, property_owner_phone:3,
    square_meters:4, beds:4, baths:4, floor:4, elevator:4,
    heating_type:5, heating_means:5, energy_class:5,
    construction_date:6, property_state:6, parking_space:6, balcony:6, balcony_square_meters:6, property_orientation:6,
    files:7,
    price:8, visibility:8, description:8,
};

const PropertyStepFormStep9 = ({type}) => {
    const context=UsePropertyStepForm();
    const { t } = useTranslation();
    const property=context.property;
    const missing=[
        property.rental!==0 && property.rental!==1 && {step:1,text:t('propertyForm.missingRental')},
        !property.property_type && {step:2,text:t('propertyForm.missingType')},
        !property.location_id && {step:3,text:t('propertyForm.missingSettlement')},
        !(Number(property.square_meters)>0) && {step:4,text:t('propertyForm.missingSqm')},
        parsePrice(property.price)===null && {step:8,text:t('propertyForm.missingPrice')},
    ].filter(Boolean);

    //what the specs table doesn't cover, so the whole submission can be checked here
    const place=[property.neighborhood,property.city].filter(Boolean).join(", ");
    const visibility=property.visibility || "Private";
    const newImages=context.imageNumber;
    const currentImages=context.images.length-newImages;
    const removedImages=context.removedImageCount;
    const images=[
        [currentImages>0 && t('propertyForm.currentImages', {count: currentImages}), newImages>0 && t('propertyForm.newImages', {count: newImages})].filter(Boolean).join(" + ") || t('common.none'),
        removedImages>0 && t('propertyForm.imagesToDelete', {count: removedImages}),
    ].filter(Boolean).join(", ");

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
            <dt>{t('property.fields.visibility')}</dt>
            <dd>{valueLabel("visibility",visibility)}</dd>
            <dt>{t('property.fields.files')}</dt><dd>{images}</dd>
            <dt className="listing-summary-description-term">{t('property.fields.description')}</dt><dd className="listing-summary-description">{property.description?.trim() || t('common.none')}</dd>
        </dl>
        <PropertyDetailsTable parent="stepForm"/>
        <LostImagesNotice/>
    </div>
  )
}

export default PropertyStepFormStep9
