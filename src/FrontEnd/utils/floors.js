//floor is a smallint: the half-levels below ground get whole numbers, kept in order (basement below semi-basement).
//The range is mirrored by FLOOR_MIN/FLOOR_MAX in property.service.js; 10 stands for "10 and up"
const FLOOR_NAMES={"-2":"Basement","-1":"Semi-basement","0":"Ground floor","10":"10+"};
const FLOOR_SHORT_NAMES={"-2":"B","-1":"SB","0":"G","10":"10+"};

const floorLabel=(floor,{short=false}={})=>{
    const value=Number(floor) || 0;
    return (short ? FLOOR_SHORT_NAMES : FLOOR_NAMES)[value] ?? String(value);
}

const FLOOR_OPTIONS=[-2,-1,0,1,2,3,4,5,6,7,8,9,10].map(value=>({value,label:floorLabel(value)}));

export {floorLabel,FLOOR_OPTIONS};
