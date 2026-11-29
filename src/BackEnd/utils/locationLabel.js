//a place's display label, shared by the location search and the registration's area_of_operation.
//settlement needs short_name, community, qualifier, municipality_name, ambiguous (a sibling shares the name)
//and, for a neighbourhood, neighbourhood_name
//[neighbourhood ·] short name · community (only when a sibling shares the name) · (qualifier) · Δ. municipality
//municipality names are genitive ("Κοζάνης"), so they read as "Δ. Κοζάνης"
const buildLabel=(settlement)=>{
    let parts=settlement.neighbourhood_name ? [settlement.neighbourhood_name] : [];
    parts.push(settlement.short_name);
    if(settlement.ambiguous && settlement.community){
        parts.push(settlement.community);
    }
    if(settlement.qualifier){
        parts.push(`(${settlement.qualifier})`);
    }
    parts.push(`Δ. ${settlement.municipality_name}`);
    return parts.join(" · ");
}

export {buildLabel}
