//mirrored by PRICE_TEXT and PRICE_MAX in property.service.js: whole euros, typed as plain digits or as
//groups of three split by "." "," or a space (150.000 is how 150,000 is written in Greece)
const PRICE_TEXT=/^(\d+|\d{1,3}([., ]\d{3})+)$/;
const PRICE_MAX=1000000000;

//the price as a whole number, or null when it's empty or not one the server would take
const parsePrice=(value)=>{
    if(typeof value==="number") return Number.isInteger(value) && value>=1 && value<=PRICE_MAX ? value : null;
    if(typeof value!=="string" || !PRICE_TEXT.test(value.trim())) return null;
    const price=Number(value.trim().replace(/[., ]/g,""));
    return price>=1 && price<=PRICE_MAX ? price : null;
}

export {parsePrice,PRICE_MAX};
