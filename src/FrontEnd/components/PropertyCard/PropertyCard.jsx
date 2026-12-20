import PropertyDetailsButtonModal from '../PropertyDetailsButtonModal/PropertyDetailsButtonModal';
import { useTranslation } from 'react-i18next';
import { valueLabel } from '../../utils/valueLabels';
import PropertyButtonModal from '../PropertyButtonModal/PropertyButtonModal';
import PropertyDetailsProvider from '../PropertyDetailsContext/PropertyDetailsContext';
import PropertyStepFormProvider from '../PropertyStepFormContext/PropertyStepFormContext';
import './PropertyCard.css';
import { useAuth } from '../AuthContext/AuthContext';
import UploaderProfileLink from '../UploaderProfileLink/UploaderProfileLink';
import FavouritePropertyButton from '../FavouritePropertyButton/FavouritePropertyButton';
import PropertyCardPhotos from '../PropertyCardPhotos/PropertyCardPhotos';
import { floorLabel } from '../../utils/floors';
import PropertyTypeIcon from '../PropertyTypeIcon/PropertyTypeIcon';
import PropertyNoPhoto from '../PropertyNoPhoto/PropertyNoPhoto';
import { hasPhotos } from '../../utils/propertyImages';
import { hasBedrooms, hasBathrooms, hasElevator, isLand } from '../../utils/propertyTypes';
import { formatDate } from '../../utils/formatDate';
import { formatArea, formatAreaValue, areaUnitKey, pricePerArea } from '../../utils/area';

