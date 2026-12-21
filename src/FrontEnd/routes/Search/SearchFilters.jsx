import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Select from "react-select";
import { valueOptions } from "../../utils/valueLabels";
import { useSlidingMenu } from "../../utils/useSlidingMenu";
import { usePendingValue } from "../../utils/usePendingValue";
import { floorOptions } from "../../utils/floors";
import { PROPERTY_TYPES } from "../../utils/propertyTypes";
import { PropertyTypeOptionLabel } from "../../components/PropertyTypeIcon/PropertyTypeIcon";
import RangePill from "../../components/RangePill/RangePill";
import SuggestInput from "../../components/RangePill/SuggestInput";
import ToggleChip from "../../components/ToggleChip/ToggleChip";
import { rangesFor, presetsFor, shownFromParams, rangeSummary, readRange } from "../../components/RangePill/ranges";
import { PROPERTY_STATES, ENERGY_CLASSES, BEDS, AMENITIES, TYPING_DELAY_MS, YEAR_MIN, YEAR_MAX, YEAR_PRESETS, parseWhole } from "./filterParams";
import { selectStyles } from "../../utils/selectStyles";

//the year a property was built in or after: a typed year, or one of the suggested decades. The URL follows the
//typing once it pauses (a picked suggestion included); a year the server would refuse shows an error and isn't sent
function YearFilter({id,label,param,params,update}) {
    const { t } = useTranslation();
    const fromParams=params.get(param) ?? "";
    const [value,setValue]=useState(fromParams);
    const [error,setError]=useState(null);
    const timer=useRef(null);

    //follow the URL when it changes elsewhere (a removed chip, Clear all, back/forward)
    useEffect(()=>{
        setValue(fromParams);
        setError(null);
    },[fromParams]);
    useEffect(()=>()=>clearTimeout(timer.current),[]);

    const commit=(next)=>{
        clearTimeout(timer.current);
        const year=parseWhole(next);
        if(year===null) return setError(t('search.filters.errors.number'));
        if(year!=="" && (year<YEAR_MIN || year>YEAR_MAX)){
            return setError(t('search.filters.errors.range',{min:YEAR_MIN,max:YEAR_MAX}));
        }
        setError(null);
        if(String(year)!==fromParams) update({[param]:year==="" ? null : String(year)});
    }

    const handleChange=(next)=>{
        setValue(next);
        clearTimeout(timer.current);
        timer.current=setTimeout(()=>commit(next),TYPING_DELAY_MS);
    }

    const options=YEAR_PRESETS.map(year=>({value:String(year),match:String(year),label:t('search.filters.yearOption',{year})}));
    const errorId=`${id}-error`;
    return (
        <div className="search-filter search-filter-year">
            <label htmlFor={id}>{label}</label>
            <SuggestInput id={id} value={value} onChange={handleChange} options={options}
                placeholder={t('search.filters.year')}
                aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined}
                onBlur={()=>commit(value)}/>
            {error && <p id={errorId} className="search-filter-error">{error}</p>}
        </div>
    )
}

//a price or area range as the /home pill. The URL follows the typing once it pauses (a picked suggestion included);
//a value the server would refuse, or a min above the max, shows on the pill and isn't sent. The area is in m² in
//the URL whatever unit the pill shows (stremmata when only land types are picked, ranges.js)
function RangeFilter({range,params,update,presets}) {
    const { t } = useTranslation();
    const fromParams=range.keys.map(key=>params.get(key) ?? "");
    const paramsKey=[range.chip,...fromParams].join("|");
    const [values,setValues]=useState(()=>shownFromParams(range,fromParams));
    const [error,setError]=useState(null);
    const timer=useRef(null);

    //follow the URL when it changes elsewhere (a removed chip, Clear all, back/forward), and the unit when the picked
    //types switch the area between m² and stremmata. range is left out: it's one of a few fixed objects, picked by
    //range.chip, which paramsKey already holds
    useEffect(()=>{
        setValues(shownFromParams(range,paramsKey.split("|").slice(1)));
        setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    },[paramsKey]);
    useEffect(()=>()=>clearTimeout(timer.current),[]);

    const commit=(next)=>{
        const {params:picked,error:errorKey}=readRange(range,next);
        if(errorKey) return setError(errorKey);
        setError(null);
        const changes=Object.fromEntries(range.keys.map(key=>[key,null]));
        picked.forEach(([key,value])=>{ changes[key]=String(value); });
        if(range.keys.some((key,index)=>(changes[key] ?? "")!==fromParams[index])) update(changes);
    }

    const handleChange=(index,value)=>{
        const next=values.map((old,i)=>i===index ? value : old);
        setValues(next);
        clearTimeout(timer.current);
        timer.current=setTimeout(()=>commit(next),TYPING_DELAY_MS);
    }

    return <RangePill label={t(range.labelKey)} shortLabel={t(range.shortKey)} values={values} onChange={handleChange}
        presets={presets} openEnded={range.openEnded} summary={rangeSummary(range,values,t)}
        parse={range.scale.parse} decimal={range.chip==="stremma"} error={error && t(error)} floatOut/>
}

