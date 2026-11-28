import {UsePropertyStepForm} from "../../PropertyStepFormContext/PropertyStepFormContext";
import Select from 'react-select';
import '../StepsStyles/Step5.css';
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

//the stored values; the server only accepts these (HEATING_TYPES, HEATING_MEANS, ENERGY_CLASSES in property.service.js)
const toOptions=(values)=>values.map(value=>({value,label:value}));
const heatingTypeOptions=toOptions(["Central Heating","Independant Heating","No Heating"]);
const heatingMeansOptions=toOptions(["Air Condition","Heating diesel","Gas","Wood","Pellets","Underfloor Heating","No Heating Means"]);
//the Greek energy certificate (ΠΕΑ) scale, in Greek letters
const energyClassOptions=toOptions(["Α+","Α","Β+","Β","Γ","Δ","Ε","Ζ","Η"]);

const pickedOption=(options,value)=>options.find(option=>option.value===value) ?? null;

const PropertyStepFormStep5 = () => {
    const context=UsePropertyStepForm();

    //all three are optional, so clearing a pick (option is null) sets the field back to not set
    const handleChange=(key)=>(option)=>{
        context.setProperty({...context.property,[key]:option ? option.value : ""});
    }

  return (
    <div className='PropertyStepFormStep5'>
        <div className='formSelectContainer'>
            <label htmlFor="heatingType">Heating Type:</label>
            <Select
                inputId="heatingType"
                styles={customStyles}
                menuPortalTarget={document.body}
                value={pickedOption(heatingTypeOptions,context.property?.heating_type)}
                onChange={handleChange("heating_type")}
                options={heatingTypeOptions}
                placeholder="Select Heating Type"
                isClearable
                />
        </div>
        <div className='formSelectContainer'>
            <label htmlFor="heatingMeans">Heating Means:</label>
            <Select
                inputId="heatingMeans"
                styles={customStyles}
                menuPortalTarget={document.body}
                value={pickedOption(heatingMeansOptions,context.property?.heating_means)}
                onChange={handleChange("heating_means")}
                options={heatingMeansOptions}
                placeholder="Select Heating Means"
                isClearable
                />
        </div>
        <div className='formSelectContainer'>
            <label htmlFor="energyClass">Energy Class:</label>
            <Select
                inputId="energyClass"
                styles={customStyles}
                menuPortalTarget={document.body}
                value={pickedOption(energyClassOptions,context.property?.energy_class)}
                onChange={handleChange("energy_class")}
                options={energyClassOptions}
                placeholder="Select Energy Class"
                isClearable
                />
        </div>

    </div>
  )
}

export default PropertyStepFormStep5
