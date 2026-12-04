import PropertyCard from "../PropertyCard/PropertyCard";
import { useTranslation } from "react-i18next"
import "./PropertyCardGrid.css"

//loading: true until the page's fetch has settled, so the empty state never flashes before the data arrives
function PropertyCardGrid({properties, loading=false}) {
  const { t } = useTranslation();

  if(loading){
    return (
      <div className="properties-grid-wrapper">
        <p className="property-grid-status" role="status">{t('common.loading')}</p>
      </div>
    )
  }

  return (
    <div className="properties-grid-wrapper">
      <h3>{t('property.found', {count: properties.length})}</h3>

      {properties.length>0 ?
        <div className="property-card-grid">
          {properties.map((propertyData)=>(<PropertyCard key={propertyData.property_id} property={propertyData}/>))}
        </div>
      :
        <div className="property-grid-empty">
          {/* decorative dithered house; the message below is the real content */}
          <span className="property-grid-empty-art" aria-hidden="true"/>
          <p>{t('property.noneFound')}</p>
        </div>
      }
    </div>
  )
}

export default PropertyCardGrid
