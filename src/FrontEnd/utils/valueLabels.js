import i18n from "../i18n";

//display label for a stored property value (property type, heating, visibility...): the database keeps the English
//values the server checks, so only the label is translated (values.<group>.<value> in i18n/*.json). An unknown or
//empty value shows as stored. Uses i18n.t rather than the hook, so callers re-render on a language change only
//because they call useTranslation themselves
export const valueLabel=(group,value)=>
    value ? i18n.t(`values.${group}.${value}`,{defaultValue:String(value)}) : value;

//react-select options for a list of stored values
export const valueOptions=(group,values)=>values.map(value=>({value,label:valueLabel(group,value)}));
