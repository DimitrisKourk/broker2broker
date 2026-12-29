import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import NavBarHome from "../../components/NavBarHome/NavBarHome";
import PropertySearchBar from "../../components/PropertySearchBar/PropertySearchBar";
import PropertyCard from "../../components/PropertyCard/PropertyCard";
import { UsePropertyCardGrid } from "../../components/PropertyCardGridContext/PropertyCardGridContext";
import PropertyLayoutToggle, { usePropertyLayout } from "../../components/PropertyLayoutToggle/PropertyLayoutToggle";
import SearchFilters from "./SearchFilters";
import OsmCredit from "../../components/OsmCredit/OsmCredit";
import SearchZoneNote from "./SearchZoneNote";
import SearchMap from "./SearchMap";
import FoldingColumn from "./FoldingColumn";
import MapListings from "./MapListings";
import { useMapListings } from "./useMapListings";
import { FILTER_PARAMS, filterChips, parsePlace, placeParam } from "./filterParams";
import { apiFetch } from "../../utils/apiClient";
import { usePendingValue } from "../../utils/usePendingValue";
import { useMediaQuery } from "../../utils/useMediaQuery";
import { useAuth } from "../../components/AuthContext/AuthContext";
import { isAdmin, ROLES } from "../../utils/roles";
import "../../components/PropertyCardGrid/PropertyCardGrid.css";
import "./Search.css";

const SORTS=["newest","price_asc","price_desc","ppm"];
//a search that answers faster than this swaps the results in without dimming them first
const REFRESH_DIM_DELAY_MS=200;

//the URL is the search: refresh, back/forward and shared links all give the same results