//layout: the grid's tile layout; "wide" cards have room for the extra details the others leave out
function PropertyCard({property, layout='grid'}) {
    const auth=useAuth();
    const { t } = useTranslation();
    
    let heroImageRef= import.meta.env.VITE_IMAGE_API_URL+property.hero_image;
    //municipality only fills in when there's no neighbourhood to narrow it down
    const location=(property.neighborhood
        ? [property.neighborhood,property.city]
        : [property.city,property.municipality]).filter(Boolean).join(', ');
    const wide=layout==='wide';
    //land's area and price go by the stremma, everything else's by the m² (utils/area.js)
    const pricePerSqm=pricePerArea(property.price,property.square_meters,property.property_type);
    const areaUnit=t(areaUnitKey(property.property_type));
    //only the features the listing actually has, and only those its type has (utils/propertyTypes.js)
    const features=wide ? [
        property.construction_date && t('property.card.built', {year: property.construction_date}),
        valueLabel('propertyState',property.property_state),
        property.elevator && hasElevator(property.property_type) && t('property.fields.elevator'),
        property.parking_space>0 && t('property.card.parking', {count: property.parking_space}),
        property.balcony && (property.balcony_square_meters>0
            ? t('property.card.balcony', {sqm: property.balcony_square_meters})
            : t('property.fields.balcony')),
        property.energy_class && t('property.card.energyClass', {value: property.energy_class}),
    ].filter(Boolean) : [];
    const typeLabel=property.property_type ? valueLabel('propertyType',property.property_type) : null;
    const listingLabel=t(property.rental===1 ? 'values.listingType.rent' : 'values.listingType.sale');
    //wide cards label each stat under its value; the smaller tiles rely on the icon and the hover title
    const statLabel=(text)=>wide && <span className='property-card-stat-label'>{text}</span>;

    //only admin-mode search results carry visibility
    const visibilityBadge=property.visibility &&
        <span className={property.visibility==='Private' ? 'property-card-visibility private' : 'property-card-visibility'}>
            {t('search.admin.visibility',{value:valueLabel('visibility',property.visibility)})}
        </span>;
    //wide cards step through the property's photos; the smaller tiles keep the cover only
    const media=wide
        ? <PropertyCardPhotos property={property}>{visibilityBadge}</PropertyCardPhotos>
        : (
        <div className='property-card-media'>
            {hasPhotos(property)
                ? <img className='property-card-img' src={heroImageRef} alt={t('property.imageAlt')} />
                : <PropertyNoPhoto type={property.property_type} className='property-card-img'/>}
            {visibilityBadge}
        </div>
    );
    const details=(
        <div className="property-details">
            {/* only the rooms the type has (utils/propertyTypes.js) */}
            {hasBedrooms(property.property_type) &&
            <div className='property-card-beds' title={t('property.bedrooms', {count: property.beds})}>
                <svg role="img" aria-label={t('property.fields.beds')} xmlns="http://www.w3.org/2000/svg" width="23" height="23" fill="white" viewBox='0 10 50 40'> <path xmlns="http://www.w3.org/2000/svg" d="M5 10C3.355469 10 2 11.355469 2 13L2 28.1875C2.003906 28.25 2.015625 28.3125 2.03125 28.375C2.03125 28.386719 2.03125 28.394531 2.03125 28.40625C1.582031 29.113281 1.214844 29.867188 0.9375 30.6875C0.316406 32.519531 0.0507813 34.621094 0 37L0 38C0 38.03125 0 38.0625 0 38.09375L0 50L7 50L7 46C7 45.167969 7.203125 44.734375 7.46875 44.46875C7.734375 44.203125 8.167969 44 9 44L41 44C41.832031 44 42.265625 44.203125 42.53125 44.46875C42.796875 44.734375 43 45.167969 43 46L43 50L50 50L50 38.15625C50.003906 38.105469 50.003906 38.050781 50 38C50 37.65625 50.007813 37.332031 50 37C49.949219 34.621094 49.683594 32.519531 49.0625 30.6875C48.785156 29.875 48.414063 29.136719 47.96875 28.4375C47.988281 28.355469 48 28.273438 48 28.1875L48 13C48 11.355469 46.644531 10 45 10 Z M 5 12L45 12C45.5625 12 46 12.4375 46 13L46 26.15625C45.753906 25.949219 45.492188 25.75 45.21875 25.5625C44.550781 25.101563 43.824219 24.671875 43 24.3125L43 20C43 19.296875 42.539063 18.75 42.03125 18.40625C41.523438 18.0625 40.902344 17.824219 40.125 17.625C38.570313 17.226563 36.386719 17 33.5 17C30.613281 17 28.429688 17.226563 26.875 17.625C26.117188 17.820313 25.5 18.042969 25 18.375C24.5 18.042969 23.882813 17.820313 23.125 17.625C21.570313 17.226563 19.386719 17 16.5 17C13.613281 17 11.429688 17.226563 9.875 17.625C9.097656 17.824219 8.476563 18.0625 7.96875 18.40625C7.460938 18.75 7 19.296875 7 20L7 24.3125C6.175781 24.671875 5.449219 25.101563 4.78125 25.5625C4.507813 25.75 4.246094 25.949219 4 26.15625L4 13C4 12.4375 4.4375 12 5 12 Z M 16.5 19C19.28125 19 21.34375 19.234375 22.625 19.5625C23.265625 19.726563 23.707031 19.925781 23.90625 20.0625C23.988281 20.117188 23.992188 20.125 24 20.125L24 22C17.425781 22.042969 12.558594 22.535156 9 23.625L9 20.125C9.007813 20.125 9.011719 20.117188 9.09375 20.0625C9.292969 19.925781 9.734375 19.726563 10.375 19.5625C11.65625 19.234375 13.71875 19 16.5 19 Z M 33.5 19C36.28125 19 38.34375 19.234375 39.625 19.5625C40.265625 19.726563 40.707031 19.925781 40.90625 20.0625C40.988281 20.117188 40.992188 20.125 41 20.125L41 23.625C37.441406 22.535156 32.574219 22.042969 26 22L26 20.125C26.007813 20.125 26.011719 20.117188 26.09375 20.0625C26.292969 19.925781 26.734375 19.726563 27.375 19.5625C28.65625 19.234375 30.71875 19 33.5 19 Z M 24.8125 24C24.917969 24.015625 25.019531 24.015625 25.125 24C25.15625 24 25.1875 24 25.21875 24C35.226563 24.015625 41.007813 25.0625 44.09375 27.1875C45.648438 28.257813 46.589844 29.585938 47.1875 31.34375C47.707031 32.875 47.917969 34.761719 47.96875 37L2.03125 37C2.082031 34.761719 2.292969 32.875 2.8125 31.34375C3.410156 29.585938 4.351563 28.257813 5.90625 27.1875C8.992188 25.058594 14.785156 24.011719 24.8125 24 Z M 2 39L48 39L48 48L45 48L45 46C45 44.832031 44.703125 43.765625 43.96875 43.03125C43.234375 42.296875 42.167969 42 41 42L9 42C7.832031 42 6.765625 42.296875 6.03125 43.03125C5.296875 43.765625 5 44.832031 5 46L5 48L2 48Z"/></svg>
                <div>{property.beds}</div>
                {statLabel(t('property.fields.beds'))}
            </div>}
            {hasBathrooms(property.property_type) &&
            <div className='property-card-baths' title={t('property.bathrooms', {count: property.baths})}>
                <svg role="img" aria-label={t('property.fields.baths')} xmlns="http://www.w3.org/2000/svg" width="23" height="23" fill="white" viewBox='1 0.97 23 23.03'><path d="M23.5 13H23V4.92c.16-2.33-1-3.86-2.2-3.95a2.08 2.08 0 0 0-1.56.67 2.53 2.53 0 0 0-1-.14 4.4 4.4 0 0 0-3.11 1.6.5.5 0 0 0 0 .68l3.06 3.07a.5.5 0 0 0 .36.14.49.49 0 0 0 .32-.12 4.42 4.42 0 0 0 1.63-3.11 2.38 2.38 0 0 0-.42-1.52 1.08 1.08 0 0 1 .64-.24c.62 0 1.4 1.16 1.28 2.91V13H1.5a.5.5 0 0 0 0 1H2v2a6 6 0 0 0 5 5.93.29.29 0 0 0 0 .07v1.5a.5.5 0 0 0 1 0V22h9v1.5a.5.5 0 0 0 1 0V22a.29.29 0 0 0 0-.09A6 6 0 0 0 23 16v-2h.5a.5.5 0 0 0 0-1zm-4.93-7.21L16.2 3.42a3.27 3.27 0 0 1 2.07-.92 1.51 1.51 0 0 1 .88.2l.08.06a1.39 1.39 0 0 1 .27 1 3.32 3.32 0 0 1-.93 2.03zM22 15H7.5a.5.5 0 0 0-.5.5.5.5 0 0 0 .5.5H22a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5v-2h19z"/></svg>
                <div>{property.baths}</div>
                {statLabel(t('property.fields.baths'))}
            </div>}
            <div className='property-card-sqm' title={formatArea(property.square_meters,property.property_type,t)}>
                <svg role="img" aria-label={t('property.fields.square_meters')} xmlns="http://www.w3.org/2000/svg" width="23" height="23" fill="white" viewBox='0 0 16 16'><path d="M7.5 1.906v.938h1v-.938zm0 1.875v.938h1V3.78h-1zm0 1.875v.938h1v-.938zM1.906 8.5h.938v-1h-.938zm1.875 0h.938v-1H3.78v1zm1.875 0h.938v-1h-.938zm2.813 0v-.031H8.5V7.53h-.031V7.5H7.53v.031H7.5v.938h.031V8.5zm.937 0h.938v-1h-.938zm1.875 0h.938v-1h-.938zm1.875 0h.938v-1h-.938zM7.5 9.406v.938h1v-.938zm0 1.875v.938h1v-.938zm0 1.875v.938h1v-.938z"/><path d="M0 0v16h16V0zm1 1h14v14H1z"/></svg>
                <div>{formatAreaValue(property.square_meters,property.property_type)}{wide && <span className='property-card-stat-unit'> {areaUnit}</span>}</div>
                {statLabel(t('property.card.area'))}
            </div>
            {/* land has no floor */}
            {!isLand(property.property_type) &&
            <div className='property-card-floor' title={t('property.floorTitle', {floor: floorLabel(property.floor)})}>
                <svg role="img" aria-label={t('property.fields.floor')} xmlns="http://www.w3.org/2000/svg" width="23" height="23" fill="white" viewBox='0 53.422 512 405.156'><polygon points="354.38,53.422 354.38,168.726 226.378,168.726 226.378,284.03 98.38,284.03 98.38,399.334 0,399.334 0,458.578 157.62,458.578 157.62,343.274 285.622,343.274 285.622,227.97 413.625,227.97 413.625,112.666 512,112.666 512,53.422"/></svg>
                {/* wide cards have room for the whole word (Ισόγειο, not ΙΣ) */}
                <div>{floorLabel(property.floor,{short:!wide})}</div>
                {statLabel(t('property.fields.floor'))}
            </div>}
        </div>
    );
    const locationLine=(
        <div className='property-card-location' title={location}>
            {!wide && typeLabel && <span className='property-card-type'><PropertyTypeIcon type={property.property_type} size={16} plain/>{typeLabel}</span>}
            <svg xmlns="http://www.w3.org/2000/svg" width="12.375" height="18" fill="white" viewBox='2.5 0 11 16'><path d="M8 0a5.5 5.5 0 0 0-5.5 5.5C2.5 9.6 8 16 8 16s5.5-6.4 5.5-10.5A5.5 5.5 0 0 0 8 0zm0 8a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z"/></svg>
            <span>{location || '—'}</span>
        </div>
    );
    const price=(
        <div className='property-card-price'>
            {!wide && <span className='property-card-listing-type'>{listingLabel}</span>}
            <span>{property.price ? property.price.toLocaleString('el-GR') : '—'}</span>
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><path d="M4 9.42h1.063C5.4 12.323 7.317 14 10.34 14c.622 0 1.167-.068 1.659-.185v-1.3c-.484.119-1.045.17-1.659.17-2.1 0-3.455-1.198-3.775-3.264h4.017v-.928H6.497v-.936q-.002-.165.008-.329h4.078v-.927H6.618c.388-1.898 1.719-2.985 3.723-2.985.614 0 1.175.05 1.659.177V2.194A6.6 6.6 0 0 0 10.341 2c-2.928 0-4.82 1.569-5.244 4.3H4v.928h1.01v1.265H4v.928z"/></svg>
            {property.rental===1 && <span className='property-card-price-period'>{t('property.perMonth')}</span>}
            {wide && pricePerSqm!==null && <span className='property-card-price-sqm'>{pricePerSqm.toLocaleString('el-GR')} €/{areaUnit}</span>}
        </div>
    );
    const actions=(
        <div className='property-actions'>
            <PropertyDetailsProvider>
                <PropertyDetailsButtonModal propertyId={property.property_id}/>
                {auth.user.user_id===property.user_id ?
                        <PropertyStepFormProvider mode="update">
                    <PropertyButtonModal mode='update' propertyId={property.property_id}/>
                    </PropertyStepFormProvider>
                :<UploaderProfileLink userId={property.user_id} username={property.uploader_username} name={property.uploader_business_name} showName={false}/>}
            </PropertyDetailsProvider>
            {auth.user.user_id===property.user_id ? null:<FavouritePropertyButton propertyId={property.property_id}/>}
        </div>
    );

    //wide: the photo on the left and a body column laid out for reading, with the description and features the smaller tiles leave out
    if(wide){
        return (
            <article className="property-card property-card--wide">
                {media}
                <div className='property-card-body'>
                    <header className='property-card-header'>
                        <div className='property-card-headline'>
                            <p className='property-card-eyebrow'>
                                {typeLabel && <span className='property-card-type'><PropertyTypeIcon type={property.property_type} size={18} plain/>{typeLabel}</span>}
                                <span className='property-card-listing-type'>{listingLabel}</span>
                            </p>
                            {price}
                        </div>
                        {locationLine}
                    </header>
                    {details}
                    {property.description && <p className='property-card-description'>{property.description}</p>}
                    {features.length>0 &&
                        <ul className='property-card-features' aria-label={t('property.card.features')}>
                            {features.map(feature=><li key={feature}>{feature}</li>)}
                        </ul>}
                    <footer className='property-card-footer'>
                        {property.last_update && <p className='property-card-updated'>{t('property.card.updated', {date: formatDate(property.last_update)})}</p>}
                        {actions}
                    </footer>
                </div>
            </article>
        )
    }
  return (
    <div className="property-card">
        {media}
        {details}
        {locationLine}
        {price}
        {actions}
    </div>
  )
}

export default PropertyCard
