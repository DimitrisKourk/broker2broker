import { INT_MAX, parseWhole } from "../../routes/Search/filterParams";
import { isLand } from "../../utils/propertyTypes";

//the price and area ranges shared by the /home search and the /search sidebar
const steps=(from,to,step)=>Array.from({length:Math.floor((to-from)/step)+1},(_,index)=>from+index*step);

//suggested values for the Min/Max inputs, in the unit the pill shows; sale prices go by 1.000 up to 100.000, then
//by 50.000 up to 1.000.000
export const PRESETS={
    sale:[...steps(1000,100000,1000),...steps(150000,1000000,50000)],
    rent:steps(100,1000,100),
    sqm:[5,...steps(10,100,10),...steps(150,500,50)],
    stremma:[0.5,1,2,3,4,5,10,15,20,30,50,100]
};

//typed stremmata: Greek thousands dots and spaces are dropped, a comma starts up to 3 decimals; "" is "not set" and
//anything else (or more than fits the URL's whole m²) is null
const parseStremmata=(value)=>{
    const text=value.replace(/[.\s]/g,"");
    if(text==="") return "";
    if(!/^\d{1,7}(,\d{1,3})?$/.test(text)) return null;
    const stremmata=Number(text.replace(",","."));
    return Math.round(stremmata*1000)<=INT_MAX ? stremmata : null;
}

//how a range's typed values map to the URL's: the price and m² ranges go as typed (whole numbers), land's area is
//typed in stremmata and sent as whole m² (1 στρέμμα = 1.000 m², as utils/area.js)
const WHOLE={parse:parseWhole,toParam:(value)=>value,fromParam:(value)=>value,errorKey:'search.filters.errors.number'};
const STREMMATA={parse:parseStremmata,toParam:(value)=>Math.round(value*1000),fromParam:(value)=>value/1000,
    errorKey:'search.filters.errors.stremmata'};

const PRICE={name:"price",keys:["priceMin","priceMax"],labelKey:"search.filters.price",shortKey:"search.filters.priceShort",
    chip:"price",scale:WHOLE};
const SQM={name:"sqm",keys:["sqmMin","sqmMax"],labelKey:"search.filters.sqm",shortKey:"search.filters.sqmShort",
    openEnded:true,chip:"sqm",scale:WHOLE};
const STREMMA={...SQM,labelKey:"search.filters.stremma",shortKey:"search.filters.stremmaShort",chip:"stremma",
    scale:STREMMATA};

//true when every picked type is land, so the area filter goes by the stremma; mixed or no types stay in m²
export const landOnly=(types)=>types.length>0 && types.every(isLand);

//the ranges for the picked types; the area one keeps its name and URL keys whichever unit it shows
export const rangesFor=(types)=>[PRICE,landOnly(types) ? STREMMA : SQM];

//the suggestions for a range: price ones follow sale/rent, the area ones its unit
export const presetsFor=(range,listing)=>range.name==="price" ? PRESETS[listing] : PRESETS[range.chip];

const format=(value)=>value.toLocaleString('el-GR',{maximumFractionDigits:3});

//URL values (m² for the area) as the pill shows them, with Greek thousands dots and decimal comma
export const shownFromParams=(range,list)=>list.map(value=>value==="" ? "" : format(range.scale.fromParam(Number(value))));

//the closed pill's text once a range is set, e.g. "€100.000 – €300.000"; null while empty or not a valid number
export const rangeSummary=(range,typed,t)=>{
    const [min,max]=typed.map(range.scale.parse);
    if(min===null || max===null || (min==="" && max==="")) return null;
    const key=min!=="" && max!=="" ? "Range" : (min!=="" ? "Min" : "Max");
    const shown=(value)=>value==="" ? undefined : format(value);
    return t(`search.chips.${range.chip}${key}`,{min:shown(min),max:shown(max)});
}

//a min/max range as typed: {params} for the URL, or {error} (an i18n key) when it can't be sent
export const readRange=(range,typed)=>{
    const parsed=typed.map(range.scale.parse);
    if(parsed.some(value=>value===null)) return {error:range.scale.errorKey};
    if(parsed[0]!=="" && parsed[1]!=="" && parsed[0]>parsed[1]) return {error:'search.filters.errors.minOverMax'};
    return {params:range.keys.map((key,index)=>[key,parsed[index]])
        .filter(([,value])=>value!=="").map(([key,value])=>[key,range.scale.toParam(value)])};
}
