import { useTranslation } from "react-i18next"
import { UsePropertyDetails } from "../PropertyDetailsContext/PropertyDetailsContext"
import { useAuth } from "../AuthContext/AuthContext"
import UploaderProfileLink from "../UploaderProfileLink/UploaderProfileLink"
import './PropertyDetailsUploader.css'

//the broker who listed the property: their profile link (picture + business name) and a contact button
function PropertyDetailsUploader() {
    const context=UsePropertyDetails();
    const auth=useAuth();
    const { t } = useTranslation();
    const property=context.property;
    //nothing to show until the details have loaded
    if(!property.user_id) return null;

    const own=auth.user?.user_id===property.user_id;
  return (
    <div className="property-details-uploader">
        <UploaderProfileLink userId={property.user_id} username={property.uploader_username} name={property.uploader_business_name}/>
        {/* PARKED: the contact system isn't built yet - the button is a disabled placeholder */}
        {!own && (
            <button type="button" className="property-details-contact" disabled title={t('property.uploader.contactSoon')}>
                {t('property.uploader.contact')}
            </button>
        )}
    </div>
  )
}

export default PropertyDetailsUploader
