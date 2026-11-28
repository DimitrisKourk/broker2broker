import { useObjectURLs } from '../../utils/useObjectURLs';

const UploadImagePreviewContainer = ({images,imageSize,Ratio}) => {
  const urls=useObjectURLs(images);
  const imageStyle={
    width:imageSize,
    aspectRatio:Ratio,
    objectFit:"cover",
    borderRadius:"1rem"
  };

  return (
    <>
        {urls.map((url,index)=><img src={url} key={url} alt={`Picked image ${index+1}`} style={imageStyle} />)}
    </>
  )
}

export default UploadImagePreviewContainer
