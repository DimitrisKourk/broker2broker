import { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next"
import { apiFetch } from "../../utils/apiClient";
import './LocationPicker.css'

const QUERY_MIN_LENGTH=2;
//a settlement and its neighbourhoods share a location_id, so a picked place is keyed by the narrower id
const placeId=(location)=>location.neighbourhood_id ?? location.location_id;
const DEBOUNCE_MS=250;

//settlement and neighbourhood autocomplete over /api/location/search; hands the picked location to onSelect.
//value is the picked location's label, which the parent rebuilds from its own state.
//plain drops the floating label so the input takes the surrounding form's styling (the parent supplies the
//<label>); placeholder, inputClassName, describedBy and onBlur pass through to the input.
//multiple (property search) keeps several picks as chips: selected is [{id,label,level}] and onChange gets the new
//list; value is then the free text, handed to onSubmitText on Enter when no suggestion is highlighted. Backspace in
//an empty input removes the last chip, and scope is passed to the search ("search" adds municipalities and
//regional units). onTextChange reports the typed text as it changes, for a parent with its own submit button; it
//must not be fed back as value, which would stop the suggestions
function LocationPicker({label,inputId,value,onSelect,plain=false,placeholder,inputClassName,describedBy,onBlur,
                         multiple=false,selected=[],onChange,onSubmitText,onTextChange,maxSelected=10,scope}) {
    const [query,setQuery]=useState(value || "");
    const [locations,setLocations]=useState([]);
    const [open,setOpen]=useState(false);
    const [activeIndex,setActiveIndex]=useState(-1);
    const [loading,setLoading]=useState(false);
    const [error,setError]=useState(false);
    const { t } = useTranslation();
    //apiFetch can't abort, so responses older than the latest request are ignored instead
    const latestRequest=useRef(0);
    //the picked label is shown in the input; don't search for it again
    const selectedLabel=useRef(value || null);
    const listRef=useRef(null);
    //what the list showed when it was last open, kept on screen while it slides shut (a pick clears the options)
    const lastShown=useRef({options:[],status:null});

    //follow the parent's label when it changes outside a pick here (e.g. its neighbourhood dropdown);
    //after a pick it replaces the search label with the parent's rebuilt one, as on returning to the step
    useEffect(()=>{
        selectedLabel.current=value || null;
        setQuery(value || "");
    },[value]);

    useEffect(()=>{
        const trimmed=query.trim();
        if(trimmed.length<QUERY_MIN_LENGTH || query===selectedLabel.current){
            latestRequest.current++;
            setLocations([]);
            setLoading(false);
            return;
        }
        const requestId=++latestRequest.current;
        setLoading(true);
        const timer=setTimeout(()=>{
            apiFetch('/api/location/search?q='+encodeURIComponent(trimmed)+(scope ? '&scope='+encodeURIComponent(scope) : ''))
                .then(res=>{
                    if(requestId!==latestRequest.current) return;
                    setLocations(res.success ? res.locations : []);
                    setError(res.success!==true);
                    setActiveIndex(-1);
                })
                .catch(e=>{
                    if(requestId!==latestRequest.current) return;
                    setLocations([]);
                    setError(true);
                    console.log(e);
                })
                .finally(()=>{
                    if(requestId===latestRequest.current) setLoading(false);
                });
        },DEBOUNCE_MS);
        return ()=>clearTimeout(timer);
    },[query,scope]);

    //places already picked as chips aren't offered again; the keyboard index runs over this list
    const options=multiple ? locations.filter(location=>!selected.some(place=>place.id===placeId(location))) : locations;
    const full=multiple && selected.length>=maxSelected;

    //keep the keyboard-highlighted option visible inside the scrolling list
    useEffect(()=>{
        if(activeIndex<0 || !listRef.current) return;
        listRef.current.children[activeIndex]?.scrollIntoView({block:"nearest"});
    },[activeIndex]);

    const selectLocation=(location)=>{
        if(multiple){
            if(!full) onChange([...selected,{id:placeId(location),label:location.label,level:location.level}]);
            selectedLabel.current=null;
            setQuery("");
            onTextChange?.("");
            setLocations([]);
            setOpen(false);
            setActiveIndex(-1);
            return;
        }
        onSelect(location);
        selectedLabel.current=location.label;
        setQuery(location.label);
        setLocations([]);
        setOpen(false);
        setActiveIndex(-1);
    }

    const handleChange=(event)=>{
        setQuery(event.target.value);
        onTextChange?.(event.target.value);
        setOpen(true);
    }

    const handleKeyDown=(event)=>{
        if(event.key==="ArrowDown"){
            event.preventDefault();
            setOpen(true);
            if(options.length) setActiveIndex((activeIndex+1)%options.length);
        }
        else if(event.key==="ArrowUp"){
            event.preventDefault();
            if(options.length) setActiveIndex(activeIndex<=0 ? options.length-1 : activeIndex-1);
        }
        else if(event.key==="Enter"){
            if(open && activeIndex>=0 && options[activeIndex] && !full){
                event.preventDefault();
                selectLocation(options[activeIndex]);
            }
            else if(multiple){
                //no suggestion picked: search the typed text as it is
                event.preventDefault();
                selectedLabel.current=query;
                setOpen(false);
                setActiveIndex(-1);
                onSubmitText?.(query.trim());
            }
        }
        else if(event.key==="Backspace" && multiple && query==="" && selected.length){
            onChange(selected.slice(0,-1));
        }
        else if(event.key==="Escape"){
            setOpen(false);
            setActiveIndex(-1);
        }
    }

    const listId=inputId+"-listbox";
    const showList=open && query.trim().length>=QUERY_MIN_LENGTH && query!==selectedLabel.current;

    let status=null;
    if(full) status=t('search.maxPlaces',{max:maxSelected});
    else if(loading && !options.length) status=t('propertyForm.searching');
    else if(error) status=t('propertyForm.searchFailed');
    else if(!options.length) status=t('propertyForm.noMatches');

    //the list stays in the DOM and slides open/shut (LocationPicker.css); while shut it shows its last contents
    if(showList) lastShown.current={options,status};
    const listOptions=showList ? options : lastShown.current.options;
    const listStatus=showList ? status : lastShown.current.status;

    const classNames=['location-picker'];
    if(plain || multiple) classNames.push('location-picker-plain');
    if(multiple) classNames.push('location-picker-multiple');

    return (
    <div className={classNames.join(' ')}>
        <div className={multiple ? "location-picker-box" : (plain ? undefined : "input-field")}>
            {multiple && selected.map((place,index)=>
                <span className="location-picker-chip" key={place.id}>
                    <span className="location-picker-chip-label" title={place.label}>{place.label}</span>
                    <button type="button" aria-label={t('search.removePlace',{place:place.label})}
                        onClick={()=>onChange(selected.filter((_,i)=>i!==index))}>
                        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.6"/></svg>
                    </button>
                </span>
            )}
            <input id={inputId} type="text" placeholder={plain || multiple ? placeholder : label} value={query} autoComplete="off"
                className={inputClassName} aria-describedby={describedBy}
                role="combobox" aria-expanded={showList} aria-controls={listId} aria-autocomplete="list"
                aria-activedescendant={showList && activeIndex>=0 ? `${listId}-${activeIndex}` : undefined}
                onChange={handleChange} onKeyDown={handleKeyDown}
                onFocus={()=>setOpen(true)} onBlur={(event)=>{setOpen(false); onBlur?.(event);}}/>
            {!plain && !multiple && <>
                <label htmlFor={inputId}>{label}</label>
                <div className="border-bottom"></div>
            </>}
        </div>
        <ul id={listId} ref={listRef} className={`location-picker-list${showList ? " open" : ""}`} role="listbox">
            {!full && listOptions.map((location,index)=>
                <li key={placeId(location)} id={`${listId}-${index}`} role="option"
                    aria-selected={showList && index===activeIndex}
                    className={showList && index===activeIndex ? "active" : ""}
                    //mousedown fires before the input's blur closes the list
                    onMouseDown={(event)=>{event.preventDefault(); selectLocation(location);}}
                    onMouseEnter={()=>setActiveIndex(index)}>
                    {location.label}
                    {multiple && location.level &&
                        <span className="location-picker-level">{t(`search.levels.${location.level}`)}</span>}
                </li>
            )}
            {listStatus && <li className="location-picker-status" aria-live="polite">{listStatus}</li>}
        </ul>
    </div>
    )
}

export default LocationPicker
