import { apiFetch } from '../../utils/apiClient';
import { useTranslation } from 'react-i18next';
import './PropertiesCounter.css'
import {useState,useEffect } from 'react'
import { UsePropertyCardGrid } from '../PropertyCardGridContext/PropertyCardGridContext';


function PropertiesCounter({userId,totalCounter,forSaleCounter,rentalsCounter}) {
    const [totalProperties,setTotalProperties]=useState();
    const [forSale,setForSale]=useState();
    const [rentals,setRentals]=useState();
    const { t } = useTranslation();
    //re-counts after a property is saved
    const {version}=UsePropertyCardGrid();

    useEffect(()=>{
    apiFetch('/api/property/get-properties-count/'+userId)
        .then(res => {
            if(res.success===true){
                setTotalProperties(res.total_properties)
                setForSale(res.sale_properties)
                setRentals(res.rental_properties)
            }
            else console.log("something is wrong")
        })
        .catch(e => {
            console.log(e)
        })
    },[userId,version])
  return (
    <div className="properties-counters">
        {totalCounter && <div>{t('counters.total', {count: totalProperties})}</div>}
        {forSaleCounter && <div>{t('counters.forSale', {count: forSale})}</div>}
        {rentalsCounter && <div>{t('counters.rentals', {count: rentals})}</div>}
    </div>
  )
}

export default PropertiesCounter