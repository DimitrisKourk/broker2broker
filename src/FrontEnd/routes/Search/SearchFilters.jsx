import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Select from "react-select";
import { valueOptions } from "../../utils/valueLabels";
import { floorOptions } from "../../utils/floors";
import { PROPERTY_TYPES } from "../../utils/propertyTypes";
import { PROPERTY_STATES, ENERGY_CLASSES, BEDS, AMENITIES, TYPING_DELAY_MS, INT_MAX, YEAR_MIN, YEAR_MAX } from "./filterParams";

//react-select on the page's tokens; the menu is portaled so the mobile filter panel can't clip it
const selectStyles={
    menuPortal:base=>({...base,zIndex:1000}),
    control:(base,state)=>({...base,minHeight:44,backgroundColor:"var(--color-bg)",
        borderColor:state.isFocused ? "var(--color-accent)" : "var(--color-border-strong)",
        boxShadow:state.isFocused ? "0 0 0 1px var(--color-accent)" : "none",
        "&:hover":{borderColor:"var(--color-accent)"}}),
    placeholder:base=>({...base,color:"var(--color-text-muted)"}),
    input:base=>({...base,color:"var(--color-text)"}),
    menu:base=>({...base,backgroundColor:"var(--color-bg-elevated)",border:"1px solid var(--color-border-strong)"}),
    option:(base,state)=>({...base,color:"var(--color-text)",
        backgroundColor:state.isFocused ? "var(--color-bg-elevated-2)" : "transparent"}),
    multiValue:base=>({...base,backgroundColor:"var(--color-bg-elevated-2)",borderRadius:999}),
    multiValueLabel:base=>({...base,color:"var(--color-text)",paddingLeft:10}),
    multiValueRemove:base=>({...base,color:"var(--color-text-muted)",borderRadius:999,
        "&:hover":{backgroundColor:"var(--color-bg-elevated)",color:"var(--color-text)"}}),
    indicatorSeparator:base=>({...base,backgroundColor:"var(--color-border-strong)"}),
    dropdownIndicator:base=>({...base,color:"var(--color-text-muted)"}),
    clearIndicator:base=>({...base,color:"var(--color-text-muted)"}),
    noOptionsMessage:base=>({...base,color:"var(--color-text-muted)"})
};

//a typed number: Greek thousands dots and spaces are dropped; "" is "not set" and anything else non-numeric is null
const parseWhole=(value)=>{
    const digits=value.replace(/[.\s]/g,"");
    if(digits==="") return "";
    return /^\d{1,10}$/.test(digits) && Number(digits)<=INT_MAX ? Number(digits) : null;
}

//min/max number fields (or one field, with a single key). Typing updates the URL once it pauses or the field is
//left; a value the server would refuse, or a min above the max, shows an error here and isn't sent
function NumberFilter({id,label,keys,params,update,placeholders,limits}) {
    const { t } = useTranslation();
    const fromParams=keys.map(key=>params.get(key) ?? "");
    const [values,setValues]=useState(fromParams);
    const [error,setError]=useState(null);
    const timer=useRef(null);
    const paramsKey=fromParams.join("|");

    //follow the URL when it changes elsewhere (a removed chip, Clear all, back/forward)
    useEffect(()=>{
        setValues(paramsKey.split("|"));
        setError(null);
    },[paramsKey]);
    useEffect(()=>()=>clearTimeout(timer.current),[]);

    const commit=(next)=>{
        clearTimeout(timer.current);
        const parsed=next.map(parseWhole);
        if(parsed.some(value=>value===null)) return setError(t('search.filters.errors.number'));
        if(limits && parsed.some(value=>value!=="" && (value<limits.min || value>limits.max))){
            return setError(t('search.filters.errors.range',limits));
        }
        if(parsed.length===2 && parsed[0]!=="" && parsed[1]!=="" && parsed[0]>parsed[1]){
            return setError(t('search.filters.errors.minOverMax'));
        }
        setError(null);
        const changes=Object.fromEntries(keys.map((key,index)=>[key,parsed[index]==="" ? null : String(parsed[index])]));
        if(keys.some((key,index)=>(changes[key] ?? "")!==fromParams[index])) update(changes);
    }

    const handleChange=(index)=>(event)=>{
        const next=values.map((value,i)=>i===index ? event.target.value : value);
        setValues(next);
        clearTimeout(timer.current);
        timer.current=setTimeout(()=>commit(next),TYPING_DELAY_MS);
    }

    const errorId=`${id}-error`;
    return (
        <fieldset className="search-filter">
            <legend>{label}</legend>
            <div className="search-filter-range">
                {keys.map((key,index)=><span key={key} className="search-filter-range-item">
                    {index>0 && <span aria-hidden="true">–</span>}
                    <input id={index===0 ? id : `${id}-${index}`} type="text" inputMode="numeric" autoComplete="off"
                        className="search-filter-input" value={values[index]} placeholder={placeholders[index]}
                        aria-label={`${label}: ${placeholders[index]}`}
                        aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined}
                        onChange={handleChange(index)} onBlur={()=>commit(values)}
                        onKeyDown={(event)=>{ if(event.key==="Enter") commit(values); }}/>
                </span>)}
            </div>
            {error && <p id={errorId} className="search-filter-error">{error}</p>}
        </fieldset>
    )
}

