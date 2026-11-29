import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DndContext, closestCenter, MouseSensor, TouchSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, rectSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {UsePropertyStepForm} from "../../PropertyStepFormContext/PropertyStepFormContext";
import CustomImageFileInput from '../../CustomImageFileInput/CustomImageFileInput';
import LostImagesNotice from '../../LostImagesNotice/LostImagesNotice';
import '../StepsStyles/Step7.css';

const imageAPI=import.meta.env.VITE_IMAGE_API_URL;

//one tile: dragged with the mouse or a touch, or moved with its buttons from the keyboard. dnd-kit's keyboard
//dragging is left out because the form already uses the arrow keys to change step
const ImageTile=({image,index,count,onMove,onRemove})=>{
    const {setNodeRef,listeners,transform,transition,isDragging}=useSortable({id:image.key});
    const style={transform:CSS.Transform.toString(transform),transition};
    const { t } = useTranslation();
    const n=index+1;

  return (
    <li ref={setNodeRef} style={style} data-key={image.key} className={isDragging ? 'dragging' : undefined} {...listeners}>
        <img src={image.url ?? imageAPI+image.image_path} alt={t(image.file ? 'propertyForm.images.altNew' : 'propertyForm.images.altCurrent', {n})} draggable={false}/>
        {index===0 && <span className='cover-badge'>{t('propertyForm.images.cover')}</span>}
        {image.file && <span className='new-badge'>{t('propertyForm.images.new')}</span>}
        <button type="button" className='remove-image' aria-label={t('propertyForm.images.remove', {n})} onClick={()=>onRemove(image.key)}>×</button>
        <div className='image-tile-actions'>
            <button type="button" data-action="earlier" aria-label={t('propertyForm.images.moveEarlier', {n})} disabled={index===0} onClick={()=>onMove(image.key,index-1,'earlier')}>◀</button>
            {index>0 && <button type="button" data-action="cover" aria-label={t('propertyForm.images.makeCover', {n})} title={t('propertyForm.images.makeCoverTitle')} onClick={()=>onMove(image.key,0,'cover')}>★</button>}
            <button type="button" data-action="later" aria-label={t('propertyForm.images.moveLater', {n})} disabled={index===count-1} onClick={()=>onMove(image.key,index+1,'later')}>▶</button>
        </div>
    </li>
  )
}

//the property's images in order, cover first. Changes are only saved when the form is submitted
const PropertyStepFormStep7 = () => {
    const context=UsePropertyStepForm();
    const { t } = useTranslation();
    const images=context.images;
    const listRef=useRef(null);
    //the button to focus once a move re-renders the list, so the keyboard stays on the image that moved
    const [pendingFocus,setPendingFocus]=useState(null);
    const [announcement,setAnnouncement]=useState("");
    //a short drag distance (mouse) or a press (touch) starts a drag, so clicks on the buttons and scrolling still work
    const sensors=useSensors(
        useSensor(MouseSensor,{activationConstraint:{distance:5}}),
        useSensor(TouchSensor,{activationConstraint:{delay:200,tolerance:5}}),
    );

    useEffect(()=>{
        if(!pendingFocus) return;
        const tile=listRef.current?.querySelector(`[data-key="${pendingFocus.key}"]`);
        //an image moved to an end has that end's button disabled, so its other move button takes focus
        const button=[pendingFocus.action,'earlier','later'].map(action=>tile?.querySelector(`button[data-action="${action}"]:not(:disabled)`)).find(Boolean);
        button?.focus();
        setPendingFocus(null);
    },[pendingFocus,images]);

    const move=(key,toIndex,action)=>{
        context.moveImage(key,toIndex);
        setAnnouncement(toIndex===0 ? t('propertyForm.images.nowCover') : t('propertyForm.images.movedTo', {position: toIndex+1, total: images.length}));
        if(action) setPendingFocus({key,action});
    };
    const remove=(key)=>{
        const index=images.findIndex(image=>image.key===key);
        context.removeImage(key);
        setAnnouncement(index===0 && images.length>1 ? t('propertyForm.images.removedNextCover') : t('propertyForm.images.removed'));
    };
    const handleDragEnd=({active,over})=>{
        if(!over || active.id===over.id) return;
        move(active.id,images.findIndex(image=>image.key===over.id));
    };

  return (
    <div className='PropertyStepFormStep7'>
        <LostImagesNotice onStep7/>
        {images.length>1 && <p className='image-grid-hint'>{t('propertyForm.images.dragHint')}</p>}
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={images.map(image=>image.key)} strategy={rectSortingStrategy}>
                <ul className='image-grid' ref={listRef}>
                    {images.map((image,index)=>(
                        <ImageTile key={image.key} image={image} index={index} count={images.length} onMove={move} onRemove={remove}/>
                    ))}
                </ul>
            </SortableContext>
        </DndContext>
        {context.removedImageCount>0 &&
            <p className='image-grid-hint'>{t('propertyForm.images.willBeDeleted', {count: context.removedImageCount})}</p>}
        <p className='visually-hidden' role="status">{announcement}</p>
        <CustomImageFileInput />
    </div>
  )
}

export default PropertyStepFormStep7
