import PropertyCard from "../PropertyCard/PropertyCard";
import { useTranslation } from "react-i18next"
import "./PropertyCardGrid.css"

function PropertyCardGrid({properties}) {
  const { t } = useTranslation();
  return (
    <div className="properties-grid-wrapper">
      <h3>{t('property.found', {count: properties.length})}</h3>
      
      <div className="property-card-grid">
        {properties.length>0 ? properties.map((propertyData)=>(<PropertyCard key={propertyData.property_id} property={propertyData}/>)):<div>{t('property.noneFound')}</div>}
      </div>
    </div>
  )
}

export default PropertyCardGrid