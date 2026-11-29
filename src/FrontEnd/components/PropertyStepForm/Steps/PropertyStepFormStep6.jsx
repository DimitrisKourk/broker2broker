
import {UsePropertyStepForm} from "../../PropertyStepFormContext/PropertyStepFormContext";
import { useTranslation } from "react-i18next"
import { valueOptions } from "../../../utils/valueLabels";
import Select from 'react-select';
import ToggleSwitch from '../../ToggleSwitch/ToggleSwitch';
import TextInputComponent from '../../TextInputComponent/TextInputComponent';
import '../StepsStyles/Step6.css';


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

//the stored values; the server only accepts these (PROPERTY_STATES, ORIENTATIONS, PARKING_MAX in property.service.js)
const PROPERTY_STATES=["Renovated","Partially Renovated","Needs Renovation"];
const ORIENTATIONS=["North","South","East","West","Northeast","Northwest","Southeast","Southwest"];
//10 stands for "10 and up"
const parkingOptions=[0,1,2,3,4,5,6,7,8,9,10].map(value=>({value,label:value===10?"10+":value.toString()}));

const pickedOption=(options,value)=>options.find(option=>option.value===value) ?? null;

const PropertyStepFormStep6 = () => {
    const context=UsePropertyStepForm();
    const { t } = useTranslation();
    //labels follow the current language, so the options are built on each render
    const propertyStateOptions=valueOptions("propertyState",PROPERTY_STATES);
    const orientationOptions=valueOptions("orientation",ORIENTATIONS);

    //all three are optional, so clearing a pick (option is null) sets the field back to not set
    const handleSelectChange=(key,unset)=>(option)=>{
        context.setProperty({...context.property,[key]:option ? option.value : unset});
    }
    const handleConstructionYearChange=(event)=>{
        context.setProperty({...context.property,construction_date:event.target.value});
    }
    const handleBalconyChange=(event)=>{
        context.setProperty({...context.property,balcony:event.target.checked});
    }
    const handleBalconySqmChange=(event)=>{
        context.setProperty({...context.property,balcony_square_meters:event.target.value});
    }

  return (
    <div className='PropertyStepFormStep6'>
        {/* 0 is what the server stores for "not set", so it shows as an empty input */}
        <TextInputComponent mode="numeric" label={t('property.fields.construction_date')} inputId="constructionYear" maxLength={4} value={context.property?.construction_date || ""} onChange={handleConstructionYearChange}/>
        <div className='formSelectContainer'>
            <label htmlFor="propertyState">{t('property.fields.property_state')}:</label>
            <Select
                inputId="propertyState"
                styles={customStyles}
                menuPortalTarget={document.body}
                value={pickedOption(propertyStateOptions,context.property?.property_state)}
                onChange={handleSelectChange("property_state","")}
                options={propertyStateOptions}
                placeholder={t('propertyForm.selectPropertyState')}
                isClearable
                />
        </div>

        <div className='formSelectContainer'>
            <label htmlFor="parkingSpaces">{t('property.fields.parking_space')}:</label>
            <Select
                inputId="parkingSpaces"
                styles={customStyles}
                menuPortalTarget={document.body}
                value={pickedOption(parkingOptions,context.property?.parking_space)}
                onChange={handleSelectChange("parking_space",0)}
                options={parkingOptions}
                placeholder={t('propertyForm.selectParking')}
                isClearable
                />
        </div>

        <div className='formSelectContainer'>
            <label htmlFor="orientation">{t('property.fields.property_orientation')}:</label>
            <Select
                inputId="orientation"
                styles={customStyles}
                menuPortalTarget={document.body}
                value={pickedOption(orientationOptions,context.property?.property_orientation)}
                onChange={handleSelectChange("property_orientation","")}
                options={orientationOptions}
                placeholder={t('propertyForm.selectOrientation')}
                isClearable
                />
        </div>
        <div>
            {/* an edit loads balcony as 0/1 from the database, a draft as true/false */}
            <ToggleSwitch label={t('property.fields.balcony')} isChecked={Boolean(context.property?.balcony)} onToggle={handleBalconyChange}/>
        </div>
        {/* hidden when there's no balcony; the server then stores 0 whatever was typed */}
        {context.property?.balcony?
        <TextInputComponent mode="numeric" label={t('property.fields.balcony_square_meters')} inputId="balconysqm" maxLength={5} value={context.property?.balcony_square_meters || ""} onChange={handleBalconySqmChange}/>
        :null
        }

    </div>
  )
}

export default PropertyStepFormStep6
