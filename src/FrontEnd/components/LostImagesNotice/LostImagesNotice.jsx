import { UsePropertyStepForm } from "../PropertyStepFormContext/PropertyStepFormContext";
import './LostImagesNotice.css';

//picked images can't be kept in localStorage, so after a reload the draft only knows how many there were.
//On Step 7 the picker is right there; elsewhere the notice links to it
const LostImagesNotice = ({onStep7=false}) => {
    const context=UsePropertyStepForm();
    const count=context.lostImageCount;
    if(count===0 || context.imageNumber>0) return null;

  return (
    <p className="lost-images-notice" role="status">
        {count===1 ? "The image you picked was" : `The ${count} images you picked were`} lost when the page reloaded.
        {onStep7 ? " Pick them again below." : " Pick them again on step 7."}
        {!onStep7 && <button type="button" onClick={()=>context.goToStep(7)}>Go to step 7</button>}
        <button type="button" onClick={context.dismissLostImages}>Dismiss</button>
    </p>
  )
}

export default LostImagesNotice
