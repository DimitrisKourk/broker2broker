import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { DndContext, DragOverlay, closestCenter, pointerWithin, MouseSensor, TouchSensor, useDroppable, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, rectSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {UsePropertyStepForm} from "../../PropertyStepFormContext/PropertyStepFormContext";
import CustomImageFileInput from '../../CustomImageFileInput/CustomImageFileInput';
import LostImagesNotice from '../../LostImagesNotice/LostImagesNotice';
import '../StepsStyles/Step7.css';

const imageAPI=import.meta.env.VITE_IMAGE_API_URL;
const TRASH_ID='trash';

const imageSrc=(image)=>image.url ?? imageAPI+image.image_path;

//the trash can only counts while the pointer is actually on it; inside the grid the nearest image is the drop
//target; anywhere else there's none, so letting go there does nothing
const makeCollisionDetection=(listRef)=>(args)=>{
    const onTrash=pointerWithin({...args,droppableContainers:args.droppableContainers.filter(container=>container.id===TRASH_ID)});
    if(onTrash.length) return onTrash;
    const pointer=args.pointerCoordinates;
    const grid=listRef.current?.getBoundingClientRect();
    if(!pointer || !grid || pointer.x<grid.left || pointer.x>grid.right || pointer.y<grid.top || pointer.y>grid.bottom) return [];
    return closestCenter({...args,droppableContainers:args.droppableContainers.filter(container=>container.id!==TRASH_ID)});
};

//one tile: dragged with the mouse or a touch to reorder, clicked (or Enter/Space) to select it for the trash can,
//Delete/Backspace removes it straight away. dnd-kit's keyboard dragging is left out because the form already
//uses the arrow keys to change step
const ImageTile=({image,index,selected,onSelect,onRemove})=>{
    const {setNodeRef,listeners,transform,transition,isDragging}=useSortable({id:image.key});
    const style={transform:CSS.Transform.toString(transform),transition};
    const { t } = useTranslation();
    const className=[isDragging && 'dragging',selected && 'selected'].filter(Boolean).join(' ') || undefined;

  return (
    <li ref={setNodeRef} style={style} data-key={image.key} className={className} {...listeners}>
        <button type="button" className='image-tile' aria-pressed={selected} onClick={()=>onSelect(image.key)}
            onKeyDown={(event)=>{
                if(event.key!=='Delete' && event.key!=='Backspace') return;
                event.preventDefault();
                onRemove(image.key,true);
            }}>
            <img src={imageSrc(image)} alt={t(image.file ? 'propertyForm.images.altNew' : 'propertyForm.images.altCurrent', {n:index+1})} draggable={false}/>
        </button>
        {index===0 && <span className='cover-badge'>{t('propertyForm.images.cover')}</span>}
        {image.file && <span className='new-badge'>{t('propertyForm.images.new')}</span>}
    </li>
  )
}

//deletes the selected image when pressed, or whichever image is dropped on it. Greyed out (and disabled) while
//nothing is selected and nothing is being dragged
const TrashButton=({selectedIndex,onDelete})=>{
    const {setNodeRef,isOver,active}=useDroppable({id:TRASH_ID});
    const { t } = useTranslation();
    const armed=selectedIndex!==-1 || Boolean(active);
    const label=selectedIndex!==-1 ? t('propertyForm.images.remove', {n:selectedIndex+1}) : t('propertyForm.images.selectToDelete');
    const className=['image-trash',armed && 'armed',isOver && 'over'].filter(Boolean).join(' ');

  return (
    <button ref={setNodeRef} type="button" className={className} disabled={!armed} aria-label={label} title={label} onClick={onDelete}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 6h18"/>
            <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/>
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
            <path d="M10 11v6M14 11v6"/>
        </svg>
    </button>
  )
}

//the property's images in order, cover first. Changes are only saved when the form is submitted
const PropertyStepFormStep7 = () => {
    const context=UsePropertyStepForm();
    const { t } = useTranslation();
    const images=context.images;
    const listRef=useRef(null);
    const [selectedKey,setSelectedKey]=useState(null);
    //the tile to focus once a keyboard delete re-renders the list, so the keyboard stays in the grid
    const [pendingFocus,setPendingFocus]=useState(null);
    const [announcement,setAnnouncement]=useState("");
    //a drag ends with a click on the tile that was dragged; this swallows it so a drag doesn't also select
    const draggedRef=useRef(false);
    //the image being dragged, drawn in a DragOverlay on top of the whole page while its tile stays behind as a placeholder
    const [activeKey,setActiveKey]=useState(null);
    const [overTrash,setOverTrash]=useState(false);
    const activeIndex=images.findIndex(image=>image.key===activeKey);
    const activeImage=images[activeIndex];
    //a short drag distance (mouse) or a press (touch) starts a drag, so clicks and scrolling still work
    const sensors=useSensors(
        useSensor(MouseSensor,{activationConstraint:{distance:5}}),
        useSensor(TouchSensor,{activationConstraint:{delay:200,tolerance:5}}),
    );
    const selectedIndex=images.findIndex(image=>image.key===selectedKey);

    useEffect(()=>{
        if(!pendingFocus) return;
        listRef.current?.querySelector(`[data-key="${pendingFocus}"] .image-tile`)?.focus();
        setPendingFocus(null);
    },[pendingFocus,images]);

    const select=(key)=>{
        if(draggedRef.current) return;
        setSelectedKey(current=>current===key ? null : key);
    };
    const remove=(key,keepFocus)=>{
        const index=images.findIndex(image=>image.key===key);
        if(index===-1) return;
        context.removeImage(key);
        if(key===selectedKey) setSelectedKey(null);
        if(keepFocus) setPendingFocus((images[index+1] ?? images[index-1])?.key ?? null);
        setAnnouncement(index===0 && images.length>1 ? t('propertyForm.images.removedNextCover') : t('propertyForm.images.removed'));
    };
    //undo puts the last removed image back; focus goes to it once the Undo button has nothing left to undo
    const undo=()=>{
        const key=context.restoreImage();
        if(!key) return;
        if(context.deletedImageCount===1) setPendingFocus(key);
        setAnnouncement(t('propertyForm.images.restored'));
    };
    const handleDragStart=({active})=>{
        draggedRef.current=true;
        setActiveKey(active.id);
    };
    const handleDragOver=({over})=>{
        setOverTrash(over?.id===TRASH_ID);
    };
    const handleDragFinish=()=>{
        setActiveKey(null);
        setOverTrash(false);
        setTimeout(()=>{draggedRef.current=false;},0);
    };
    const handleDragEnd=({active,over})=>{
        handleDragFinish();
        if(!over || active.id===over.id) return;
        if(over.id===TRASH_ID){
            remove(active.id);
            return;
        }
        const toIndex=images.findIndex(image=>image.key===over.id);
        context.moveImage(active.id,toIndex);
        setAnnouncement(toIndex===0 ? t('propertyForm.images.nowCover') : t('propertyForm.images.movedTo', {position: toIndex+1, total: images.length}));
    };

  return (
    <div className='PropertyStepFormStep7'>
        <LostImagesNotice onStep7/>
        {images.length>0 &&
            <p className='image-grid-hint'>
                {images.length>1 && t('propertyForm.images.dragHint')+' '}
                {t('propertyForm.images.selectHint')}
            </p>}
        <DndContext sensors={sensors} collisionDetection={makeCollisionDetection(listRef)} onDragStart={handleDragStart} onDragOver={handleDragOver} onDragEnd={handleDragEnd} onDragCancel={handleDragFinish}>
            <SortableContext items={images.map(image=>image.key)} strategy={rectSortingStrategy}>
                <ul className='image-grid' ref={listRef}>
                    {images.map((image,index)=>(
                        <ImageTile key={image.key} image={image} index={index} selected={image.key===selectedKey} onSelect={select} onRemove={remove}/>
                    ))}
                </ul>
            </SortableContext>
            <p className='visually-hidden' role="status">{announcement}</p>
            <CustomImageFileInput>
                <TrashButton selectedIndex={selectedIndex} onDelete={()=>remove(selectedKey,true)}/>
                {context.deletedImageCount>0 &&
                    <button type="button" className='image-undo' disabled={!context.canRestoreImage} onClick={undo}
                        aria-label={t('propertyForm.images.undo')}
                        title={context.canRestoreImage ? t('propertyForm.images.undo') : t('propertyForm.images.undoFull')}>
                        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M9 14L4 9l5-5"/>
                            <path d="M4 9h11a5 5 0 0 1 0 10h-4"/>
                        </svg>
                    </button>}
            </CustomImageFileInput>
            {/*portalled to <body> so the scrolling form can't clip it; no drop animation onto the trash, since that tile is gone*/}
            {createPortal(
                <DragOverlay zIndex={10000} dropAnimation={overTrash ? null : undefined}>
                    {activeImage &&
                        <div className='image-drag-overlay'>
                            <img src={imageSrc(activeImage)} alt="" draggable={false}/>
                            {activeIndex===0 && <span className='cover-badge'>{t('propertyForm.images.cover')}</span>}
                        </div>}
                </DragOverlay>,
                document.body
            )}
        </DndContext>
    </div>
  )
}

export default PropertyStepFormStep7
