//the same box as properties_pin_check (db/schema.sql): a pin outside it couldn't be saved anyway
const LAT_RANGE=[34,42];
const LON_RANGE=[19,30];

const toCoordinate=(value,[min,max])=>{
    const number= typeof value === "string" && value.trim() !== "" ? Number(value) : NaN;
    return Number.isFinite(number) && number>=min && number<=max ? number : null;
}

//a request's lat/lon strings as {lat,lon,errors}: errors has a message per bad one (for a ValidationError), or is
//null when both are fine
const parsePoint=(latValue,lonValue)=>{
    const lat=toCoordinate(latValue,LAT_RANGE);
    const lon=toCoordinate(lonValue,LON_RANGE);
    const errors={
        ...(lat===null && {lat:`A latitude between ${LAT_RANGE[0]} and ${LAT_RANGE[1]} is required`}),
        ...(lon===null && {lon:`A longitude between ${LON_RANGE[0]} and ${LON_RANGE[1]} is required`})
    };
    return {lat,lon,errors:Object.keys(errors).length ? errors : null};
}

export {parsePoint}
