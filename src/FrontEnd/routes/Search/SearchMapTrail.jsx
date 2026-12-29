import { useState } from "react";
import { useTranslation } from "react-i18next";
import LockIcon from "./LockIcon";

//the search map's breadcrumbs. trail: the areas from the region down (see useMapTrail); onOpen(area) shows one of them
//whole, onOpen(null) the country. The last name is where the map is: it stays a button that does nothing, so a clicked
//name keeps the keyboard focus when it becomes the last. On phones only the last two show until "…" is pressed
function SearchMapTrail({trail,onOpen}) {
    const { t } = useTranslation();
    const [open,setOpen]=useState(false);
    const crumbs=[null,...trail];
    const early=crumbs.length-2;

    return (
        <nav className={`search-map-trail${open ? " is-open" : ""}`} aria-label={t('map.search.trailLabel')}>
            <ol>
                {early>0 && <li className="search-map-trail-more">
                    <button type="button" aria-label={t('map.search.trailMore')} aria-expanded={open}
                        onClick={()=>setOpen(!open)}>…</button>
                </li>}
                {crumbs.map((area,index)=>{
                    const current=index===crumbs.length-1;
                    const name=area ? area.name : t('map.search.country');
                    return (
                        <li key={area?.id ?? "country"} className={index<early ? "search-map-trail-early" : undefined}>
                            <button type="button" aria-current={current ? "location" : undefined} aria-disabled={current || undefined}
                                aria-label={area?.locked ? t('map.search.lockedLabel',{name}) : undefined}
                                onClick={()=>{ if(!current) onOpen(area); }}>
                                {area?.locked && <LockIcon/>}
                                {name}
                            </button>
                        </li>
                    )
                })}
            </ol>
        </nav>
    )
}

export default SearchMapTrail
