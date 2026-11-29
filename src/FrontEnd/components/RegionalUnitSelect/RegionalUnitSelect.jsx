import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next"
import { apiFetch } from "../../utils/apiClient";
import './RegionalUnitSelect.css'

//admin dropdown of every regional unit, grouped by region, for setting a broker's verified primary location.
//proposedUnitId is the unit of the broker's proposed office: picking another one makes the server replace the
//settlement label in area_of_operation with the unit's name, so that's hinted here
function RegionalUnitSelect({id,label,value,onChange,disabled,proposedUnitId}) {
    const [regionalUnits,setRegionalUnits]=useState([]);
    const [loadError,setLoadError]=useState(false);
    const { t } = useTranslation();

    useEffect(()=>{
        apiFetch('/api/location/regional-units')
        .then(res=>{
            if(res.success) setRegionalUnits(res.regionalUnits);
            else setLoadError(true);
        })
        .catch(e=>{
            setLoadError(true);
            console.log(e);
        })
    },[]);

    //the dropdown's groups, in the server's region order
    const unitsByRegion=regionalUnits.reduce((groups,unit)=>{
        const last=groups[groups.length-1];
        if(last && last.regionId===unit.region_id) last.units.push(unit);
        else groups.push({regionId:unit.region_id, regionName:unit.region_name, units:[unit]});
        return groups;
    },[]);
    const unitName=regionalUnits.find(unit=>unit.location_id===value)?.short_name;
    const labelWillChange= value!=="" && value!==proposedUnitId;

    return (
        <div className="regional-unit-select">
            <label htmlFor={id}>{label}</label>
            <select id={id} value={value} disabled={disabled || !regionalUnits.length}
                    onChange={e=>onChange(e.target.value)}>
                <option value="" disabled>{loadError ? t('admin.unitsError') : t('admin.selectHomeUnit')}</option>
                {unitsByRegion.map(region=>(
                    <optgroup key={region.regionId} label={`Περιφέρεια ${region.regionName}`}>
                        {region.units.map(unit=>
                            <option key={unit.location_id} value={unit.location_id}>Π.Ε. {unit.short_name}</option>)}
                    </optgroup>
                ))}
            </select>
            <span className="regional-unit-select-hint">{t('admin.homeUnitHint')}</span>
            {labelWillChange && unitName &&
                <span className="regional-unit-select-hint">{t('admin.labelWillChange', {unit: unitName})}</span>}
        </div>
    )
}

export default RegionalUnitSelect
