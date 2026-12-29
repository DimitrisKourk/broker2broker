import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import PropertyCard from "../../components/PropertyCard/PropertyCard";
import OsmCredit from "../../components/OsmCredit/OsmCredit";
import { valueLabel } from "../../utils/valueLabels";
import "./MapListings.css";

//how far below the visible cards the next page starts loading
const LOAD_AHEAD_PX=400;

//the cards beside the search map (see useMapListings, whose result is listings). headingRef: takes focus when a circle
//fills the column; showing: the column is open; onShow(property): a card clicked
function MapListings({listings,sorts,sort,onSortChange,headingRef,showing,onShow}) {
    const { t } = useTranslation();
    const {properties,total,status,refreshing,listId,scope,wholeView,setWholeView,focused,setLit,loadMore,loadingMore,loadMoreFailed}=listings;
    //each card asks for its photo, favourite and broker: a list that came while the column is closed waits for it to open
    const [seenList,setSeenList]=useState(listId);
    if(showing && seenList!==listId) setSeenList(listId);
    const cards=status==="ready" && properties.length>0 && (showing || seenList===listId);
    const rootRef=useRef(null);
    const endRef=useRef(null);
    //the column's own scroll box, or the full-screen panel's
    const scroller=()=>rootRef.current?.closest(".folding-column-panel");

    useEffect(()=>{
        scroller()?.scrollTo({top:0});
    },[listId]);

    const loadMoreRef=useRef(loadMore);
    useEffect(()=>{ loadMoreRef.current=loadMore; });
    const more=cards && properties.length<total;
    useEffect(()=>{
        //after a failure only the button asks again
        if(!more || loadMoreFailed || !endRef.current) return;
        const observer=new IntersectionObserver(([entry])=>{ if(entry.isIntersecting) loadMoreRef.current(); },
            {root:scroller(),rootMargin:`0px 0px ${LOAD_AHEAD_PX}px 0px`});
        observer.observe(endRef.current);
        return ()=>observer.disconnect();
    },[more,loadMoreFailed,properties.length,listId]);

    const nameOf=(property)=>[
        property.property_type && valueLabel('propertyType',property.property_type),
        property.price && `${property.price.toLocaleString('el-GR')} €`,
        property.neighborhood || property.city
    ].filter(Boolean).join(", ");
    const unlight=(property)=>setLit(current=>current?.property_id===property.property_id ? null : current);
    //the details window opens from inside the card, so its events come through here too: over it, the card isn't pointed at
    const light=(event,property)=>event.currentTarget.contains(event.target) ? setLit(property) : unlight(property);

    return (
        <div ref={rootRef} className="map-listings" aria-busy={status==="loading" || refreshing}>
            <div className="map-listings-header">
                <h2 ref={headingRef} tabIndex={-1} aria-live="polite">
                    {status==="ready" ? t('map.search.listings.count',{count:total}) : t('map.search.listings.title')}
                </h2>
                {scope && <>
                    {!wholeView && <p className="map-listings-scope">{scope.title ?? scope.name}</p>}
                    <label className="search-admin-toggle">
                        <input type="checkbox" role="switch" checked={wholeView} onChange={(event)=>setWholeView(event.target.checked)}/>
                        {t('map.search.listings.showAll')}
                    </label>
                </>}
                <label className="search-sort">
                    {t('search.sort.label')}
                    <select value={sort} onChange={(event)=>onSortChange(event.target.value)}>
                        {sorts.map(value=><option key={value} value={value}>{t(`search.sort.${value}`)}</option>)}
                    </select>
                </label>
            </div>

            {status==="loading" && <p className="property-grid-status" role="status">{t('common.loading')}</p>}

            {status==="error" &&
                <div className="search-error" role="alert">
                    <p>{t('search.error')}</p>
                    <button type="button" className="search-button-secondary" onClick={listings.retry}>{t('search.retry')}</button>
                </div>}

            {(status==="tooFar" || (status==="ready" && total===0)) &&
                <div className="property-grid-empty">
                    <span className="property-grid-empty-art" aria-hidden="true"/>
                    <p>{t(status==="tooFar" ? 'map.search.listings.tooFar' : 'map.search.listings.empty')}</p>
                </div>}

            {cards && <>
                <ul className={refreshing ? "property-card-grid property-card-grid--grid map-listings-cards is-refreshing" : "property-card-grid property-card-grid--grid map-listings-cards"}>
                    {properties.map(property=>
                        <li key={property.property_id}
                            className={focused?.property.property_id===property.property_id ? "map-listing is-focused" : "map-listing"}
                            onMouseOver={(event)=>light(event,property)} onMouseLeave={()=>unlight(property)}
                            onFocus={(event)=>light(event,property)} onBlur={()=>unlight(property)}>
                            {/* covers the card, under its own buttons */}
                            <button type="button" className="map-listing-show" onClick={()=>onShow(property)}
                                aria-label={t('map.search.listings.showOnMap',{listing:nameOf(property)})}/>
                            <PropertyCard property={property} layout="grid"/>
                        </li>)}
                </ul>
                {more &&
                    <div ref={endRef} className="search-load-more">
                        {loadMoreFailed ? <>
                            <p role="alert">{t('search.loadMoreFailed')}</p>
                            <button type="button" className="search-button-secondary" onClick={loadMore}>{t('search.loadMore')}</button>
                        </> : loadingMore && <p role="status">{t('common.loading')}</p>}
                    </div>}
                {/* the cards show OpenStreetMap neighbourhood names */}
                <OsmCredit className="search-osm-credit"/>
            </>}
        </div>
    )
}

export default MapListings
