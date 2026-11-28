import {UsePropertyStepForm} from "../../PropertyStepFormContext/PropertyStepFormContext";
import CustomImageFileInput from '../../CustomImageFileInput/CustomImageFileInput';
import LostImagesNotice from '../../LostImagesNotice/LostImagesNotice';
import { useObjectURLs } from '../../../utils/useObjectURLs';
import { DEFAULT_HERO_IMAGE } from '../../../utils/propertyImages';
import '../StepsStyles/Step7.css';

const imageAPI=import.meta.env.VITE_IMAGE_API_URL;

//an edit shows the property's current images (they can't be removed or reordered yet) next to the new picks,
//which are added to them on update
const PropertyStepFormStep7 = () => {
    const context=UsePropertyStepForm();
    const urls=useObjectURLs(context.imageFiles);
    //the server only replaces the default hero image, so the first new pick is the cover only when there's no cover yet
    const heroImage=context.property?.hero_image;
    const newPickIsCover=!heroImage || heroImage===DEFAULT_HERO_IMAGE;

  return (
    <div className='PropertyStepFormStep7'>
        <LostImagesNotice onStep7/>
        <ul className='image-grid'>
            {context.existingImages.map((image,index)=>(
                <li key={image.image_id}>
                    <img src={imageAPI+image.image_path} alt={`Current image ${index+1}`}/>
                    {image.image_path===heroImage && <span className='cover-badge'>Cover</span>}
                </li>
            ))}
            {urls.map((url,index)=>(
                <li key={url}>
                    <img src={url} alt={`New image ${index+1}`}/>
                    {newPickIsCover && index===0 && <span className='cover-badge'>Cover</span>}
                    <button type="button" className='remove-image' aria-label={`Remove new image ${index+1}`} onClick={()=>context.removeImage(index)}>×</button>
                </li>
            ))}
        </ul>
        <CustomImageFileInput />
    </div>
  )
}

export default PropertyStepFormStep7
