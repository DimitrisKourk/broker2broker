import i18n from "../i18n";

//floor is a smallint: the half-levels below ground get whole numbers, kept in order (basement below semi-basement).
//The range is mirrored by FLOOR_MIN/FLOOR_MAX in property.service.js; 10 stands for "10 and up"
const FLOOR_KEYS={"-2":"basement","-1":"semiBasement","0":"ground"};

//uses i18n.t rather than the hook, so callers re-render on a language change only because they call useTranslation
const floorLabel=(floor,{short=false}={})=>{
    const value=Number(floor) || 0;
    if(value===10) return "10+";
    const key=FLOOR_KEYS[value];
    return key ? i18n.t(`floors.${key}${short ? "Short" : ""}`) : String(value);
}

//built on each call so the labels follow the current language
const floorOptions=()=>[-2,-1,0,1,2,3,4,5,6,7,8,9,10].map(value=>({value,label:floorLabel(value)}));

export {floorLabel,floorOptions};
