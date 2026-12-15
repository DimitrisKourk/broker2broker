import { UsePropertyStepForm } from "../../PropertyStepFormContext/PropertyStepFormContext"
import { useTranslation } from "react-i18next"
import { valueOptions } from "../../../utils/valueLabels";
import TextInputComponent from "../../TextInputComponent/TextInputComponent";
import { parsePrice } from "../../../utils/price";
import '../StepsStyles/Step8.css';
import Select from "react-select";
import { formSelectStyles } from "../../../utils/selectStyles";
import { useSlidingMenu } from "../../../utils/useSlidingMenu";
//the search filters' look, sized for this step
const customStyles=formSelectStyles({width:"50%",marginLeft:"1em"});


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

  return (
    <div className="PropertyStepFormStep8">
        {context.property?.rental===1 ? <h2>{t('propertyForm.rentPrice')}</h2> : context.property?.rental===0 ? <h2>{t('propertyForm.sellingPrice')}</h2> : <h2>{t('property.fields.price')}</h2>}
        <div className="wrapper">
          <div className="price-input">
            {/* 0 is how a property without a price was stored, so it shows as an empty input */}
            <TextInputComponent mode="numeric" label={t('propertyForm.priceLabel')} inputId="price" maxLength={13} value={price || ""} onChange={handlePriceChange}/>
            {price!==undefined && price!=="" && price!==0 && parsePrice(price)===null &&
              <p className="field-hint" role="status">{t('propertyForm.priceHint')}</p>}
          </div>
          <div className='visibility-selection-container'>
            <label htmlFor="visibility">{t('propertyForm.visibilityLabel')}</label>
            <Select
                inputId="visibility" {...visibilityMenu}
                styles={customStyles}
                menuPortalTarget={document.body}
                value={visibilityOptions.find(option=>option.value===visibility) ?? null}
                onChange={handleVisibilityChange}
                options={visibilityOptions}
                />
          </div>
        </div>
        <label htmlFor="description"><h2>{t('property.fields.description')}</h2></label>
        <textarea name="description" id="description" rows={8} maxLength={DESCRIPTION_MAX_LENGTH} value={description} placeholder={t('propertyForm.descriptionPlaceholder')} onChange={handleDescriptionChange} aria-describedby="description-counter"></textarea>
        {/* read out with the textarea on focus, not on every keystroke */}
        <span id="description-counter" className={descriptionLeft<=DESCRIPTION_WARN_LEFT ? "description-counter near-limit" : "description-counter"}>
            {t('propertyForm.characters', {length: descriptionLength, max: DESCRIPTION_MAX_LENGTH})}{descriptionLeft===0 && t('propertyForm.limitReached')}
        </span>

    </div>
  )
}

export default PropertyStepFormStep8
