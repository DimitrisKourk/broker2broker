import './PropertyDetailsImageSlider.css'
import { useTranslation } from 'react-i18next';
import Slider from "react-slick";
import { UsePropertyDetails } from '../PropertyDetailsContext/PropertyDetailsContext';
import PropertyNoPhoto from '../PropertyNoPhoto/PropertyNoPhoto';
import { hasPhotos } from '../../utils/propertyImages';
import "slick-carousel/slick/slick.css";
import "slick-carousel/slick/slick-theme.css";
import { useState,useEffect,useRef } from 'react';

function PropertyDetailsImageSlider() {

    const context=UsePropertyDetails();
    const { t } = useTranslation();
    const imageAPI= import.meta.env.VITE_IMAGE_API_URL;
    
    const [nav1, setNav1] = useState(null);
    const [nav2, setNav2] = useState(null);
    let sliderRef1 = useRef(null);
    let sliderRef2 = useRef(null);

    useEffect(() => {
        setNav1(sliderRef1);
        setNav2(sliderRef2);
    }, []);

    //nothing to slide through: the type's icon in place of the photos (until the property loads, neither shows)
    if(!context.property.property_id) return <div className="slider-container"/>;
    if(!hasPhotos(context.property)){
        return (
            <div className="slider-container slider-container-no-photo">
                <PropertyNoPhoto type={context.property.property_type} className='slider-no-photo'/>
            </div>
        );
    }

    return (
    <div className="slider-container">
      <Slider   
            asNavFor={nav2} 
            ref={slider => (sliderRef1 = slider)} 
            arrows={false}
        >
            {context.propertyImages.map((image,index)=>
                <div className='slider-image-container' key={image.image_id}>
                    <img className='slider-image'  src={imageAPI + image.image_path} alt={t('property.photoAlt', {n: index+1})} />
                </div>
            )}
      </Slider>
      <Slider
        asNavFor={nav1}
        ref={slider => (sliderRef2 = slider)}
        slidesToShow={4}
        swipeToSlide={true}
        focusOnSelect={true}
      >
        {context.propertyImages.map((image,index)=>
                <div key={image.image_id}>
                    <img className='small-slider-image'  src={imageAPI + image.image_path} alt={t('property.thumbAlt', {n: index+1})} />
                </div>
            )}
      </Slider>
    </div>
  );

}

export default PropertyDetailsImageSlider;
