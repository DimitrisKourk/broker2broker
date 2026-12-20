import { useId, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import Select from "react-select";
import PropertySearchBar from "../../components/PropertySearchBar/PropertySearchBar";
import RangePill from "../../components/RangePill/RangePill";
import { rangesFor, presetsFor, rangeSummary, readRange } from "../../components/RangePill/ranges";
import { valueOptions } from "../../utils/valueLabels";
import { useSlidingMenu } from "../../utils/useSlidingMenu";
import { PROPERTY_TYPES } from "../../utils/propertyTypes";
import { PropertyTypeOptionLabel } from "../../components/PropertyTypeIcon/PropertyTypeIcon";
import { placeParam } from "../Search/filterParams";
import { selectStyles } from "../../utils/selectStyles";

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
    const placeErrorId=useId();

    const submit=(text=typedText.current)=>{
        const query=new URLSearchParams();
        if(listing==="rent") query.set("listing","rent");
        places.forEach(place=>query.append("loc",placeParam(place)));
        if(text.trim()) query.set("q",text.trim());
        types.forEach(type=>query.append("type",type));

        const nextErrors={};
        //a search needs at least one picked place (the server refuses one without); typed text alone doesn't count
        if(!places.length) nextErrors.loc='search.placeRequired';
        for(const range of rangesFor(types)){
            const {params,error}=readRange(range,ranges[range.name]);
            if(error) nextErrors[range.name]=error;
            else params.forEach(([key,value])=>query.set(key,String(value)));
        }
        setErrors(nextErrors);
        if(nextErrors.loc) document.getElementById("home-search-location")?.focus();
        if(Object.keys(nextErrors).length) return;

        navigate("/search?"+query.toString());
    }

    const setRange=(name)=>(index,value)=>{
        setRanges(current=>({...current,[name]:current[name].map((old,i)=>i===index ? value : old)}));
        setErrors(current=>({...current,[name]:undefined}));
    }

    return (
        <form className="home-search" role="search" aria-label={t('search.title')} noValidate
            onSubmit={(event)=>{event.preventDefault(); submit();}}>
            <PropertySearchBar inputId="home-search-location" listing={listing} onListingChange={setListing}
                places={places} onPlacesChange={(list)=>{ setPlaces(list); setErrors(current=>({...current,loc:undefined})); }}
                onTextChange={(value)=>{typedText.current=value;}} onTextSubmit={submit}
                submitLabel={t('home.search.submit')} describedBy={errors.loc ? placeErrorId : undefined}/>
            {errors.loc && <p id={placeErrorId} className="home-search-error" role="alert">{t(errors.loc)}</p>}

            <div className="home-search-filters">
                <div className="home-search-type">
                    <label htmlFor="home-search-type" className="visually-hidden">{t('search.filters.type')}</label>
                    <Select inputId="home-search-type" isMulti styles={selectStyles} menuPortalTarget={document.body}
                        options={typeOptions} formatOptionLabel={(option,{context})=><PropertyTypeOptionLabel option={option} context={context}/>}
                    placeholder={t('search.filters.type')}
                        {...typeMenu}
                        value={typeOptions.filter(option=>types.includes(option.value))}
                        onChange={(picked)=>setTypes(picked.map(option=>option.value))}
                        noOptionsMessage={()=>t('search.filters.noMoreTypes')}/>
                </div>

                {rangesFor(types).map(range=>
                    <RangePill key={range.name} label={t(range.labelKey)} shortLabel={t(range.shortKey)}
                        values={ranges[range.name]} onChange={setRange(range.name)}
                        presets={presetsFor(range,listing)}
                        openEnded={range.openEnded}
                        parse={range.scale.parse} decimal={range.chip==="stremma"}
                        summary={rangeSummary(range,ranges[range.name],t)}
                        error={errors[range.name] && t(errors[range.name])}/>
                )}
            </div>
        </form>
    )
}

export default HomeSearch
