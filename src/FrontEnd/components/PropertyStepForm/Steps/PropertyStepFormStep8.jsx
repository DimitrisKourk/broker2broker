import { UsePropertyStepForm } from "../../PropertyStepFormContext/PropertyStepFormContext"
import { useTranslation } from "react-i18next"
import { valueOptions } from "../../../utils/valueLabels";
import TextInputComponent from "../../TextInputComponent/TextInputComponent";
import { parsePrice } from "../../../utils/price";
import '../StepsStyles/Step8.css';
import Select from "react-select";
import { selectStyles } from "../../../utils/selectStyles";
import { useSlidingMenu } from "../../../utils/useSlidingMenu";


//the stored values; the server only accepts these (VISIBILITIES in property.service.js)
const VISIBILITIES=["Private","Associates","Region","Public"];
const DESCRIPTION_MAX_LENGTH=500;
//the counter turns orange with this many characters left
const DESCRIPTION_WARN_LEFT=50;

const PropertyStepFormStep8 = () => {
    const context=UsePropertyStepForm();
    const visibilityMenu=useSlidingMenu();
    const { t } = useTranslation();
    const visibilityOptions=valueOptions("visibility",VISIBILITIES);
    const price=context.property?.price;
    const description=context.property?.description ?? "";
    //counted in characters, as the server and varchar count them
    const descriptionLength=[...description].length;
    const descriptionLeft=DESCRIPTION_MAX_LENGTH-descriptionLength;
    //the server stores Private when none is picked, so that's what shows
    const visibility=context.property?.visibility || "Private";

    const handlePriceChange=(e)=>{
        context.setProperty({...context.property,price:e.target.value});
    }
    const handleVisibilityChange=(option)=>{
        context.setProperty({...context.property,visibility:option.value});
    }
    const handleDescriptionChange=(e)=>{
        context.setProperty({...context.property,description:e.target.value});
    }
    const handleOwnerNameChange=(e)=>{
        context.setProperty({...context.property,property_owner_name:e.target.value});
    }
    const handleOwnerPhoneChange=(e)=>{
        context.setProperty({...context.property,property_owner_phone:e.target.value});
    }

  //price, visibility and owner on the left, the description on the right; stacked in that order on a narrow panel
  return (
    <div className="PropertyStepFormStep8 form-fields form-columns">
      <div className="form-columns-grid">
        <div className="form-column">
          {context.property?.rental===1 ? <h2>{t('propertyForm.rentPrice')}</h2> : context.property?.rental===0 ? <h2>{t('propertyForm.sellingPrice')}</h2> : <h2>{t('property.fields.price')}</h2>}
          <div className="form-field-pair">
            <div className="price-input">
              {/* 0 is how a property without a price was stored, so it shows as an empty input */}
              <TextInputComponent mode="numeric" label={t('propertyForm.priceLabel')} inputId="price" maxLength={13} value={price || ""} onChange={handlePriceChange}/>
              {price!==undefined && price!=="" && price!==0 && parsePrice(price)===null &&
                <p className="field-hint" role="status">{t('propertyForm.priceHint')}</p>}
            </div>
            <div className='form-field'>
              <label htmlFor="visibility">{t('propertyForm.visibilityLabel')}</label>
              <Select
                  inputId="visibility" {...visibilityMenu}
                  styles={selectStyles}
                  menuPortalTarget={document.body}
                  value={visibilityOptions.find(option=>option.value===visibility) ?? null}
                  onChange={handleVisibilityChange}
                  options={visibilityOptions}
                  />
            </div>
          </div>
          <h2 className="owner-heading">{t('propertyForm.ownerHeading')}</h2>
          {/* maxLength matches the column widths the service checks; the owner fields aren't the broker's own,
              so the browser shouldn't autofill them. The phone allows room for spacing and a +30 prefix,
              which the service strips before checking for 10 digits */}
          <TextInputComponent mode="text" label={t('property.fields.property_owner_name')} inputId="ownerName" maxLength={45} autoComplete="off" value={context.property?.property_owner_name} onChange={handleOwnerNameChange}/>
          <TextInputComponent mode="tel" label={t('property.fields.property_owner_phone')} inputId="ownerPhone" maxLength={20} autoComplete="off" value={context.property?.property_owner_phone} onChange={handleOwnerPhoneChange}/>
        </div>
        <div className="form-column description-column">
          <label htmlFor="description"><h2>{t('property.fields.description')}</h2></label>
          <textarea name="description" id="description" rows={8} maxLength={DESCRIPTION_MAX_LENGTH} value={description} placeholder={t('propertyForm.descriptionPlaceholder')} onChange={handleDescriptionChange} aria-describedby="description-counter"></textarea>
          {/* read out with the textarea on focus, not on every keystroke */}
          <span id="description-counter" className={descriptionLeft<=DESCRIPTION_WARN_LEFT ? "description-counter near-limit" : "description-counter"}>
              {t('propertyForm.characters', {length: descriptionLength, max: DESCRIPTION_MAX_LENGTH})}{descriptionLeft===0 && t('propertyForm.limitReached')}
          </span>
        </div>
      </div>
    </div>
  )
}

export default PropertyStepFormStep8
