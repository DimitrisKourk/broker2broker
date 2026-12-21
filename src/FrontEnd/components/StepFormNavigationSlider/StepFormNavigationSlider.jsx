import './StepFormNavigationSlider.css'
import { useTranslation } from 'react-i18next'
import { UsePropertyStepForm } from '../PropertyStepFormContext/PropertyStepFormContext'

//the label key of each step, in order (propertyForm.steps.<key>)
const STEPS=['listing','type','location','primary','secondary','heating','photos','price','overview'];

//the step bar over the form: one button per step, labelled under its dot. When the form is too narrow for
//all nine labels (container query in the CSS) only the dots show, with the current step's label on a line below
function StepFormNavigationSlider({step}) {
  const context=UsePropertyStepForm();
  const { t } = useTranslation();
  const currentKey=STEPS[step-1];

  return (
    <nav className='step-slider-container' aria-label={t('propertyForm.stepsNav')}>
      <ol className='step-slider'>
        {STEPS.map((key,index)=>{
          const n=index+1;
          const state=n===step ? 'current' : n<step ? 'passed' : 'upcoming';
          return (
            <li key={key} className={`step-slider-item ${state}`}>
              <button type='button' className='step-slider-button' onClick={()=>context.goToStep(n)}
                aria-current={n===step ? 'step' : undefined}
                aria-label={t('propertyForm.stepName',{n,label:t(`propertyForm.steps.${key}`)})}>
                <span className='step-slider-dot' aria-hidden='true'>{n}</span>
                <span className='step-slider-label' aria-hidden='true'>{t(`propertyForm.steps.${key}`)}</span>
              </button>
            </li>
          );
        })}
      </ol>
      {/* compact layout only; the buttons already tell screen readers which step is current */}
      {currentKey && <p className='step-slider-current' aria-hidden='true'>
        {t('propertyForm.stepOf',{n:step,total:STEPS.length,label:t(`propertyForm.steps.${currentKey}`)})}
      </p>}
    </nav>
  )
}

export default StepFormNavigationSlider
