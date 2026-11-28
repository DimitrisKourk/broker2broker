import {UsePropertyStepForm} from "../../PropertyStepFormContext/PropertyStepFormContext";
import ToggleSwitch from '../../ToggleSwitch/ToggleSwitch';
import Select from 'react-select';
import '../StepsStyles/Step4.css';
import TextInputComponent from '../../TextInputComponent/TextInputComponent';
import { FLOOR_OPTIONS } from '../../../utils/floors';
import { hasRooms } from '../../../utils/propertyTypes';
const customStyles = {
    container: provided => ({
    ...provided,
    width:"50%",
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

//0-10, where 10 stands for "10 and up"; the range is mirrored by ROOMS_MAX in property.service.js
const ROOM_OPTIONS=[0,1,2,3,4,5,6,7,8,9,10].map(value=>({value,label:value===10?"10+":String(value)}));

//the picked option by value, so 0 (ground floor, no bedrooms) shows as picked rather than as the placeholder
const pickedOption=(options,value)=>
    value===undefined || value===null || value==="" ? null : options.find(option=>option.value===Number(value)) ?? null;

const PropertyStepFormStep4 = () => {
    const context=UsePropertyStepForm();
    //parking and storage have no rooms, and parking no elevator; the server stores 0 for them (utils/propertyTypes.js)
    const showRooms=hasRooms(context.property?.property_type);
    const isParking=context.property?.property_type==="Parking";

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

    return (
        <div className='PropertyStepFormStep4'>
                <div className='text-input-wrapper'>
                    <TextInputComponent mode="numeric" label="Square Meters" inputId="sqm" maxLength={6} value={context.property?.square_meters ?? ""} onChange={handleSqmChange}/>
                </div>
                {showRooms && <>
                <div className='formSelectContainer'>
                    <label htmlFor="beds">
                    Beds:
                    </label>
                    <Select inputId="beds"
                            options={ROOM_OPTIONS}
                            value={pickedOption(ROOM_OPTIONS,context.property?.beds)}
                            placeholder="Select Bedrooms..."
                            onChange={handleSelectChange("beds")}
                            styles={customStyles}
                            menuPortalTarget={document.body}
                    />
                </div>

                <div className='formSelectContainer'>
                    <label htmlFor="baths">
                    Baths:
                    </label>
                    <Select inputId="baths"
                            options={ROOM_OPTIONS}
                            value={pickedOption(ROOM_OPTIONS,context.property?.baths)}
                            placeholder="Select Bathrooms..."
                            onChange={handleSelectChange("baths")}
                            styles={customStyles}
                            menuPortalTarget={document.body}
                    />
                </div>
                </>}

                <div className='formSelectContainer'>
                    <label htmlFor="floor">
                    Floor:
                    </label>
                    <Select inputId="floor"
                            options={FLOOR_OPTIONS}
                            value={pickedOption(FLOOR_OPTIONS,context.property?.floor)}
                            placeholder="Select Floor..."
                            onChange={handleSelectChange("floor")}
                            styles={customStyles}
                            menuPortalTarget={document.body}
                    />
                </div>

                {!isParking &&
                <div>
                    <ToggleSwitch label="Elevator" isChecked={!!context.property?.elevator} onToggle={handleElevatorChange}/>
                </div>}
        </div>
    )
}


export default PropertyStepFormStep4