//a single-choice dropdown over one URL parameter, styled and sliding like the type filter; "" is "any"
function SelectFilter({id,label,param,params,update,anyLabel,options}) {
    const menu=useSlidingMenu();
    const all=[{value:"",label:anyLabel},...options];
    const [current,setCurrent]=usePendingValue(params.get(param) ?? "");
    return (
        <div className="search-filter">
            <label htmlFor={id}>{label}</label>
            <Select inputId={id} styles={selectStyles} menuPortalTarget={document.body} isSearchable={false}
                options={all} value={all.find(option=>option.value===current) ?? all[0]}
                onChange={(picked)=>{ setCurrent(picked.value); update({[param]:picked.value || null}); }} {...menu}/>
        </div>
    )
}

//a "must have" checkbox over one URL parameter, "1" when ticked
function AmenityFilter({param,params,update}) {
    const { t } = useTranslation();
    const [checked,setChecked]=usePendingValue(params.get(param)==="1");
    return (
        <ToggleChip label={t(`search.filters.${param}`)} isChecked={checked}
            onToggle={(event)=>{
                setChecked(event.target.checked);
                update({[param]:event.target.checked ? "1" : null});
            }}/>
    )
}

function SearchFilters({params,update,onClear,hasFilters}) {
    const { t } = useTranslation();
    const typeOptions=valueOptions('propertyType',PROPERTY_TYPES);
    const [pickedTypes,setPickedTypes]=usePendingValue(params.getAll("type"));
    const typeMenu=useSlidingMenu();
    const listing=params.get("listing")==="rent" ? "rent" : "sale";

    return (
        <div id="search-filters-body" className="search-filters-body">
            <div className="search-filters-header">
                <h2>{t('search.filters.title')}</h2>
                {hasFilters && <button type="button" className="search-link-button" onClick={onClear}>{t('search.filters.clearAll')}</button>}
            </div>

            <div className="search-filter">
                <label htmlFor="filter-type">{t('search.filters.type')}</label>
                <Select inputId="filter-type" isMulti styles={selectStyles} menuPortalTarget={document.body}
                    options={typeOptions} formatOptionLabel={(option,{context})=><PropertyTypeOptionLabel option={option} context={context}/>}
                    placeholder={t('search.filters.anyType')}
                    value={typeOptions.filter(option=>pickedTypes.includes(option.value))}
                    onChange={(picked)=>{
                        const types=picked.map(option=>option.value);
                        setPickedTypes(types);
                        update({type:types});
                    }}
                    noOptionsMessage={()=>t('search.filters.noMoreTypes')} {...typeMenu}/>
            </div>

            {rangesFor(pickedTypes).map(range=>
                <RangeFilter key={range.name} range={range} params={params} update={update}
                    presets={presetsFor(range,listing)}/>
            )}

            <SelectFilter id="filter-beds" label={t('search.filters.beds')} param="bedsMin" params={params} update={update}
                anyLabel={t('search.filters.any')}
                options={BEDS.map(count=>({value:String(count),label:t('search.filters.atLeast',{value:count})}))}/>
            <SelectFilter id="filter-floor" label={t('search.filters.floor')} param="floorMin" params={params} update={update}
                anyLabel={t('search.filters.any')}
                options={floorOptions().map(option=>({value:String(option.value),label:t('search.filters.floorOption',{floor:option.label})}))}/>

            <YearFilter id="filter-built" label={t('search.filters.builtAfter')} param="builtAfter"
                params={params} update={update}/>

            <fieldset className="search-filter">
                <legend>{t('search.filters.mustHave')}</legend>
                <div className="search-filter-checks">
                    {AMENITIES.map(key=><AmenityFilter key={key} param={key} params={params} update={update}/>)}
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
