import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { UsePropertyStepForm } from '../PropertyStepFormContext/PropertyStepFormContext';
import { IMAGE_TYPES, IMAGE_MAX_MB, IMAGE_MAX_COUNT } from '../../utils/propertyImages';


//children (e.g. step 7's trash can) sit in a row next to the Add button
const CustomImageFileInput = ({children}) => {
  const context=UsePropertyStepForm();
  const { t } = useTranslation();
  const fileInputRef = useRef(null);
  const [skipped,setSkipped]=useState([]);

  const handleImageUploadClick = () => {
    fileInputRef.current?.click();
  };

  const updateImage = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      setSkipped(context.cacheImages(Array.from(e.target.files)));
    }
    //cleared so a removed image can be picked again
    e.target.value="";
  };


  return (
    <div className={"image-input-container"}>
      <div className="image-input-actions">
        <button type="button" onClick={handleImageUploadClick}>{t('propertyForm.images.add')}</button>
        {children}
      </div>
      <p className="image-input-hint">{t('propertyForm.images.inputHint', {mb: IMAGE_MAX_MB, max: IMAGE_MAX_COUNT})}</p>
        <input
          ref={fileInputRef}
          type="file"
          accept={IMAGE_TYPES.join(",")}
          multiple
          style={{ display: "none" }}
          onChange={updateImage}
        />
      {skipped.length>0 &&
        <ul className="image-input-skipped" role="status">
          {skipped.map((message,index)=><li key={index}>{message}</li>)}
        </ul>}
      </div>
  );
}

export default CustomImageFileInput;
