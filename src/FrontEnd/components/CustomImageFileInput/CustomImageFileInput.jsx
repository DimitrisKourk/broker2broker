import { useRef, useState } from 'react';
import { UsePropertyStepForm } from '../PropertyStepFormContext/PropertyStepFormContext';
import { IMAGE_TYPES, IMAGE_MAX_MB, IMAGE_MAX_COUNT } from '../../utils/propertyImages';


const CustomImageFileInput = () => {
  const context=UsePropertyStepForm();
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
      <button type="button" onClick={handleImageUploadClick}>Add Images</button>
      <p className="image-input-hint">JPEG, PNG, WebP or GIF, up to {IMAGE_MAX_MB} MB each, {IMAGE_MAX_COUNT} at a time.</p>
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
