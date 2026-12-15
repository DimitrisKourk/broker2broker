import './PropertyTypeIcon.css'

//24px line icons, one per stored type (utils/propertyTypes.js). Each has white lines (body) and one orange detail
//(accent), drawn first so the white lines sit on top of it. Accent shapes marked fill are solid (the doors).
//land types share a dashed square; each side is its own path so every corner gets a full dash
const LAND_EDGES=['M4 4h16','M20 4v16','M20 20H4','M4 20V4'];
const ICONS={
    "Appartment":{
        body:['M5 21V4.5A1.5 1.5 0 0 1 6.5 3h11A1.5 1.5 0 0 1 19 4.5V21','M3 21h18','M9 7h1.5M13.5 7H15M9 10.5h1.5M13.5 10.5H15M9 14h1.5M13.5 14H15'],
        accent:[{d:'M10.5 21v-3.5h3V21z',fill:true}]
    },
    "Monokatoikia":{
        body:['M3 11.5 12 4l9 7.5','M5.5 9.5V20h13V9.5','M16 6.5V3.5h2.5v5','M2.5 20h19'],
        accent:[{d:'M10 20v-5h4v5z',fill:true}]
    },
    "Commercial Space":{
        body:['M4.5 10.5V20h15v-9.5','M4 4h16l1.5 4.5h-19z','M2.5 8.5a2.4 2.4 0 0 0 4.75 0 2.4 2.4 0 0 0 4.75 0 2.4 2.4 0 0 0 4.75 0 2.4 2.4 0 0 0 4.75 0','M2.5 20h19'],
        accent:[{d:'M7.5 13.5h5v3.5h-5z'},{d:'M15 20v-6.5h2.5V20z',fill:true}]
    },
    "Parking":{
        body:['M5.5 3h13A2.5 2.5 0 0 1 21 5.5v13a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18.5v-13A2.5 2.5 0 0 1 5.5 3z'],
        accent:[{d:'M9.5 17V7h3.75a3 3 0 0 1 0 6H9.5'}]
    },
    "Storage Unit":{
        body:['M3 20V8.5L12 4l9 4.5V20','M2 20h20','M7 20v-8h10v8'],
        accent:[{d:'M7 14.5h10M7 17h10'}]
    },
    "Plot":{
        body:LAND_EDGES, dashed:true,
        accent:[{d:'M8.5 15.5l7-7'},{d:'M12 8.5h3.5V12'},{d:'M8.5 12v3.5H12'}]
    },
    "Agricultural Land":{
        body:LAND_EDGES, dashed:true,
        accent:[{d:'M12 16.5v-5'},{d:'M12 13.5c0-1.9-1.3-3-3.2-3 0 1.9 1.3 3 3.2 3z'},{d:'M12 12.5c0-1.9 1.3-3 3.2-3 0 1.9-1.3 3-3.2 3z'}]
    }
};

//decorative: the type's name is always written next to it. plain draws the detail in the line colour too, for
//small sizes and places where orange would compete (cards, chips); a parent can also recolour the detail through
//--property-type-icon-accent (the form's selected row turns it white on orange)
function PropertyTypeIcon({type,size=24,plain=false,className=''}) {
    const icon=ICONS[type];
    if(!icon) return null;
    return (
        <svg className={`property-type-icon${plain ? ' property-type-icon--plain' : ''} ${className}`.trim()}
            width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
            <g className="property-type-icon-accent">
                {icon.accent.map(({d,fill})=><path key={d} d={d} fill={fill ? 'currentColor' : undefined}/>)}
            </g>
            {icon.body.map(d=>
                <path key={d} d={d} {...(icon.dashed && {pathLength:16,strokeDasharray:'2 2.667'})}/>
            )}
        </svg>
    )
}

//a react-select option with its icon: orange detail in the open menu, plain in the picked chips
function PropertyTypeOptionLabel({option,context}) {
    return (
        <span className="property-type-option">
            <PropertyTypeIcon type={option.value} size={context==='menu' ? 20 : 16} plain={context!=='menu'}/>
            <span>{option.label}</span>
        </span>
    )
}

export default PropertyTypeIcon
export {PropertyTypeOptionLabel}
