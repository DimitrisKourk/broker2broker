import {UsePropertyStepForm} from "../../PropertyStepFormContext/PropertyStepFormContext";
import '../StepsStyles/Step1.css'

const PropertyStepFormStep1 = () => {
    const context=UsePropertyStepForm();
    
    const handleSaleClick=()=>{
        context.setProperty({...context.property,rental:0});
    }
    const handleRentClick=()=>{
        context.setProperty({...context.property,rental:1});
    }

  return (
    <div className='PropertyStepFormStep1'>
        {/* separate names make each radio its own tab stop: the form takes the arrow keys for changing step,
            so a shared group would leave the unpicked option unreachable from the keyboard */}
        <div className="middle" role="radiogroup" aria-label="Listing type">
            <label>
                <input 
                    type="radio" 
                    name="rental-rent" 
                    value={1} 
                    checked={context.property?.rental === 1} 
                    onChange={handleRentClick} 
                    /> 
                <div className="for-rent box">
                <span>Rent</span>
                </div>
            </label>

            <label>
                <input 
                    type="radio" 
                    name="rental-sale" 
                    value={0} 
                    checked={context.property?.rental === 0} 
                    onChange={handleSaleClick} 
                    />             
                    <div className="for-sale box">
                <span>Sale</span>
                </div>
            </label>
        </div>
    </div>
  )
}

export default PropertyStepFormStep1