import { useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import Select from "react-select";
import PropertySearchBar from "../../components/PropertySearchBar/PropertySearchBar";
import RangePill from "./RangePill";
import { valueOptions } from "../../utils/valueLabels";
import { useSlidingMenu } from "../../utils/useSlidingMenu";
import { PROPERTY_TYPES } from "../../utils/propertyTypes";
import { placeParam, parseWhole, selectStyles } from "../Search/filterParams";

const steps=(from,to,step)=>Array.from({length:Math.floor((to-from)/step)+1},(_,index)=>from+index*step);

//suggested values for the Min/Max inputs; sale prices go by 1.000 up to 100.000, then by 50.000 up to 1.000.000
const PRESETS={
    sale:[...steps(1000,100000,1000),...steps(150000,1000000,50000)],
    rent:steps(100,1000,100),
    sqm:[5,...steps(10,100,10),...steps(150,500,50)]
};

const RANGES=[
    {name:"price",keys:["priceMin","priceMax"],labelKey:"search.filters.price",shortKey:"search.filters.priceShort"},
    {name:"sqm",keys:["sqmMin","sqmMax"],labelKey:"search.filters.sqm",shortKey:"search.filters.sqmShort",openEnded:true}
];

//the closed pill's text once a range is set, e.g. "€100.000 – €300.000"; null while empty or not a valid number
const rangeSummary=(name,typed,t)=>{
    const [min,max]=typed.map(parseWhole);
    if(min===null || max===null || (min==="" && max==="")) return null;
    const key=min!=="" && max!=="" ? "Range" : (min!=="" ? "Min" : "Max");
    const format=(value)=>value==="" ? undefined : value.toLocaleString('el-GR');
    return t(`search.chips.${name}${key}`,{min:format(min),max:format(max)});
}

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
    const typeMenu=useSlidingMenu();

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

    const setRange=(name)=>(index,value)=>{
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
                <div className="home-search-type">
                    <label htmlFor="home-search-type" className="visually-hidden">{t('search.filters.type')}</label>
                    <Select inputId="home-search-type" isMulti styles={selectStyles} menuPortalTarget={document.body}
                        options={typeOptions} placeholder={t('search.filters.type')}
                        {...typeMenu}
                        value={typeOptions.filter(option=>types.includes(option.value))}
                        onChange={(picked)=>setTypes(picked.map(option=>option.value))}
                        noOptionsMessage={()=>t('search.filters.noMoreTypes')}/>
                </div>

                {RANGES.map(range=>
                    <RangePill key={range.name} label={t(range.labelKey)} shortLabel={t(range.shortKey)}
                        values={ranges[range.name]} onChange={setRange(range.name)}
                        presets={range.name==="price" ? PRESETS[listing] : PRESETS[range.name]}
                        openEnded={range.openEnded}
                        summary={rangeSummary(range.name,ranges[range.name],t)}
                        error={errors[range.name] && t(errors[range.name])}/>
                )}
            </div>
        </form>
    )
}

export default HomeSearch