//a native dropdown over one URL parameter; "" is "any"
function SelectFilter({id,label,param,params,update,anyLabel,options}) {
    return (
        <div className="search-filter">
            <label htmlFor={id}>{label}</label>
            <select id={id} className="search-filter-input" value={params.get(param) ?? ""}
                onChange={(event)=>update({[param]:event.target.value || null})}>
                <option value="">{anyLabel}</option>
                {options.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
        </div>
    )
}

function SearchFilters({params,update,onClear,hasFilters}) {
    const { t } = useTranslation();
    const typeOptions=valueOptions('propertyType',PROPERTY_TYPES);
    const pickedTypes=params.getAll("type");

    return (
        <div className="search-filters-body">
            <div className="search-filters-header">
                <h2>{t('search.filters.title')}</h2>
                {hasFilters && <button type="button" className="search-link-button" onClick={onClear}>{t('search.filters.clearAll')}</button>}
            </div>

            <div className="search-filter">
                <label htmlFor="filter-type">{t('search.filters.type')}</label>
                <Select inputId="filter-type" isMulti styles={selectStyles} menuPortalTarget={document.body}
                    options={typeOptions} placeholder={t('search.filters.anyType')}
                    value={typeOptions.filter(option=>pickedTypes.includes(option.value))}
                    onChange={(picked)=>update({type:picked.map(option=>option.value)})}
                    noOptionsMessage={()=>t('search.filters.noMoreTypes')}/>
            </div>

            <NumberFilter id="filter-price" label={t('search.filters.price')} keys={["priceMin","priceMax"]}
                params={params} update={update} placeholders={[t('search.filters.min'),t('search.filters.max')]}/>
            <NumberFilter id="filter-sqm" label={t('search.filters.sqm')} keys={["sqmMin","sqmMax"]}
                params={params} update={update} placeholders={[t('search.filters.min'),t('search.filters.max')]}/>

            <SelectFilter id="filter-beds" label={t('search.filters.beds')} param="bedsMin" params={params} update={update}
                anyLabel={t('search.filters.any')}
                options={BEDS.map(count=>({value:String(count),label:t('search.filters.atLeast',{value:count})}))}/>
            <SelectFilter id="filter-floor" label={t('search.filters.floor')} param="floorMin" params={params} update={update}
                anyLabel={t('search.filters.any')}
                options={floorOptions().map(option=>({value:String(option.value),label:t('search.filters.floorOption',{floor:option.label})}))}/>

            <NumberFilter id="filter-built" label={t('search.filters.builtAfter')} keys={["builtAfter"]}
                params={params} update={update} placeholders={[t('search.filters.year')]}
                limits={{min:YEAR_MIN,max:YEAR_MAX}}/>

            <fieldset className="search-filter">
                <legend>{t('search.filters.mustHave')}</legend>
                <div className="search-filter-checks">
                    {AMENITIES.map(key=>
                        <label key={key} className="search-filter-check">
                            <input type="checkbox" checked={params.get(key)==="1"}
                                onChange={(event)=>update({[key]:event.target.checked ? "1" : null})}/>
                            {t(`search.filters.${key}`)}
                        </label>
                    )}
                </div>
            </fieldset>

            <SelectFilter id="filter-state" label={t('search.filters.state')} param="state" params={params} update={update}
                anyLabel={t('search.filters.any')} options={valueOptions('propertyState',PROPERTY_STATES)}/>
            <SelectFilter id="filter-energy" label={t('search.filters.energy')} param="energyMin" params={params} update={update}
                anyLabel={t('search.filters.any')}
                options={ENERGY_CLASSES.map(value=>({value,label:t('search.filters.energyOption',{energyClass:value})}))}/>
            <SelectFilter id="filter-by" label={t('search.filters.by')} param="by" params={params} update={update}
                anyLabel={t('search.filters.byAnyone')}
                options={[{value:"associates",label:t('search.filters.byAssociates')}]}/>
        </div>
    )
}

export default SearchFilters
