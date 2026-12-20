import { useEffect, useId, useRef, useState } from "react";

//a text input with a list of suggested values under it (ARIA combobox): typing filters the list by the typed digits,
//arrows move through it, Enter/click picks. Each option is {value,label}, plus match when the label isn't what
//typing should match ("1990 onwards" matches as "1990"), and picking one hands its value to onChange. Enter with nothing highlighted is left alone, so it still submits the form
function SuggestInput({value,onChange,options,onBlur,inputMode="numeric",...inputProps}) {
    const listId=useId();
    const [open,setOpen]=useState(false);
    const [active,setActive]=useState(-1);
    const listRef=useRef(null);

    const typed=value.replace(/[.\s]/g,"");
    const shown=typed==="" ? options : options.filter(option=>(option.match ?? option.label).replace(/[.\s]/g,"").startsWith(typed));
    const expanded=open && shown.length>0;

    useEffect(()=>{
        if(active<0) return;
        listRef.current?.children[active]?.scrollIntoView({block:"nearest"});
    },[active]);

    const pick=(option)=>{
        onChange(option.value);
        setOpen(false);
        setActive(-1);
    }

    const onKeyDown=(event)=>{
        if(event.key==="ArrowDown" || event.key==="ArrowUp"){
            event.preventDefault();
            if(!open){ setOpen(true); return; }
            const step=event.key==="ArrowDown" ? 1 : -1;
            setActive(current=>Math.min(shown.length-1,Math.max(0,current+step)));
        }
        else if(event.key==="Enter" && expanded && active>=0){
            event.preventDefault();
            pick(shown[active]);
        }
        else if(event.key==="Escape" && expanded){
            event.preventDefault();
            event.stopPropagation();
            setOpen(false);
            setActive(-1);
        }
    }

    return (
        <span className="suggest-input">
            <input {...inputProps} type="text" inputMode={inputMode} autoComplete="off"
                role="combobox" aria-autocomplete="list" aria-expanded={expanded} aria-controls={listId}
                aria-activedescendant={expanded && active>=0 ? `${listId}-${active}` : undefined}
                value={value}
                onChange={(event)=>{onChange(event.target.value); setOpen(true); setActive(-1);}}
                onFocus={()=>setOpen(true)} onClick={()=>setOpen(true)}
                onBlur={(event)=>{setOpen(false); setActive(-1); onBlur?.(event);}}
                onKeyDown={onKeyDown}/>
            <ul id={listId} role="listbox" ref={listRef} className={`suggest-input-list${expanded ? " open" : ""}`}>
                {shown.map((option,index)=>
                    <li key={option.label} id={`${listId}-${index}`} role="option" aria-selected={index===active}
                        className={index===active ? "active" : undefined}
                        onMouseDown={(event)=>event.preventDefault()} onClick={()=>pick(option)}
                        onMouseEnter={()=>setActive(index)}>
                        {option.label}
                    </li>
                )}
            </ul>
        </span>
    )
}

export default SuggestInput
