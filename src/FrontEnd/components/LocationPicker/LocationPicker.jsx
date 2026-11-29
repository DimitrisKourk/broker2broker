import { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next"
import { apiFetch } from "../../utils/apiClient";
import './LocationPicker.css'

const QUERY_MIN_LENGTH=2;
const DEBOUNCE_MS=250;

//settlement and neighbourhood autocomplete over /api/location/search; hands the picked location to onSelect.
//value is the picked location's label, which the parent rebuilds from its own state.
//plain drops the floating label so the input takes the surrounding form's styling (the parent supplies the
//<label>); placeholder, inputClassName, describedBy and onBlur pass through to the input
function LocationPicker({label,inputId,value,onSelect,plain=false,placeholder,inputClassName,describedBy,onBlur}) {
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
            apiFetch('/api/location/search?q='+encodeURIComponent(trimmed))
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
    },[query]);

    //keep the keyboard-highlighted option visible inside the scrolling list
    useEffect(()=>{
        if(activeIndex<0 || !listRef.current) return;
        listRef.current.children[activeIndex]?.scrollIntoView({block:"nearest"});
    },[activeIndex]);

    const selectLocation=(location)=>{
        onSelect(location);
        selectedLabel.current=location.label;
        setQuery(location.label);
        setLocations([]);
        setOpen(false);
        setActiveIndex(-1);
    }

    const handleChange=(event)=>{
        setQuery(event.target.value);
        setOpen(true);
    }

    const handleKeyDown=(event)=>{
        if(event.key==="ArrowDown"){
            event.preventDefault();
            setOpen(true);
            if(locations.length) setActiveIndex((activeIndex+1)%locations.length);
        }
        else if(event.key==="ArrowUp"){
            event.preventDefault();
            if(locations.length) setActiveIndex(activeIndex<=0 ? locations.length-1 : activeIndex-1);
        }
        else if(event.key==="Enter"){
            if(open && activeIndex>=0 && locations[activeIndex]){
                event.preventDefault();
                selectLocation(locations[activeIndex]);
            }
        }
        else if(event.key==="Escape"){
            setOpen(false);
            setActiveIndex(-1);
        }
    }

    const listId=inputId+"-listbox";
    const showList=open && query.trim().length>=QUERY_MIN_LENGTH && query!==selectedLabel.current;

    let status=null;
    if(loading && !locations.length) status=t('propertyForm.searching');
    else if(error) status=t('propertyForm.searchFailed');
    else if(!locations.length) status=t('propertyForm.noMatches');

    return (
    <div className={plain ? 'location-picker location-picker-plain' : 'location-picker'}>
        <div className={plain ? undefined : "input-field"}>
            <input id={inputId} type="text" placeholder={plain ? placeholder : label} value={query} autoComplete="off"
                className={inputClassName} aria-describedby={describedBy}
                role="combobox" aria-expanded={showList} aria-controls={listId} aria-autocomplete="list"
                aria-activedescendant={showList && activeIndex>=0 ? `${listId}-${activeIndex}` : undefined}
                onChange={handleChange} onKeyDown={handleKeyDown}
                onFocus={()=>setOpen(true)} onBlur={(event)=>{setOpen(false); onBlur?.(event);}}/>
            {!plain && <>
                <label htmlFor={inputId}>{label}</label>
                <div className="border-bottom"></div>
            </>}
        </div>
        {showList &&
            <ul id={listId} ref={listRef} className="location-picker-list" role="listbox">
                {locations.map((location,index)=>
                    //a settlement and its neighbourhoods share a location_id
                    <li key={location.neighbourhood_id ?? location.location_id} id={`${listId}-${index}`} role="option"
                        aria-selected={index===activeIndex}
                        className={index===activeIndex ? "active" : ""}
                        //mousedown fires before the input's blur closes the list
                        onMouseDown={(event)=>{event.preventDefault(); selectLocation(location);}}
                        onMouseEnter={()=>setActiveIndex(index)}>
                        {location.label}
                    </li>
                )}
                {status && <li className="location-picker-status" aria-live="polite">{status}</li>}
            </ul>
        }
    </div>
    )
}

export default LocationPicker
