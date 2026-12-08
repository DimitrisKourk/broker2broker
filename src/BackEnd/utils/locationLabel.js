//a place's display label, shared by the location search and the registration's area_of_operation.
//settlement needs short_name, community, qualifier, municipality_name, ambiguous (a sibling shares the name)
//and, for a neighbourhood, neighbourhood_name
//[neighbourhood ·] short name · community (only when a sibling shares the name) · (qualifier) · Δ. municipality
//municipality names are genitive ("Κοζάνης"), so they read as "Δ. Κοζάνης"
//parentOnly (the property search bar) stops a neighbourhood at its settlement, the place it sits in
const buildLabel=(settlement,parentOnly=false)=>{
    let parts=settlement.neighbourhood_name ? [settlement.neighbourhood_name] : [];
    parts.push(settlement.short_name);
    if(settlement.ambiguous && settlement.community){
        parts.push(settlement.community);
    }
    if(settlement.qualifier){
        parts.push(`(${settlement.qualifier})`);
    }
    if(!(parentOnly && settlement.neighbourhood_name)){
        parts.push(`Δ. ${settlement.municipality_name}`);
    }
    return parts.join(" · ");
}

//a municipality or regional unit picked in property search: "Δ. Λαμιέων · Π.Ε. Φθιώτιδας" / "Π.Ε. Φθιώτιδας"
//(both names are genitive, like the settlement label's municipality)
const buildAreaLabel=(area)=>area.level==="municipality"
    ? `Δ. ${area.short_name} · Π.Ε. ${area.regional_unit_name}`
    : `Π.Ε. ${area.short_name}`;

export {buildLabel,buildAreaLabel}
