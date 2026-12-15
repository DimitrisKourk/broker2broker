import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { apiFetch } from '../../utils/apiClient';
import PropertyNoPhoto from '../PropertyNoPhoto/PropertyNoPhoto';
import { hasPhotos } from '../../utils/propertyImages';
import './PropertyCardPhotos.css';

const imageAPI=import.meta.env.VITE_IMAGE_API_URL;
//how far (px) a finger has to travel sideways before it counts as a swipe
const SWIPE_DISTANCE=40;

//the wide card's photo: the cover until the viewer steps to another one, then the property's photos,
//fetched on that first step so a page of results only downloads its covers.
//children sit over the photo (the admin visibility badge)
function PropertyCardPhotos({property, children}) {
    const { t } = useTranslation();
    const [images,setImages]=useState(null);
    const [index,setIndex]=useState(0);
    const [loading,setLoading]=useState(false);
    const [failed,setFailed]=useState(false);
    const touchStartX=useRef(null);

    const total=images ? images.length : (property.image_count ?? 0);
    const src=images ? imageAPI+images[index].image_path : imageAPI+property.hero_image;

    //warm up the neighbours of the photo on show, so stepping doesn't wait on a full-size download
    useEffect(()=>{
        if(!images || images.length<2) return;
        for(const step of [1,-1]){
            const next=images[(index+step+images.length)%images.length];
            new Image().src=imageAPI+next.image_path;
        }
    },[images,index]);

    const step=async (direction)=>{
        if(images){
            setIndex(current=>(current+direction+images.length)%images.length);
            return;
        }
        if(loading) return;
        setLoading(true);
        setFailed(false);
        try{
            const res=await apiFetch('/api/property/get-property-images/'+property.property_id);
            if(res.success===true && res.images.length>0){
                setImages(res.images);
                setIndex((direction+res.images.length)%res.images.length);
            }
            else{
                setFailed(true);
            }
        }
        catch(e){
            console.log(e);
            setFailed(true);
        }
        finally{
            setLoading(false);
        }
    };

    const onTouchStart=(e)=>{
        touchStartX.current=e.touches[0].clientX;
    };
    const onTouchEnd=(e)=>{
        if(touchStartX.current===null) return;
        const distance=e.changedTouches[0].clientX-touchStartX.current;
        touchStartX.current=null;
        if(Math.abs(distance)>=SWIPE_DISTANCE) step(distance<0 ? 1 : -1);
    };

    const stepping=total>1;
    return (
        <div className='property-card-media' aria-busy={loading}
            {...(stepping && {onTouchStart, onTouchEnd})}>
            {hasPhotos(property)
                ? <img className='property-card-img' src={src} alt={stepping ? t('property.photoAlt', {n: index+1}) : t('property.imageAlt')} />
                : <PropertyNoPhoto type={property.property_type} className='property-card-img'/>}
            {children}
            {stepping && <>
                <button type='button' className='property-card-photo-step property-card-photo-step--prev'
                    onClick={()=>step(-1)} disabled={loading} aria-label={t('property.card.prevPhoto')}>
                    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="currentColor" viewBox="0 0 16 16"><path fillRule="evenodd" d="M11.354 1.646a.5.5 0 0 1 0 .708L5.707 8l5.647 5.646a.5.5 0 0 1-.708.708l-6-6a.5.5 0 0 1 0-.708l6-6a.5.5 0 0 1 .708 0"/></svg>
                </button>
                <button type='button' className='property-card-photo-step property-card-photo-step--next'
                    onClick={()=>step(1)} disabled={loading} aria-label={t('property.card.nextPhoto')}>
                    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="currentColor" viewBox="0 0 16 16"><path fillRule="evenodd" d="M4.646 1.646a.5.5 0 0 1 .708 0l6 6a.5.5 0 0 1 0 .708l-6 6a.5.5 0 0 1-.708-.708L10.293 8 4.646 2.354a.5.5 0 0 1 0-.708"/></svg>
                </button>
                <p className={failed ? 'property-card-photo-count error' : 'property-card-photo-count'} aria-live='polite'>
                    {failed
                        ? t('property.card.photosError')
                        : <><span aria-hidden="true">{index+1} / {total}</span>
                            <span className='visually-hidden'>{t('property.card.photoPosition', {n: index+1, total})}</span></>}
                </p>
            </>}
        </div>
    );
}

export default PropertyCardPhotos;
