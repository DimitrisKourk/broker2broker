import { UsePropertyStepForm } from "../../PropertyStepFormContext/PropertyStepFormContext"
import TextInputComponent from "../../TextInputComponent/TextInputComponent";
import { parsePrice } from "../../../utils/price";
import '../StepsStyles/Step8.css';
import Select from "react-select";
const customStyles = {
    container: provided => ({
    ...provided,
    width:"50%",
    marginLeft: "1em"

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
    singleValue:(provided) => ({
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


//the stored values; the server only accepts these (VISIBILITIES in property.service.js)
const visibilityOptions=["Private","Associates","Region","Public"].map(value=>({value,label:value}));
const DESCRIPTION_MAX_LENGTH=500;
//the counter turns orange with this many characters left
const DESCRIPTION_WARN_LEFT=50;

const PropertyStepFormStep8 = () => {
    const context=UsePropertyStepForm();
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
        {context.property?.rental===1 ? <h2>Rent Price per Month</h2> : context.property?.rental===0 ? <h2>Selling Price</h2> : <h2>Price</h2>}
        <div className="wrapper">
          <div className="price-input">
            {/* 0 is how a property without a price was stored, so it shows as an empty input */}
            <TextInputComponent mode="numeric" label="Price (€)" inputId="price" maxLength={13} value={price || ""} handler={()=>handlePriceChange}/>
            {price!==undefined && price!=="" && price!==0 && parsePrice(price)===null &&
              <p className="field-hint" role="status">Whole euros, e.g. 150000 or 150.000</p>}
          </div>
          <div className='visibility-selection-container'>
            <label htmlFor="visibility">Property Visibility:</label>
            <Select
                inputId="visibility"
                styles={customStyles}
                menuPortalTarget={document.body}
                value={visibilityOptions.find(option=>option.value===visibility) ?? null}
                onChange={handleVisibilityChange}
                options={visibilityOptions}
                />
            {/* Region isn't implemented server-side yet: canAccessProperty only lets the owner see it */}
            {visibility==="Region" &&
              <p className="field-hint" role="status">Region sharing isn't live yet. Until then only you can see this listing.</p>}
          </div>
        </div>
        <label htmlFor="description"><h2>Description</h2></label>
        <textarea name="description" id="description" rows={8} maxLength={DESCRIPTION_MAX_LENGTH} value={description} placeholder="Short Property Description..." onChange={handleDescriptionChange} aria-describedby="description-counter"></textarea>
        {/* read out with the textarea on focus, not on every keystroke */}
        <span id="description-counter" className={descriptionLeft<=DESCRIPTION_WARN_LEFT ? "description-counter near-limit" : "description-counter"}>
            {descriptionLength} / {DESCRIPTION_MAX_LENGTH} characters{descriptionLeft===0 && " · Limit reached"}
        </span>

    </div>
  )
}

export default PropertyStepFormStep8
