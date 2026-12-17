import { useTranslation } from "react-i18next";
import LocationPicker from "../LocationPicker/LocationPicker";
import "./PropertySearchBar.css";

const MAX_PLACES=10;

//the sale/rent toggle and the multi-place location picker, shared by /search and /home. It only shows the search:
//the parent holds listing ("sale" | "rent"), places ([{id,label,level}]) and text, and gets every change back.
///search applies each change at once; /home passes submitLabel for a Search button (type="submit", so the parent
//wraps the bar in a <form>) and onTextChange to read text typed but not yet submitted. Enter in the picker with
//no suggestion highlighted calls onTextSubmit with the typed text. describedBy points the location input at a
//message the parent shows outside the bar (the /home "pick a place" error)
function PropertySearchBar({inputId="search-location",listing,onListingChange,places,onPlacesChange,
                            text,onTextChange,onTextSubmit,submitLabel,describedBy}) {
    const { t } = useTranslation();

    return (
        <div className="property-search-bar">
            <div className="search-listing-toggle" role="group" aria-label={t('search.listingType')}>
                {["sale","rent"].map(value=>
                    <button key={value} type="button" aria-pressed={listing===value}
                        className={listing===value ? "active" : ""}
                        onClick={()=>onListingChange(value)}>
                        {t(value==="sale" ? 'search.forSale' : 'search.forRent')}
                    </button>
                )}
            </div>
            <div className="search-location">
                <label htmlFor={inputId} className="visually-hidden">{t('search.locationLabel')}</label>
                <LocationPicker multiple inputId={inputId} scope="search"
                    placeholder={t('search.locationPlaceholder')}
                    selected={places} onChange={onPlacesChange}
                    value={text} onTextChange={onTextChange} onSubmitText={onTextSubmit}
                    maxSelected={MAX_PLACES} describedBy={describedBy}/>
            </div>
            {submitLabel && <button type="submit" className="property-search-bar-submit">{submitLabel}</button>}
        </div>
    )
}

export default PropertySearchBar
