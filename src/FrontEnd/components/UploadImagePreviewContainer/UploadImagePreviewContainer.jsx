import { useObjectURLs } from '../../utils/useObjectURLs';
import { useTranslation } from 'react-i18next';

const UploadImagePreviewContainer = ({images,imageSize,Ratio}) => {
  const urls=useObjectURLs(images);
  const { t } = useTranslation();
  const imageStyle={
    width:imageSize,
    aspectRatio:Ratio,
    objectFit:"cover",
    borderRadius:"1rem"
  };

  return (
    <>
        {urls.map((url,index)=><img src={url} key={url} alt={t('propertyForm.images.altPicked', {n: index+1})} style={imageStyle} />)}
    </>
  )
}

export default UploadImagePreviewContainer
