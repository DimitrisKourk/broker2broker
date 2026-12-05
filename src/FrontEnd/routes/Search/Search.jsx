import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import NavBarHome from "../../components/NavBarHome/NavBarHome";
import LocationPicker from "../../components/LocationPicker/LocationPicker";
import PropertyCard from "../../components/PropertyCard/PropertyCard";
import SearchFilters from "./SearchFilters";
import { FILTER_PARAMS, filterChips } from "./filterParams";
import { apiFetch } from "../../utils/apiClient";
import "../../components/PropertyCardGrid/PropertyCardGrid.css";
import "./Search.css";

const SORTS=["newest","price_asc","price_desc","ppm"];
const MAX_PLACES=10;

//the URL is the search: refresh, back/forward and shared links all give the same results. Each picked place is a
//loc=<id>~<label> entry; the server only reads the id, the label brings the chip back after a reload
const parsePlace=(value)=>{
    const [id,...label]=value.split("~");
    return {id,label:label.join("~") || id};
}
const placeParam=(place)=>`${place.id}~${place.label}`;

function Search() {
    const { t } = useTranslation();
    const [params,setParams]=useSearchParams();
    const listing=params.get("listing")==="rent" ? "rent" : "sale";
    const sort=SORTS.includes(params.get("sort")) ? params.get("sort") : "newest";
    const text=params.get("q") ?? "";
    const places=params.getAll("loc").map(parsePlace);

    const [properties,setProperties]=useState([]);
    const [total,setTotal]=useState(0);
    const [status,setStatus]=useState("loading");      //loading | ready | error
    const [loadingMore,setLoadingMore]=useState(false);
    const [loadMoreFailed,setLoadMoreFailed]=useState(false);
    //responses older than the latest search are dropped (apiFetch can't abort)
    const latestRequest=useRef(0);
    //below the narrow breakpoint the sidebar is a panel opened from the "Filters" button
    const [filtersOpen,setFiltersOpen]=useState(false);
    const filtersButton=useRef(null);
    const filtersClose=useRef(null);

    //the API takes the page's own parameters, with the sale/rent default spelled out
    const apiQuery=(offset)=>{
        const query=new URLSearchParams(params);
        query.set("listing",listing);
        if(offset) query.set("offset",offset);
        return "/api/property/search?"+query.toString();
    }
    const queryKey=params.toString();

    const runSearch=()=>{
        const requestId=++latestRequest.current;
        setStatus("loading");
        setLoadMoreFailed(false);
        apiFetch(apiQuery(0))
            .then(res=>{
                if(requestId!==latestRequest.current) return;
                if(res.success!==true) throw new Error(res.message);
                setProperties(res.properties);
                setTotal(res.total);
                setStatus("ready");
            })
            .catch(e=>{
                if(requestId!==latestRequest.current) return;
                console.log(e);
                setStatus("error");
            });
    }

    //runSearch reads params, which queryKey stands for
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(runSearch,[queryKey]);

    const loadMore=()=>{
        const requestId=latestRequest.current;
        setLoadingMore(true);
        setLoadMoreFailed(false);
        apiFetch(apiQuery(properties.length))
            .then(res=>{
                if(requestId!==latestRequest.current) return;
                if(res.success!==true) throw new Error(res.message);
                setProperties(current=>[...current,...res.properties]);
                setTotal(res.total);
            })
            .catch(e=>{
                if(requestId!==latestRequest.current) return;
                console.log(e);
                setLoadMoreFailed(true);
            })
            .finally(()=>{
                if(requestId===latestRequest.current) setLoadingMore(false);
            });
    }

    //every change starts a new search from the first page, so the URL never carries an offset
    const update=(changes)=>{
        const next=new URLSearchParams(params);
        for(const [key,value] of Object.entries(changes)){
            next.delete(key);
            for(const item of [].concat(value ?? [])){
                if(item!=="") next.append(key,item);
            }
        }
        setParams(next);
    }

    //picking a place replaces any typed text, which was only standing in for a place
    const handlePlacesChange=(list)=>update({loc:list.map(placeParam),q:null});
    const handleTextSubmit=(value)=>update({q:value});

    const headingKey=listing==="rent" ? "search.resultsForRent" : "search.resultsForSale";
    const chips=filterChips(params,t);
    const clearFilters=()=>update(Object.fromEntries(FILTER_PARAMS.map(key=>[key,null])));

    //the panel takes focus when it opens and hands it back to the button when it closes
    useEffect(()=>{
        if(filtersOpen) filtersClose.current?.focus();
    },[filtersOpen]);
    const closeFilters=()=>{
        setFiltersOpen(false);
        filtersButton.current?.focus();
    }

    return (
    <>
        <NavBarHome/>
        <main className="main search-page">
            <h1 className="visually-hidden">{t('search.title')}</h1>

            <section className="search-bar" aria-label={t('search.title')}>
                <div className="search-listing-toggle" role="group" aria-label={t('search.listingType')}>
                    {["sale","rent"].map(value=>
                        <button key={value} type="button" aria-pressed={listing===value}
                            className={listing===value ? "active" : ""}
                            onClick={()=>update({listing:value==="sale" ? null : value})}>
                            {t(value==="sale" ? 'search.forSale' : 'search.forRent')}
                        </button>
                    )}
                </div>
                <div className="search-location">
                    <label htmlFor="search-location" className="visually-hidden">{t('search.locationLabel')}</label>
                    <LocationPicker multiple inputId="search-location" scope="search"
                        placeholder={t('search.locationPlaceholder')}
                        selected={places} onChange={handlePlacesChange}
                        value={text} onSubmitText={handleTextSubmit}
                        maxSelected={MAX_PLACES}/>
                </div>
            </section>

            <div className="search-body">
            <aside id="search-filters" aria-label={t('search.filters.title')}
                className={filtersOpen ? "search-filters open" : "search-filters"}
                onKeyDown={(event)=>{ if(event.key==="Escape" && filtersOpen) closeFilters(); }}>
                <button type="button" ref={filtersClose} className="search-filters-close" onClick={closeFilters}>
                    {t('search.filters.done')}
                </button>
                <SearchFilters params={params} update={update} onClear={clearFilters} hasFilters={chips.length>0}/>
            </aside>

            <section className="search-results" aria-label={t('search.results')}>
                <button type="button" ref={filtersButton} className="search-filters-toggle search-button-secondary"
                    aria-controls="search-filters" aria-expanded={filtersOpen} onClick={()=>setFiltersOpen(true)}>
                    {chips.length ? t('search.filters.showCount',{count:chips.length}) : t('search.filters.title')}
                </button>

                {chips.length>0 &&
                    <ul className="search-chips" aria-label={t('search.chips.label')}>
                        {chips.map(chip=>
                            <li key={chip.id} className="location-picker-chip">
                                <span className="location-picker-chip-label">{chip.label}</span>
                                <button type="button" aria-label={t('search.chips.remove',{filter:chip.label})}
                                    onClick={()=>update(chip.remove)}>
                                    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.6"/></svg>
                                </button>
                            </li>
                        )}
                    </ul>}

                <div className="search-results-header">
                    <h2 aria-live="polite">
                        {status==="ready" ? t(headingKey,{count:total}) : ""}
                    </h2>
                    <label className="search-sort">
                        {t('search.sort.label')}
                        <select value={sort} onChange={(event)=>update({sort:event.target.value==="newest" ? null : event.target.value})}>
                            {SORTS.map(value=><option key={value} value={value}>{t(`search.sort.${value}`)}</option>)}
                        </select>
                    </label>
                </div>

                {status==="loading" &&
                    <p className="property-grid-status" role="status">{t('common.loading')}</p>}

                {status==="error" &&
                    <div className="search-error" role="alert">
                        <p>{t('search.error')}</p>
                        <button type="button" className="search-button-secondary" onClick={runSearch}>{t('search.retry')}</button>
                    </div>}

                {status==="ready" && properties.length===0 &&
                    <div className="property-grid-empty">
                        {/* decorative dithered house; the message below is the real content */}
                        <span className="property-grid-empty-art" aria-hidden="true"/>
                        <p>{t('search.noResults')}</p>
                        <p>{t('search.noResultsHint')}</p>
                    </div>}

                {status==="ready" && properties.length>0 && <>
                    <div className="search-results-grid">
                        {properties.map(property=><PropertyCard key={property.property_id} property={property}/>)}
                    </div>
                    {properties.length<total &&
                        <div className="search-load-more">
                            {loadMoreFailed && <p role="alert">{t('search.loadMoreFailed')}</p>}
                            <button type="button" className="search-button-secondary" onClick={loadMore} disabled={loadingMore}>
                                {loadingMore ? t('common.loading') : t('search.loadMore')}
                            </button>
                        </div>}
                </>}
            </section>
            </div>
        </main>
    </>
    )
}

export default Search
