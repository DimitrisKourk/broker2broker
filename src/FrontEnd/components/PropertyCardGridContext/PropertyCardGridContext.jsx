import { useState,useContext, createContext } from "react";
const PropertyCardGridContext = createContext(null);

//tells every property list that properties were added or changed. Each list still fetches its own data;
//it re-fetches whenever `version` moves (put `version` in its effect's deps)
const PropertyCardGridProvider = ({ children }) => {
    const [version, setVersion]=useState(0);
    const propertiesChanged=()=>setVersion(current=>current+1);

    return (
        <PropertyCardGridContext.Provider value={{version,propertiesChanged}}>
            {children}
        </PropertyCardGridContext.Provider>
    );
}

export default PropertyCardGridProvider;

export const UsePropertyCardGrid=()=> {
    return useContext(PropertyCardGridContext);
}
