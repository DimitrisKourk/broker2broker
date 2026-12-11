import { valueLabel } from "../../utils/valueLabels";
import { floorOptions } from "../../utils/floors";

//the stored values the search endpoint accepts (PROPERTY_STATES, ENERGY_CLASSES in property.service.js)
export const PROPERTY_STATES=["Renovated","Partially Renovated","Needs Renovation"];
export const ENERGY_CLASSES=["Α+","Α","Β+","Β","Γ","Δ","Ε","Ζ","Η"];
export const BEDS=[1,2,3,4];
export const AMENITIES=["elevator","parking","balcony"];
export const TYPING_DELAY_MS=600;
export const INT_MAX=2147483647;
export const YEAR_MIN=1800;
export const YEAR_MAX=new Date().getFullYear()+5;
//the built-in-or-after suggestions: every decade from 1900 up to this year, newest first
export const YEAR_PRESETS=Array.from({length:Math.floor((new Date().getFullYear()-1900)/10)+1},(_,index)=>1900+index*10).reverse();

//each picked place is a loc=<id>~<label> URL entry; the server only reads the id, the label brings the chip back
//after a reload
export const parsePlace=(value)=>{
    const [id,...label]=value.split("~");
    return {id,label:label.join("~") || id};
}
export const placeParam=(place)=>`${place.id}~${place.label}`;

//a typed number: Greek thousands dots and spaces are dropped; "" is "not set" and anything else non-numeric is null
export const parseWhole=(value)=>{
    const digits=value.replace(/[.\s]/g,"");
    if(digits==="") return "";
    return /^\d{1,10}$/.test(digits) && Number(digits)<=INT_MAX ? Number(digits) : null;
}

//react-select on the page's tokens; pair it with menuPortalTarget={document.body} so a panel can't clip the menu
export const selectStyles={
    menuPortal:base=>({...base,zIndex:1000}),
    control:(base,state)=>({...base,minHeight:44,backgroundColor:"var(--color-bg)",
        borderColor:state.isFocused ? "var(--color-accent)" : "var(--color-border-strong)",
        boxShadow:state.isFocused ? "0 0 0 1px var(--color-accent)" : "none",
        "&:hover":{borderColor:"var(--color-accent)"}}),
    placeholder:base=>({...base,color:"var(--color-text-muted)"}),
    input:base=>({...base,color:"var(--color-text)"}),
    singleValue:base=>({...base,color:"var(--color-text)"}),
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

//every filter's URL parameters, for "Clear all"; places, free text, sale/rent and sort are the search bar's
export const FILTER_PARAMS=["type","priceMin","priceMax","sqmMin","sqmMax","bedsMin","floorMin","builtAfter",
    ...AMENITIES,"state","energyMin","by"];

//one removable chip per active filter (per type for the type filter), in sidebar order
export function filterChips(params,t) {
    const chips=[];
    const money=(value)=>Number(value).toLocaleString('el-GR');
    const range=(minKey,maxKey,prefix,format)=>{
        const min=params.get(minKey);
        const max=params.get(maxKey);
        if(!min && !max) return;
        const key=min && max ? "Range" : (min ? "Min" : "Max");
        chips.push({id:prefix,label:t(`search.chips.${prefix}${key}`,{min:min && format(min),max:max && format(max)}),
            remove:{[minKey]:null,[maxKey]:null}});
    }
    const types=params.getAll("type");
    for(const type of types){
        chips.push({id:`type-${type}`,label:valueLabel('propertyType',type),remove:{type:types.filter(value=>value!==type)}});
    }
    range("priceMin","priceMax","price",money);
    range("sqmMin","sqmMax","sqm",money);
    if(params.get("bedsMin")) chips.push({id:"beds",label:t('search.chips.beds',{count:Number(params.get("bedsMin"))}),remove:{bedsMin:null}});
    if(params.get("floorMin")){
        const option=floorOptions().find(option=>String(option.value)===params.get("floorMin"));
        chips.push({id:"floor",label:t('search.chips.floor',{floor:option?.label ?? params.get("floorMin")}),remove:{floorMin:null}});
    }
    if(params.get("builtAfter")) chips.push({id:"built",label:t('search.chips.builtAfter',{year:params.get("builtAfter")}),remove:{builtAfter:null}});
    for(const key of AMENITIES){
        if(params.get(key)==="1") chips.push({id:key,label:t(`search.filters.${key}`),remove:{[key]:null}});
    }
    if(params.get("state")) chips.push({id:"state",label:valueLabel('propertyState',params.get("state")),remove:{state:null}});
    if(params.get("energyMin")) chips.push({id:"energy",label:t('search.chips.energy',{energyClass:params.get("energyMin")}),remove:{energyMin:null}});
    if(params.get("by")==="associates") chips.push({id:"by",label:t('search.filters.byAssociates'),remove:{by:null}});
    return chips;
}

