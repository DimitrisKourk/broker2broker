import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import SuggestInput from "./SuggestInput";
import { parseWhole } from "../../routes/Search/filterParams";
import "./RangePill.css";

const format=(number)=>number.toLocaleString('el-GR');

//a min/max range as a compact pill ("Price") that opens to the right into Min – Max inputs with suggested values.
//It opens on hover, on keyboard focus and on click/tap (the pill stays open until a click outside), and stays open
//while it holds an error. The open panel floats over what's to its right; when there's no room there it opens to
//the left instead. Below 768px it's always open (see RangePill.css). floatOut is for a pill inside a scrolling box. presets are numbers; openEnded adds a last "N+"
//option that means "N" as a min and "no max" as a max. parse reads a typed value in the presets' unit (whole numbers
//unless given); decimal brings up a keyboard with a decimal comma on phones
function RangePill({label,shortLabel,values,onChange,presets,openEnded,summary,error,floatOut,parse=parseWhole,decimal}) {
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

    //floatOut, wider than the phone layout (where the panel is static, RangePill.css): the panel goes in the top layer
    //as a manual popover, so it paints above the scrolling box's own scrollbar (and everything else) yet stays in the
    //DOM here, so the hover/focus/click-outside checks below still see it as part of the pill. It's always "shown";
    //the open/closed look is the same visibility/clip-path as ever
    const [wide,setWide]=useState(()=>window.matchMedia("(min-width: 769px)").matches);
    useEffect(()=>{
        const query=window.matchMedia("(min-width: 769px)");
        const onChange=()=>setWide(query.matches);
        query.addEventListener("change",onChange);
        return ()=>query.removeEventListener("change",onChange);
    },[]);
    const topLayer=Boolean(floatOut) && wide;
    useLayoutEffect(()=>{
        const panel=panelRef.current;
        if(!topLayer || !panel) return;
        panel.showPopover();
        return ()=>{ if(panel.matches(":popover-open")) panel.hidePopover(); }
    },[topLayer]);

    //leaving waits a moment before closing, so a cursor just passing over (or slipping off the edge) doesn't collapse it
    const leaveTimer=useRef(null);
    const onMouseEnter=()=>{
        clearTimeout(leaveTimer.current);
        setHovered(true);
    }
    const onMouseLeave=()=>{
        clearTimeout(leaveTimer.current);
        leaveTimer.current=setTimeout(()=>setHovered(false),120);
    }
    useEffect(()=>()=>clearTimeout(leaveTimer.current),[]);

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

    //floatOut: the pill sits in a scrolling box (the search filters column) whose overflow would cut the panel off,
    //so the panel is fixed to the window instead and kept over the pill: placed on every render and on any scroll or
    //resize. Writing the style directly (rather than via state) keeps it in step with the scroll, frame for frame
    useLayoutEffect(()=>{
        const panel=panelRef.current;
        if(!floatOut || !panel) return;
        const place=()=>{
            const rect=rootRef.current.getBoundingClientRect();
            panel.style.top=`${rect.top}px`;
            panel.style.left=alignEnd ? "auto" : `${rect.left}px`;
            panel.style.right=alignEnd ? `${document.documentElement.clientWidth-rect.right}px` : "auto";
        }
        place();
        window.addEventListener("scroll",place,{capture:true,passive:true});
        window.addEventListener("resize",place);
        return ()=>{
            window.removeEventListener("scroll",place,{capture:true});
            window.removeEventListener("resize",place);
            panel.style.top=panel.style.left=panel.style.right="";
        }
    });

    //the closed panel is clipped to the pill's width, so it grows out of the pill and shrinks back into it
    useLayoutEffect(()=>{
        const toggle=toggleRef.current;
        if(!toggle) return;
        const observer=new ResizeObserver(()=>setToggleWidth(toggle.offsetWidth));
        observer.observe(toggle);
        return ()=>observer.disconnect();
    },[]);

    const [min,max]=values.map(parse);
    const last=presets[presets.length-1];
    const options=(index)=>{
        const fits=(number)=>index===0 ? (typeof max!=="number" || number<=max) : (typeof min!=="number" || number>=min);
        const list=presets.filter(fits).map(number=>({value:format(number),label:format(number)}));
        if(openEnded && fits(last)) list.push({value:index===0 ? format(last) : "",label:`${format(last)}+`});
        return list;
    }

    const placeholders=[t('search.filters.min'),t('search.filters.max')];

    return (
        <fieldset ref={rootRef} className={`range-pill${open ? " open" : ""}${alignEnd ? " align-end" : ""}${floatOut ? " float-out" : ""}`}
            style={toggleWidth ? {"--range-pill-closed":`${toggleWidth}px`} : undefined}
            onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave}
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
            <div ref={panelRef} id={panelId} className="range-pill-panel" popover={topLayer ? "manual" : undefined}>
                <div className="range-pill-row">
                    <span className="range-pill-label" aria-hidden="true">{shortLabel}</span>
                    {placeholders.map((placeholder,index)=><span key={placeholder} className="range-pill-item">
                        {index>0 && <span aria-hidden="true">–</span>}
                        <SuggestInput value={values[index]} onChange={(value)=>onChange(index,value)}
                            options={options(index)} placeholder={placeholder} inputMode={decimal ? "decimal" : "numeric"}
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
