import { parseWhole } from "../../routes/Search/filterParams";

//the price and m² ranges shared by the /home search and the /search sidebar
const steps=(from,to,step)=>Array.from({length:Math.floor((to-from)/step)+1},(_,index)=>from+index*step);

//suggested values for the Min/Max inputs; sale prices go by 1.000 up to 100.000, then by 50.000 up to 1.000.000
export const PRESETS={
    sale:[...steps(1000,100000,1000),...steps(150000,1000000,50000)],
    rent:steps(100,1000,100),
    sqm:[5,...steps(10,100,10),...steps(150,500,50)]
};

export const RANGES=[
    {name:"price",keys:["priceMin","priceMax"],labelKey:"search.filters.price",shortKey:"search.filters.priceShort"},
    {name:"sqm",keys:["sqmMin","sqmMax"],labelKey:"search.filters.sqm",shortKey:"search.filters.sqmShort",openEnded:true}
];

//the closed pill's text once a range is set, e.g. "€100.000 – €300.000"; null while empty or not a valid number
export const rangeSummary=(name,typed,t)=>{
    const [min,max]=typed.map(parseWhole);
    if(min===null || max===null || (min==="" && max==="")) return null;
    const key=min!=="" && max!=="" ? "Range" : (min!=="" ? "Min" : "Max");
    const format=(value)=>value==="" ? undefined : value.toLocaleString('el-GR');
    return t(`search.chips.${name}${key}`,{min:format(min),max:format(max)});
}

//a min/max range as typed: {params} for the URL, or {error} (an i18n key) when it can't be sent
export const readRange=(keys,typed)=>{
    const parsed=typed.map(parseWhole);
    if(parsed.some(value=>value===null)) return {error:'search.filters.errors.number'};
    if(parsed[0]!=="" && parsed[1]!=="" && parsed[0]>parsed[1]) return {error:'search.filters.errors.minOverMax'};
    return {params:keys.map((key,index)=>[key,parsed[index]]).filter(([,value])=>value!=="")};
}
