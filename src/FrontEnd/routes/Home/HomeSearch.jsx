import { useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import Select from "react-select";
import PropertySearchBar from "../../components/PropertySearchBar/PropertySearchBar";
import { valueOptions } from "../../utils/valueLabels";
import { PROPERTY_TYPES } from "../../utils/propertyTypes";
import { placeParam, parseWhole, selectStyles } from "../Search/filterParams";

const RANGES=[
    {name:"price",keys:["priceMin","priceMax"],labelKey:"search.filters.price"},
    {name:"sqm",keys:["sqmMin","sqmMax"],labelKey:"search.filters.sqm"}
];

//a min/max range as typed: {params} for the URL, or {error} (an i18n key) when it can't be sent
const readRange=(keys,typed)=>{
    const parsed=typed.map(parseWhole);
    if(parsed.some(value=>value===null)) return {error:'search.filters.errors.number'};
    if(parsed[0]!=="" && parsed[1]!=="" && parsed[0]>parsed[1]) return {error:'search.filters.errors.minOverMax'};
    return {params:keys.map((key,index)=>[key,parsed[index]]).filter(([,value])=>value!=="")};
}

//the /home search: nothing is searched until Search (or Enter), which opens /search with the same URL parameters
//the /search page reads, so its bar, sidebar and chips pick everything up
function HomeSearch() {
    const { t } = useTranslation();
    const navigate=useNavigate();
    const [listing,setListing]=useState("sale");
    const [places,setPlaces]=useState([]);
    //the picker's typed text; kept out of state because it mustn't go back to the picker as its value
    const typedText=useRef("");
    const [types,setTypes]=useState([]);
    const [ranges,setRanges]=useState({price:["",""],sqm:["",""]});
    const [errors,setErrors]=useState({});
    const typeOptions=valueOptions('propertyType',PROPERTY_TYPES);

    const submit=(text=typedText.current)=>{
        const query=new URLSearchParams();
        if(listing==="rent") query.set("listing","rent");
        places.forEach(place=>query.append("loc",placeParam(place)));
        if(text.trim()) query.set("q",text.trim());
        types.forEach(type=>query.append("type",type));

        const nextErrors={};
        for(const range of RANGES){
            const {params,error}=readRange(range.keys,ranges[range.name]);
            if(error) nextErrors[range.name]=error;
            else params.forEach(([key,value])=>query.set(key,String(value)));
        }
        setErrors(nextErrors);
        if(Object.keys(nextErrors).length) return;

        const search=query.toString();
        navigate(search ? "/search?"+search : "/search");
    }

    const setRange=(name,index)=>(event)=>{
        const value=event.target.value;
        setRanges(current=>({...current,[name]:current[name].map((old,i)=>i===index ? value : old)}));
        setErrors(current=>({...current,[name]:undefined}));
    }

    return (
        <form className="home-search" role="search" aria-label={t('search.title')} noValidate
            onSubmit={(event)=>{event.preventDefault(); submit();}}>
            <PropertySearchBar inputId="home-search-location" listing={listing} onListingChange={setListing}
                places={places} onPlacesChange={setPlaces}
                onTextChange={(value)=>{typedText.current=value;}} onTextSubmit={submit}
                submitLabel={t('home.search.submit')}/>

            <div className="home-search-filters">
                <div className="home-search-filter">
                    <label htmlFor="home-search-type">{t('search.filters.type')}</label>
                    <Select inputId="home-search-type" isMulti styles={selectStyles} menuPortalTarget={document.body}
                        options={typeOptions} placeholder={t('search.filters.anyType')}
                        value={typeOptions.filter(option=>types.includes(option.value))}
                        onChange={(picked)=>setTypes(picked.map(option=>option.value))}
                        noOptionsMessage={()=>t('search.filters.noMoreTypes')}/>
                </div>

                {RANGES.map(range=>{
                    const label=t(range.labelKey);
                    const errorId=`home-search-${range.name}-error`;
                    const placeholders=[t('search.filters.min'),t('search.filters.max')];
                    return (
                        <fieldset className="home-search-filter" key={range.name}>
                            <legend>{label}</legend>
                            <div className="home-search-range">
                                {placeholders.map((placeholder,index)=><span key={placeholder} className="home-search-range-item">
                                    {index>0 && <span aria-hidden="true">–</span>}
                                    <input type="text" inputMode="numeric" autoComplete="off"
                                        value={ranges[range.name][index]} placeholder={placeholder}
                                        aria-label={`${label}: ${placeholder}`}
                                        aria-invalid={errors[range.name] ? true : undefined}
                                        aria-describedby={errors[range.name] ? errorId : undefined}
                                        onChange={setRange(range.name,index)}/>
                                </span>)}
                            </div>
                            {errors[range.name] && <p id={errorId} className="home-search-error">{t(errors[range.name])}</p>}
                        </fieldset>
                    )
                })}
            </div>
        </form>
    )
}

export default HomeSearch
