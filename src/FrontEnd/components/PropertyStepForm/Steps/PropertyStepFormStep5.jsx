import {UsePropertyStepForm} from "../../PropertyStepFormContext/PropertyStepFormContext";
import { useTranslation } from "react-i18next"
import { valueOptions } from "../../../utils/valueLabels";
import Select from 'react-select';
import { formSelectStyles } from "../../../utils/selectStyles";
import { useSlidingMenu } from "../../../utils/useSlidingMenu";
import '../StepsStyles/Step5.css';
//the search filters' look, sized for this step
const customStyles=formSelectStyles({width:"50%",marginLeft:"1em"});

//the stored values; the server only accepts these (HEATING_TYPES, HEATING_MEANS, ENERGY_CLASSES in property.service.js)
const HEATING_TYPES=["Central Heating","Independant Heating","No Heating"];
const HEATING_MEANS=["Air Condition","Heating diesel","Gas","Wood","Pellets","Underfloor Heating","No Heating Means"];
//the Greek energy certificate (ΠΕΑ) scale, in Greek letters
const energyClassOptions=["Α+","Α","Β+","Β","Γ","Δ","Ε","Ζ","Η"].map(value=>({value,label:value}));

const pickedOption=(options,value)=>options.find(option=>option.value===value) ?? null;

const PropertyStepFormStep5 = () => {
    const context=UsePropertyStepForm();
    const heatingTypeMenu=useSlidingMenu();
    const heatingMeansMenu=useSlidingMenu();
    const energyClassMenu=useSlidingMenu();
    const { t } = useTranslation();
    //labels follow the current language, so the options are built on each render
    const heatingTypeOptions=valueOptions("heatingType",HEATING_TYPES);
    const heatingMeansOptions=valueOptions("heatingMeans",HEATING_MEANS);

    //all three are optional, so clearing a pick (option is null) sets the field back to not set
    const handleChange=(key)=>(option)=>{
        context.setProperty({...context.property,[key]:option ? option.value : ""});
    }

  return (
    <div className='PropertyStepFormStep5'>
        <div className='formSelectContainer'>
            <label htmlFor="heatingType">{t('property.fields.heating_type')}:</label>
            <Select
                inputId="heatingType" {...heatingTypeMenu}
                styles={customStyles}
                menuPortalTarget={document.body}
                value={pickedOption(heatingTypeOptions,context.property?.heating_type)}
                onChange={handleChange("heating_type")}
                options={heatingTypeOptions}
                placeholder={t('propertyForm.selectHeatingType')}
                isClearable
                />
        </div>
        <div className='formSelectContainer'>
            <label htmlFor="heatingMeans">{t('property.fields.heating_means')}:</label>
            <Select
                inputId="heatingMeans" {...heatingMeansMenu}
                styles={customStyles}
                menuPortalTarget={document.body}
                value={pickedOption(heatingMeansOptions,context.property?.heating_means)}
                onChange={handleChange("heating_means")}
                options={heatingMeansOptions}
                placeholder={t('propertyForm.selectHeatingMeans')}
                isClearable
                />
        </div>
        <div className='formSelectContainer'>
            <label htmlFor="energyClass">{t('property.fields.energy_class')}:</label>
            <Select
                inputId="energyClass" {...energyClassMenu}
                styles={customStyles}
                menuPortalTarget={document.body}
                value={pickedOption(energyClassOptions,context.property?.energy_class)}
                onChange={handleChange("energy_class")}
                options={energyClassOptions}
                placeholder={t('propertyForm.selectEnergyClass')}
                isClearable
                />
        </div>

    </div>
  )
}

export default PropertyStepFormStep5
