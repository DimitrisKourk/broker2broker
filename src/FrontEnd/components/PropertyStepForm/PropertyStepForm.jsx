import {UsePropertyStepForm} from "../PropertyStepFormContext/PropertyStepFormContext";
import { useTranslation } from "react-i18next"
import PropertyStepFormStep1 from './Steps/PropertyStepFormStep1';
import PropertyStepFormStep2 from './Steps/PropertyStepFormStep2';
import PropertyStepFormStep3 from './Steps/PropertyStepFormStep3';
import PropertyStepFormStep4 from './Steps/PropertyStepFormStep4';
import './PropertyStepForm.css'
import PropertyStepFormStep5 from './Steps/PropertyStepFormStep5';
import PropertyStepFormStep6 from './Steps/PropertyStepFormStep6';
import PropertyStepFormStep7 from './Steps/PropertyStepFormStep7';
import PropertyStepFormStep8 from './Steps/PropertyStepFormStep8';
import PropertyStepFormStep9 from './Steps/PropertyStepFormStep9';

import StepFormNavigationSlider from "../StepFormNavigationSlider/StepFormNavigationSlider";
import { useEffect, useState } from "react";
import { loadMapView } from "../MapView/loadMapView";

const  PropertyStepForm=({type,propertyId})=> {
  const context=UsePropertyStepForm(); 
  const { t } = useTranslation();
  //which way the last step change went, so the new step's panel slides in from that side (none on first render).
  //Kept as state updated during render (React's pattern for deriving from a previous value), not in an effect,
  //so the new panel mounts with the right direction already set
  const [stepMove,setStepMove]=useState({step:context?.step,direction:'none'});
  if(stepMove.step!==context?.step){
    setStepMove({step:context?.step,direction:context?.step>stepMove.step ? 'forward' : 'back'});
  }
  //step 3 has a map: fetch its library now, so it's ready before the broker gets there
  useEffect(()=>{
    loadMapView().catch(()=>{});//nothing to do on failure here: step 3 makes the same import and handles it there
  },[]);
  useEffect(()=>{
    if(type==='update') context.getPropertyDetails(propertyId);
    //context isn't memoized by PropertyStepFormProvider (a new object every render), so adding it
    //here would refetch in a loop once getPropertyDetails() sets state - only re-run on type/propertyId change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[type,propertyId])

  //left/right arrows step through the form like the on-screen arrows (no next from step 9, nothing once submitted),
  //except while focus is in a text field or select, where the arrows already move the cursor or the menu.
  //Radios are taken over too (preventDefault stops them switching the pick), so a pick is made with a click or Space
  useEffect(()=>{
    const handleKeyDown=(event)=>{
      if(event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if(event.target.closest?.('input:not([type="radio"]), textarea, select, [contenteditable="true"]')) return;
      if(event.key==='ArrowRight' && context.step<9) context.nextStep();
      else if(event.key==='ArrowLeft' && context.step>1 && context.step<10) context.prevStep();
      else return;
      event.preventDefault();
    };
    document.addEventListener('keydown',handleKeyDown);
    return ()=>document.removeEventListener('keydown',handleKeyDown);
    //re-bound on each step change, since nextStep/prevStep close over the provider's current step;
    //the context object itself isn't memoized, so it stays out of the deps
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[context?.step])

  return (
    <div className='PropertyStepForm'>
      {type==='upload'?<div className='form-title'>{t('propertyForm.newProperty')}</div >
      :<div className='form-title'>{t('propertyForm.updateProperty')}</div >}
      {/* gone once the property is submitted (step 10) */}
      {context?.step!==10 && <StepFormNavigationSlider step={context?.step}/>}
      {/* the arrows hold the far left and right; the step's panel takes the height left under the slider */}
      <div className='property-form-body' data-step-direction={stepMove.direction}>
      <div className='upload-property-form-button prev'>
          {(context?.step!==1 && context?.step!==10) ? <button type="button" className='step-arrow' onClick={()=>context.prevStep()} aria-label={t('propertyForm.prevStep')}><svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" fill="currentColor" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path fillRule="evenodd" d="M9.224 1.553a.5.5 0 0 1 .223.67L6.56 8l2.888 5.776a.5.5 0 1 1-.894.448l-3-6a.5.5 0 0 1 0-.448l3-6a.5.5 0 0 1 .67-.223"/></svg></button>: null}
        </div>
        {context?.step===1 && <PropertyStepFormStep1/>}
        {context?.step===2 && <PropertyStepFormStep2/>}
        {context?.step===3 && <PropertyStepFormStep3/>}
        {context?.step===4 && <PropertyStepFormStep4/>}
        {context?.step===5 && <PropertyStepFormStep5/>}
        {context?.step===6 && <PropertyStepFormStep6/>}
        {context?.step===7 && <PropertyStepFormStep7/>}
        {context?.step===8 && <PropertyStepFormStep8/>}
        {context?.step===9 && <PropertyStepFormStep9 type={type}/>}
        {context?.step===10 && <div className='property-form-submitted'><h2>{t('propertyForm.submitted')}</h2></div>}
        <div className='upload-property-form-button next'>
          {(context?.step!==9 && context?.step!==10) ? <button type="button" className='step-arrow' onClick={()=>context.nextStep()} aria-label={t('propertyForm.nextStep')}><svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" fill="currentColor" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path fillRule="evenodd" d="M6.776 1.553a.5.5 0 0 1 .671.223l3 6a.5.5 0 0 1 0 .448l-3 6a.5.5 0 1 1-.894-.448L9.44 8 6.553 2.224a.5.5 0 0 1 .223-.671"/></svg></button>: null}
        </div>
      </div>
    </div>
  )
}

export default PropertyStepForm