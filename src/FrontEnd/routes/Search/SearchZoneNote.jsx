import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../components/AuthContext/AuthContext";
import { CONTACT_EMAIL } from "../../utils/contact";

//the area the viewer's plan lets the search cover, so few or no results read as "outside your area" and not
//"nothing exists". zone is /api/user/my-access-zone's answer, or null while loading or after a failure (then
//nothing is shown). The whole country (Unlimited, admins) needs no explaining. With no zone the visibility rules
//only let a broker's own listings through, which search leaves out, so they're sent to us instead
function SearchZoneNote({zone}) {
    const { t } = useTranslation();
    const auth=useAuth();
    if(!zone || zone.scope==="country") return null;

    if(zone.scope==="none"){
        return (
            <p className="search-zone-note">
                {t('search.zone.none')} <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
            </p>
        )
    }

    const text=zone.scope==="region"
        ? t(zone.addOnRegions.length ? 'search.zone.regionPlus' : 'search.zone.region',
            {region:zone.primaryRegion?.name,count:zone.addOnRegions.length})
        : t('search.zone.unit',{unit:zone.primaryUnit?.name});
    const username=auth.user?.username;

    return (
        <p className="search-zone-note">
            {text}
            {username && <>{" · "}<Link to={`/my-profile/${username}/subscription`}>{t('search.zone.yourPlan')}</Link></>}
            {" · "}<Link to="/pricing">{t('search.zone.seePlans')}</Link>
        </p>
    )
}

export default SearchZoneNote
