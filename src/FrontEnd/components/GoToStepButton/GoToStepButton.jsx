import { UsePropertyStepForm } from "../PropertyStepFormContext/PropertyStepFormContext";
import { useTranslation } from "react-i18next"
import './GoToStepButton.css';

//a property-form "go to step N" link drawn as a turn-back arrow; the step number is in its label and tooltip
const GoToStepButton = ({step}) => {
    const context=UsePropertyStepForm();
    const { t } = useTranslation();
    const label=t('common.goToStep', {step});
  return (
    <button type="button" className="go-to-step-button" onClick={()=>context.goToStep(step)} aria-label={label} title={label}>
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
            <path fillRule="evenodd" d="M1.146 4.854a.5.5 0 0 1 0-.708l4-4a.5.5 0 1 1 .708.708L2.707 4H12.5A2.5 2.5 0 0 1 15 6.5v8a.5.5 0 0 1-1 0v-8A1.5 1.5 0 0 0 12.5 5H2.707l3.147 3.146a.5.5 0 1 1-.708.708z"/>
        </svg>
    </button>
  )
}

export default GoToStepButton
