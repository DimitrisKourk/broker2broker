import { isLand } from './propertyTypes';

//a listing's area is always stored in whole square meters; land (plots, agricultural land) is typed and shown in
//stremmata, 1 στρέμμα = 1.000 m². Up to 3 decimals, so every value typed maps to a whole m² exactly
const SQM_PER_STREMMA=1000;
const STREMMA_DECIMALS=3;

const usesStremmata=(propertyType)=>isLand(propertyType);

//the stremmata as typed: digits and one decimal comma (a "." counts as one too), at most 3 decimals
const cleanStremmataText=(text)=>{
    const [whole,...rest]=String(text).replace(/\./g,",").replace(/[^\d,]/g,"").split(",");
    return rest.length ? `${whole},${rest.join("").slice(0,STREMMA_DECIMALS)}` : whole;
}

//typed stremmata as whole square meters, as the digits the form keeps ("" while nothing's typed)
const stremmataTextToSqm=(text)=>{
    const clean=cleanStremmataText(text);
    if(clean==="" || clean===",") return "";
    return String(Math.round(Number(clean.replace(",","."))*SQM_PER_STREMMA));
}

//square meters as the stremmata text the input shows, e.g. 4500 → "4,5" ("" when unset or 0)
const sqmToStremmataText=(sqm)=>{
    const value=Number(sqm);
    if(!(value>0)) return "";
    return String(value/SQM_PER_STREMMA).replace(".",",");
}

const formatNumber=(value,decimals=0)=>value.toLocaleString('el-GR',{maximumFractionDigits:decimals});

//the area in the type's unit, as a number for display: "4,5" for 4500 m² of land, "4.500" for an apartment
const formatAreaValue=(sqm,propertyType)=>usesStremmata(propertyType)
    ? formatNumber(Number(sqm)/SQM_PER_STREMMA,STREMMA_DECIMALS)
    : formatNumber(Number(sqm));

//the type's unit abbreviation (property.units.*): m² or στρ.
const areaUnitKey=(propertyType)=>`property.units.${usesStremmata(propertyType) ? "stremma" : "sqm"}`;

//the area with its unit, e.g. "4,5 στρ." or "4.500 m²"
const formatArea=(sqm,propertyType,t)=>`${formatAreaValue(sqm,propertyType)} ${t(areaUnitKey(propertyType))}`;

//whole euros per unit of the type's area (per m², or per stremma for land); null without a price or an area
const pricePerArea=(price,sqm,propertyType)=>{
    const area=Number(sqm);
    if(!price || !(area>0)) return null;
    return Math.round(usesStremmata(propertyType) ? price*SQM_PER_STREMMA/area : price/area);
}

export {usesStremmata,cleanStremmataText,stremmataTextToSqm,sqmToStremmataText,formatAreaValue,areaUnitKey,
    formatArea,pricePerArea};