function Search() {
    const { t } = useTranslation();
    const [params,setParams]=useSearchParams();
    const listing=params.get("listing")==="rent" ? "rent" : "sale";
    const sort=SORTS.includes(params.get("sort")) ? params.get("sort") : "newest";
    const text=params.get("q") ?? "";
    const places=params.getAll("loc").map(parsePlace);
    //view=map shows the results on a map instead of the list
    const view=params.get("view")==="map" ? "map" : "list";
    //admin mode (admin=1, admins only): the server drops the visibility rules, Private aside for role 10.
    //Off, an admin searches like any broker. A non-admin with admin=1 in the URL just doesn't send it
    const auth=useAuth();
    const canUseAdminMode=isAdmin(auth.user);
    //shared with the other property lists, so the choice carries between them
    const [layout,setLayout]=usePropertyLayout();
    const adminMode=canUseAdminMode && params.get("admin")==="1";
    //what the controls show: a change right away, before the URL catches up (see usePendingValue)
    const [shownListing,setShownListing]=usePendingValue(listing);
    const [shownPlaces,setShownPlaces]=usePendingValue(places);
    const [shownSort,setShownSort]=usePendingValue(sort);
    const [shownAdminMode,setShownAdminMode]=usePendingValue(adminMode);
    const [shownView,setShownView]=usePendingValue(view);

    const [properties,setProperties]=useState([]);
    const [total,setTotal]=useState(0);
    const [status,setStatus]=useState("loading");      //loading | ready | error | needsPlace
    //a new search keeps the current results on screen, dimmed only if it takes longer than REFRESH_DIM_DELAY_MS
    const [refreshing,setRefreshing]=useState(false);
    const refreshTimer=useRef(null);
    const [loadingMore,setLoadingMore]=useState(false);
    const [loadMoreFailed,setLoadMoreFailed]=useState(false);
    //responses older than the latest search are dropped (apiFetch can't abort)
    const latestRequest=useRef(0);
    //below the narrow breakpoint the columns are panels, each opened from its own button
    const panels=useMediaQuery("(max-width: 899px)");
    const [filtersOpen,setFiltersOpen]=useState(false);
    const filtersButton=useRef(null);
    const [listingsOpen,setListingsOpen]=useState(false);
    const listingsButton=useRef(null);
    //left open by the browser's back button, it would cover the map the next time
    useEffect(()=>{
        if(view!=="map") setListingsOpen(false);
    },[view]);
    //wide screens: a column can fold away to a narrow rail, giving the results its width; open by default
    const [filtersFolded,setFiltersFolded]=useState(false);
    const [listingsFolded,setListingsFolded]=useState(false);
    //too narrow for the map with both columns: the filters are folded while the listings are open
    const oneColumn=useMediaQuery("(min-width: 900px) and (max-width: 1199px)") && view==="map";
    const listingsHeading=useRef(null);
    //the viewer's access zone, for the line under the result count; null until loaded, and left null on failure
    const [zone,setZone]=useState(null);

    useEffect(()=>{
        apiFetch('/api/user/my-access-zone')
            .then(res=>{ if(res.success===true) setZone(res); })
            .catch(e=>console.log(e));
    },[]);

    //the API takes the page's own parameters, with the sale/rent default spelled out
    const apiQuery=(offset)=>{
        const query=new URLSearchParams(params);
        query.set("listing",listing);
        if(!adminMode) query.delete("admin");
        //the page's own setting, not a filter
        query.delete("view");
        if(offset) query.set("offset",offset);
        return "/api/property/search?"+query.toString();
    }
    const queryKey=params.toString();
    //the map's filters: the list's, without the places, order and view (each pill keeps its own count)
    const mapQuery=(()=>{
        const query=new URLSearchParams(params);
        query.set("listing",listing);
        if(!adminMode) query.delete("admin");
        for(const key of ["loc","sort","view"]) query.delete(key);
        query.sort();
        return query.toString();
    })();

    //the results scroll in their own box (see Search.css); a new search starts back at the top of it
    const resultsList=useRef(null);

    //keepScroll: a refresh after a property is saved re-runs the same search without jumping back to the top
    const runSearch=(keepScroll=false)=>{
        const requestId=++latestRequest.current;
        //a "load more" still on its way belongs to the old search and will be dropped
        setLoadingMore(false);
        setLoadMoreFailed(false);
        clearTimeout(refreshTimer.current);
        //the map asks for its own listings (useMapListings)
        if(view==="map"){
            setRefreshing(false);
            return;
        }
        //no place picked, no search: the server refuses one (so no query scans a whole zone), and the page asks for a place
        if(places.length===0){
            setRefreshing(false);
            setProperties([]);
            setTotal(0);
            setStatus("needsPlace");
            return;
        }
        //with results (or "no results") already showing, they stay until the new ones replace them;
        //only a first load or a retry after an error shows the loading line
        if(status==="ready"){
            refreshTimer.current=setTimeout(()=>setRefreshing(true),REFRESH_DIM_DELAY_MS);
        } else {
            setStatus("loading");
        }
        const settle=()=>{
            clearTimeout(refreshTimer.current);
            setRefreshing(false);
        }
        apiFetch(apiQuery(0))
            .then(res=>{
                if(requestId!==latestRequest.current) return;
                if(res.success!==true) throw new Error(res.message);
                settle();
                setProperties(res.properties);
                setTotal(res.total);
                setStatus("ready");
                if(keepScroll!==true) resultsList.current?.scrollTo({top:0});
            })
            .catch(e=>{
                if(requestId!==latestRequest.current) return;
                console.log(e);
                settle();
                setStatus("error");
            });
    }

    //runSearch reads params, which queryKey stands for
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(runSearch,[queryKey]);

    //a property saved from the navbar or a card's edit form: the same search again, results kept on screen
    const {version}=UsePropertyCardGrid();
    const seenVersion=useRef(version);
    useEffect(()=>{
        if(version===seenVersion.current) return;
        seenVersion.current=version;
        runSearch(true);
        //runSearch reads params, which are unchanged here
        // eslint-disable-next-line react-hooks/exhaustive-deps
    },[version]);
    useEffect(()=>()=>clearTimeout(refreshTimer.current),[]);
    const mapListings=useMapListings({active:view==="map",query:mapQuery,sort,version});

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

    //every change starts a new search from the first page, so the URL never carries an offset.
    //It builds on the address bar rather than params: the router renders a URL change in a transition, so params
    //can still be the old URL when a second change comes in quickly, and building on it would drop the first one
    const update=(changes)=>{
        const next=new URLSearchParams(window.location.search);
        for(const [key,value] of Object.entries(changes)){
            next.delete(key);
            for(const item of [].concat(value ?? [])){
                if(item!=="") next.append(key,item);
            }
        }
        setParams(next);
    }

    //picking a place replaces any typed text, which was only standing in for a place
    const handlePlacesChange=(list)=>{
        setShownPlaces(list);
        update({loc:list.map(placeParam),q:null});
    }
    const handleTextSubmit=(value)=>update({q:value});

    const headingKey=listing==="rent" ? "search.resultsForRent" : "search.resultsForSale";
    const chips=filterChips(params,t);
    const clearFilters=()=>update(Object.fromEntries(FILTER_PARAMS.map(key=>[key,null])));

    const filtersLabel=chips.length ? t('search.filters.showCount',{count:chips.length}) : t('search.filters.title');
    const listingsLabel=mapListings.status==="ready" ? t('map.search.listings.showCount',{count:mapListings.total}) : t('map.search.listings.title');

    const changeSort=(value)=>{
        setShownSort(value);
        update({sort:value==="newest" ? null : value});
    }

    //where only one column fits beside the map, opening one folds the other; folding the listings leaves both folded,
    //rather than bringing the filters back
    const foldFilters=(folded)=>{
        setFiltersFolded(folded);
        if(oneColumn && !folded) setListingsFolded(true);
    }
    const foldListings=(folded)=>{
        setListingsFolded(folded);
        if(oneColumn && folded) setFiltersFolded(true);
    }
    const closeFilters=()=>{
        setFiltersOpen(false);
        filtersButton.current?.focus();
    }
    const closeListings=()=>{
        //Escape while a listing's details are open over the panel isn't meant for the panel
        if(document.querySelector(".property-details-modal")) return;
        setListingsOpen(false);
        //the map is what the panel closes on: showOnMap brings it into view, the button mustn't scroll away from it
        listingsButton.current?.focus({preventScroll:true});
    }

    const showOnMap=(property)=>{
        mapListings.focusOn(property);
        if(listingsOpen) closeListings();
    }
    //a circle clicked on the map: its listings fill the column, wherever that is
    const openCircle=(circle)=>{
        mapListings.setCircle(circle);
        if(panels){
            setListingsOpen(true);
            return;
        }
        setListingsFolded(false);
        requestAnimationFrame(()=>listingsHeading.current?.focus());
    }

    return (
    <>
        <NavBarHome/>
        <main className="main search-page">
            <h1 className="visually-hidden">{t('search.title')}</h1>

            <div className="search-body">
            <FoldingColumn id="search-filters" className="search-filters" width={280}
                label={t('search.filters.title')} railLabel={filtersLabel}
                foldLabel={t('search.filters.fold')} unfoldLabel={t('search.filters.unfold')} closeLabel={t('search.filters.done')}
                folded={filtersFolded || (oneColumn && !listingsFolded)} onFold={foldFilters} open={filtersOpen} onClose={closeFilters}>
                <SearchFilters params={params} update={update} onClear={clearFilters} hasFilters={chips.length>0}/>
            </FoldingColumn>

            {view==="map" &&
                <FoldingColumn id="map-listings" className="map-listings-column" width={320}
                    label={t('map.search.listings.title')} railLabel={listingsLabel}
                    foldLabel={t('map.search.listings.fold')} unfoldLabel={t('map.search.listings.unfold')} closeLabel={t('map.search.listings.done')}
                    folded={listingsFolded} onFold={foldListings} open={listingsOpen} onClose={closeListings}>
                    <MapListings listings={mapListings} sorts={SORTS} sort={shownSort} onSortChange={changeSort}
                        headingRef={listingsHeading} showing={panels ? listingsOpen : !listingsFolded} onShow={showOnMap}/>
                </FoldingColumn>}

            <section className="search-results" aria-label={t('search.results')}>
                <div className="search-column-toggles">
                    <button type="button" ref={filtersButton} className="search-button-secondary"
                        aria-controls="search-filters" aria-expanded={filtersOpen} onClick={()=>setFiltersOpen(true)}>
                        {filtersLabel}
                    </button>
                    {view==="map" &&
                        <button type="button" ref={listingsButton} className="search-button-secondary"
                            aria-controls="map-listings" aria-expanded={listingsOpen} onClick={()=>setListingsOpen(true)}>
                            {listingsLabel}
                        </button>}
                </div>

                <div className="search-results-header">
                    <h2 aria-live="polite">
                        {view==="list" && status==="ready" ? t(headingKey,{count:total}) : ""}
                    </h2>
                    <section className="search-results-bar" aria-label={t('search.title')}>
                        <PropertySearchBar listing={shownListing}
                            onListingChange={(value)=>{ setShownListing(value); update({listing:value==="sale" ? null : value}); }}
                            places={shownPlaces} onPlacesChange={handlePlacesChange}
                            text={text} onTextSubmit={handleTextSubmit}/>
                    </section>
                    <div className="search-results-tools">
                        {canUseAdminMode &&
                            <label className="search-admin-toggle">
                                <input type="checkbox" role="switch" checked={shownAdminMode}
                                    onChange={(event)=>{
                                        setShownAdminMode(event.target.checked);
                                        update({admin:event.target.checked ? "1" : null});
                                    }}/>
                                {t('search.admin.toggle')}
                            </label>}
                        <fieldset className="property-layout-toggle search-view-toggle">
                            <legend className="visually-hidden">{t('map.search.viewLabel')}</legend>
                            {["list","map"].map(option=>
                                <label key={option} className="property-layout-option">
                                    <input type="radio" name="search-view" value={option} className="visually-hidden"
                                        checked={shownView===option}
                                        onChange={()=>{ setShownView(option); update({view:option==="map" ? "map" : null}); }}/>
                                    {t(option==="map" ? 'map.search.viewMap' : 'map.search.viewList')}
                                </label>)}
                        </fieldset>
                        {view==="list" && <PropertyLayoutToggle layout={layout} onChange={setLayout}/>}
                        {view==="list" && <label className="search-sort">
                            {t('search.sort.label')}
                            <select value={shownSort} onChange={(event)=>changeSort(event.target.value)}>
                                {SORTS.map(value=><option key={value} value={value}>{t(`search.sort.${value}`)}</option>)}
                            </select>
                        </label>}
                    </div>
                </div>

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

                {adminMode
                    ? <p className="search-zone-note">{t(auth.user.role===ROLES.SUPER_ADMIN ? 'search.admin.noteSuper' : 'search.admin.note')}</p>
                    : <SearchZoneNote zone={zone}/>}

                {view==="map" && <SearchMap query={mapQuery} places={places.map(place=>place.id)}
                    onBox={mapListings.setBox} onMunicipality={mapListings.setMunicipality} circle={mapListings.circle} onCircle={openCircle} onCircleGone={()=>mapListings.setCircle(null)}
                    lit={mapListings.lit} focused={mapListings.focused}/>}

                {view==="list" &&
                <div ref={resultsList} aria-busy={status==="loading" || refreshing}
                    className={refreshing ? "search-results-list is-refreshing" : "search-results-list"}>
                {status==="loading" &&
                    <p className="property-grid-status" role="status">{t('common.loading')}</p>}

                {status==="error" &&
                    <div className="search-error" role="alert">
                        <p>{t('search.error')}</p>
                        <button type="button" className="search-button-secondary" onClick={runSearch}>{t('search.retry')}</button>
                    </div>}

                {status==="needsPlace" &&
                    <div className="property-grid-empty">
                        <span className="property-grid-empty-art" aria-hidden="true"/>
                        <p>{t('search.pickPlace')}</p>
                        <p>{t('search.pickPlaceHint')}</p>
                    </div>}

                {status==="ready" && properties.length===0 &&
                    <div className="property-grid-empty">
                        {/* decorative dithered house; the message below is the real content */}
                        <span className="property-grid-empty-art" aria-hidden="true"/>
                        <p>{t('search.noResults')}</p>
                        <p>{t('search.noResultsHint')}</p>
                        {zone && zone.scope!=="country" && zone.scope!=="none" && <p>{t('search.zone.emptyHint')}</p>}
                    </div>}

                {status==="ready" && properties.length>0 && <>
                    <div className={`property-card-grid property-card-grid--${layout}`}>
                        {properties.map(property=><PropertyCard key={property.property_id} property={property} layout={layout}/>)}
                    </div>
                    {properties.length<total &&
                        <div className="search-load-more">
                            {loadMoreFailed && <p role="alert">{t('search.loadMoreFailed')}</p>}
                            <button type="button" className="search-button-secondary" onClick={loadMore} disabled={loadingMore}>
                                {loadingMore ? t('common.loading') : t('search.loadMore')}
                            </button>
                        </div>}
                    {/* the cards show OpenStreetMap neighbourhood names */}
                    <OsmCredit className="search-osm-credit"/>
                </>}
                </div>}
            </section>
            </div>
        </main>
    </>
    )
}

export default Search
