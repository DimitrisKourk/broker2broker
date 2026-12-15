import { useTranslation } from 'react-i18next';
import PropertyTypeIcon from '../PropertyTypeIcon/PropertyTypeIcon';
import './PropertyNoPhoto.css';

//stands in for the photo of a property with none: its type's icon centred on a plain panel.
//it takes the size of the box it's in, like the photo it replaces (className carries that photo's sizing)
function PropertyNoPhoto({type,className=''}) {
    const { t } = useTranslation();
    return (
        <div className={`property-no-photo ${className}`.trim()} role='img' aria-label={t('property.noPhotos')}>
            <PropertyTypeIcon type={type} className='property-no-photo-icon'/>
        </div>
    )
}

export default PropertyNoPhoto
