import { useEffect, useRef } from "react";
import "./FoldingColumn.css";

//a column beside the search results. On wide screens it folds away to a narrow rail (folded, onFold), giving the
//results its width; under 900px it's a full-screen panel the page opens with a button of its own (open, onClose).
//label: its accessible name; railLabel: what the rail reads; foldLabel/unfoldLabel: the two fold buttons' names;
//closeLabel: the panel's button; width: its open width in pixels
function FoldingColumn({id,className,label,railLabel,foldLabel,unfoldLabel,closeLabel,width,folded,onFold,open,onClose,children}) {
    const closeButton=useRef(null);
    const foldButton=useRef(null);
    const unfoldButton=useRef(null);

    //the panel takes focus when it opens; the page gives it back to its own button on close
    useEffect(()=>{
        if(open) closeButton.current?.focus();
    },[open]);
    //focus moves to the button that undoes the fold, which is the only one left showing
    const fold=(next)=>{
        onFold(next);
        requestAnimationFrame(()=>(next ? unfoldButton : foldButton).current?.focus());
    }

    return (
        //wide screens: the column with the fold strip down its right edge; below that, display: contents
        <div className={folded ? "folding-column folded" : "folding-column"} style={{"--column-width":`${width}px`}}>
            <aside id={id} aria-label={label} className={`folding-column-panel ${className}${open ? " open" : ""}`}
                onKeyDown={(event)=>{ if(event.key==="Escape" && open) onClose(); }}>
                <button type="button" ref={closeButton} className="folding-column-close" onClick={onClose}>{closeLabel}</button>
                <div id={`${id}-body`} className="folding-column-body">{children}</div>
            </aside>
            {/* outside the aside: inside its scroll box, it would move with the content's scroll position */}
            <button type="button" ref={unfoldButton} className="folding-column-unfold" onClick={()=>fold(false)}
                aria-controls={`${id}-body`} aria-expanded="false" title={unfoldLabel}>
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.8"/></svg>
                <span className="folding-column-unfold-label">{railLabel}</span>
            </button>
            {/* stays mounted so it can narrow away with the column; folded, CSS hides it (visibility) once the fold is done */}
            <button type="button" ref={foldButton} className="folding-column-fold" onClick={()=>fold(true)}
                aria-label={foldLabel} title={foldLabel} aria-controls={`${id}-body`} aria-expanded="true">
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" strokeWidth="1.8"/></svg>
            </button>
        </div>
    )
}

export default FoldingColumn
