import { UsePropertyStepForm } from "../PropertyStepFormContext/PropertyStepFormContext";
import { useTranslation } from "react-i18next"
import './LostImagesNotice.css';

//picked images can't be kept in localStorage, so after a reload the draft only knows how many there were.
//On Step 7 the picker is right there; elsewhere the notice links to it
const LostImagesNotice = ({onStep7=false}) => {
    const context=UsePropertyStepForm();
    const { t } = useTranslation();
    const count=context.lostImageCount;
    if(count===0 || context.imageNumber>0) return null;

  return (
    <p className="lost-images-notice" role="status">
        {t('propertyForm.images.lost', {count})}{' '}
        {onStep7 ? t('propertyForm.images.pickAgainBelow') : t('propertyForm.images.pickAgainStep7')}
        {!onStep7 && <button type="button" onClick={()=>context.goToStep(7)}>{t('common.goToStep', {step: 7})}</button>}
        <button type="button" onClick={context.dismissLostImages}>{t('common.dismiss')}</button>
    </p>
  )
}

export default LostImagesNotice
