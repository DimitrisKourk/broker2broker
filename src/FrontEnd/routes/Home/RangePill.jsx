import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import SuggestInput from "./SuggestInput";
import { parseWhole } from "../Search/filterParams";

const format=(number)=>number.toLocaleString('el-GR');

//a min/max range as a compact pill ("Price") that opens to the right into Min – Max inputs with suggested values.
//It opens on hover, on keyboard focus and on click/tap (the pill stays open until a click outside), and stays open
//while it holds an error. The open panel floats over what's to its right; when there's no room there it opens to
//the left instead. Below 768px it's always open (see Home.css). presets are numbers; openEnded adds a last "N+"
//option that means "N" as a min and "no max" as a max
function RangePill({label,shortLabel,values,onChange,presets,openEnded,summary,error}) {
    const { t } = useTranslation();
    const panelId=useId();
    const errorId=useId();
    const rootRef=useRef(null);
    const panelRef=useRef(null);
    const toggleRef=useRef(null);
    const [toggleWidth,setToggleWidth]=useState(null);
    const [hovered,setHovered]=useState(false);
    const [focused,setFocused]=useState(false);
    const [pinned,setPinned]=useState(false);
    const [alignEnd,setAlignEnd]=useState(false);
    const open=hovered || focused || pinned || Boolean(error);

    //a click outside unpins; listening only while pinned
    useEffect(()=>{
        if(!pinned) return;
        const onPointerDown=(event)=>{
            if(!rootRef.current?.contains(event.target)) setPinned(false);
        }
        document.addEventListener("pointerdown",onPointerDown);
        return ()=>document.removeEventListener("pointerdown",onPointerDown);
    },[pinned]);

    //open to the left when the panel would run past the right edge of the window
    useLayoutEffect(()=>{
        if(!open || !rootRef.current || !panelRef.current) return;
        const left=rootRef.current.getBoundingClientRect().left;
        setAlignEnd(left+panelRef.current.offsetWidth>document.documentElement.clientWidth);
    },[open]);

    //the closed panel is clipped to the pill's width, so it grows out of the pill and shrinks back into it
    useLayoutEffect(()=>{
        const toggle=toggleRef.current;
        if(!toggle) return;
        const observer=new ResizeObserver(()=>setToggleWidth(toggle.offsetWidth));
        observer.observe(toggle);
        return ()=>observer.disconnect();
    },[]);

    const [min,max]=values.map(parseWhole);
    const last=presets[presets.length-1];
    const options=(index)=>{
        const fits=(number)=>index===0 ? (typeof max!=="number" || number<=max) : (typeof min!=="number" || number>=min);
        const list=presets.filter(fits).map(number=>({value:format(number),label:format(number)}));
        if(openEnded && fits(last)) list.push({value:index===0 ? format(last) : "",label:`${format(last)}+`});
        return list;
    }

    const placeholders=[t('search.filters.min'),t('search.filters.max')];

    return (
        <fieldset ref={rootRef} className={`range-pill${open ? " open" : ""}${alignEnd ? " align-end" : ""}`}
            style={toggleWidth ? {"--range-pill-closed":`${toggleWidth}px`} : undefined}
            onMouseEnter={()=>setHovered(true)} onMouseLeave={()=>setHovered(false)}
            onFocus={()=>setFocused(true)}
            onBlur={(event)=>{ if(!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
            <legend className="visually-hidden">{label}</legend>
            <button type="button" ref={toggleRef} className={`range-pill-toggle${summary ? " has-value" : ""}`}
                aria-expanded={open} aria-controls={panelId} title={summary || undefined}
                onClick={()=>{
                    setPinned(true);
                    //the panel is visibility:hidden until this render lands, so focus the first input on the next frame
                    requestAnimationFrame(()=>panelRef.current?.querySelector("input")?.focus());
                }}>
                <span className="range-pill-text">{summary || shortLabel}</span>
            </button>
            <div ref={panelRef} id={panelId} className="range-pill-panel">
                <div className="range-pill-row">
                    <span className="range-pill-label" aria-hidden="true">{shortLabel}</span>
                    {placeholders.map((placeholder,index)=><span key={placeholder} className="range-pill-item">
                        {index>0 && <span aria-hidden="true">–</span>}
                        <SuggestInput value={values[index]} onChange={(value)=>onChange(index,value)}
                            options={options(index)} placeholder={placeholder}
                            aria-label={`${label}: ${placeholder}`}
                            aria-invalid={error ? true : undefined}
                            aria-describedby={error ? errorId : undefined}/>
                    </span>)}
                </div>
                {error && <p id={errorId} className="range-pill-error">{error}</p>}
            </div>
        </fieldset>
    )
}

export default RangePill
