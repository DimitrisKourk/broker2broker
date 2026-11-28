import { useEffect, useRef, useState } from 'react';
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
    const label=`image ${index+1}`;

  return (
    <li ref={setNodeRef} style={style} data-key={image.key} className={isDragging ? 'dragging' : undefined} {...listeners}>
        <img src={image.url ?? imageAPI+image.image_path} alt={`${image.file ? "New" : "Current"} image ${index+1}`} draggable={false}/>
        {index===0 && <span className='cover-badge'>Cover</span>}
        {image.file && <span className='new-badge'>New</span>}
        <button type="button" className='remove-image' aria-label={`Remove ${label}`} onClick={()=>onRemove(image.key)}>×</button>
        <div className='image-tile-actions'>
            <button type="button" data-action="earlier" aria-label={`Move ${label} earlier`} disabled={index===0} onClick={()=>onMove(image.key,index-1,'earlier')}>◀</button>
            {index>0 && <button type="button" data-action="cover" aria-label={`Make ${label} the cover`} title="Make cover" onClick={()=>onMove(image.key,0,'cover')}>★</button>}
            <button type="button" data-action="later" aria-label={`Move ${label} later`} disabled={index===count-1} onClick={()=>onMove(image.key,index+1,'later')}>▶</button>
        </div>
    </li>
  )
}

//the property's images in order, cover first. Changes are only saved when the form is submitted
const PropertyStepFormStep7 = () => {
    const context=UsePropertyStepForm();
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
        setAnnouncement(toIndex===0 ? "Image is now the cover." : `Image moved to position ${toIndex+1} of ${images.length}.`);
        if(action) setPendingFocus({key,action});
    };
    const remove=(key)=>{
        const index=images.findIndex(image=>image.key===key);
        context.removeImage(key);
        setAnnouncement(index===0 && images.length>1 ? "Image removed. The next image is now the cover." : "Image removed.");
    };
    const handleDragEnd=({active,over})=>{
        if(!over || active.id===over.id) return;
        move(active.id,images.findIndex(image=>image.key===over.id));
    };

  return (
    <div className='PropertyStepFormStep7'>
        <LostImagesNotice onStep7/>
        {images.length>1 && <p className='image-grid-hint'>Drag the images, or use their arrows, to change the order. The first image is the cover.</p>}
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
            <p className='image-grid-hint'>{context.removedImageCount} current {context.removedImageCount===1 ? "image" : "images"} will be deleted when you submit.</p>}
        <p className='visually-hidden' role="status">{announcement}</p>
        <CustomImageFileInput />
    </div>
  )
}

export default PropertyStepFormStep7
