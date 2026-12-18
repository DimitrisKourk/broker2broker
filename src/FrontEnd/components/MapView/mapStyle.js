import { layers, namedFlavor } from "@protomaps/basemaps";

//glyphs and sprites are copied into public/map from protomaps/basemaps-assets (see db/data/README.md), so the map
//needs no server but ours. Only the Latin, Greek and Cyrillic glyph ranges are copied: a label in another script
//asks for a range that isn't there and draws blank
const ASSETS=`${window.location.origin}/map`;

//MapLibre can't read CSS variables, so the design tokens are read once from :root and written into the style
const token=(name)=>getComputedStyle(document.documentElement).getPropertyValue(name).trim();

//a token colour moved toward another: weight 0 keeps a, 1 gives b. Both must be #rrggbb
const mix=(a,b,weight)=>{
    const channels=(hex)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
    const [ca,cb]=[channels(a),channels(b)];
    return "#"+ca.map((c,i)=>Math.round(c+(cb[i]-c)*weight).toString(16).padStart(2,"0")).join("");
}

//Protomaps' dark flavour, recoloured onto the app's navy: land a step above the page, sea the page colour,
//roads and labels lifted so street names stay readable on the navy
const flavor=()=>{
    const bg=token("--color-bg"), land=token("--color-bg-elevated"), raised=token("--color-bg-elevated-2");
    const text=token("--color-text"), muted=token("--color-text-muted");
    const road=mix(raised,muted,0.25), mainRoad=mix(raised,muted,0.45);
    //greenery a faint green tint of the land, bare ground and sand a faint lift of it, so no grey patches
    const green=mix(land,token("--color-success"),0.08), greener=mix(land,token("--color-success"),0.12);
    const bare=mix(land,raised,0.4);
    const dark=namedFlavor("dark");
    return {...dark,
        park_a:green, park_b:greener, wood_a:green, wood_b:greener, scrub_a:green, scrub_b:green,
        sand:bare, beach:bare, zoo:green, hospital:bare, school:bare, industrial:bare, aerodrome:bare, military:bare,
        landcover:{grassland:green, forest:greener, scrub:green, farmland:land, barren:bare, glacier:bare, urban_area:land},
        //points of interest in one quiet colour: the orange pin stays the only accent on the map
        pois:Object.fromEntries(Object.keys(dark.pois).map(key=>[key,muted])),
        background:bg, earth:land, water:bg,
        buildings:raised,
        boundaries:mix(land,muted,0.5),
        other:road, minor_service:road, minor_a:road, minor_b:road, link:mainRoad, major:mainRoad, highway:mainRoad,
        pedestrian:mix(land,raised,0.5),
        bridges_other:road, bridges_minor:road, bridges_link:mainRoad, bridges_major:mainRoad, bridges_highway:mainRoad,
        city_label:text, city_label_halo:bg,
        subplace_label:muted, subplace_label_halo:bg,
        state_label:muted, state_label_halo:bg, country_label:muted, ocean_label:muted,
        roads_label_minor:muted, roads_label_minor_halo:bg,
        roads_label_major:text, roads_label_major_halo:bg,
        address_label:muted, address_label_halo:bg
    };
}

//the style asks for a "townhall" icon that the upstream sprite never drew: town halls borrow the grey building icon,
//the colour group the style already puts them in
const withTownhallIcon=(styleLayers)=>styleLayers.map(layer=>layer.id!=="pois" ? layer : {...layer,
    layout:{...layer.layout,"icon-image":["match",["get","kind"],"station","train_station","townhall","building",["get","kind"]]}});

//the whole MapLibre style for the one PMTiles file; lang picks the label language ("el" or "en")
const buildStyle=(tilesUrl,lang)=>({
    version:8,
    glyphs:`${ASSETS}/fonts/{fontstack}/{range}.pbf`,
    sprite:`${ASSETS}/sprites/dark`,
    sources:{
        protomaps:{
            type:"vector",
            url:`pmtiles://${tilesUrl}`,
            attribution:'<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a> · <a href="https://protomaps.com" target="_blank" rel="noopener noreferrer">Protomaps</a>'
        }
    },
    layers:withTownhallIcon(layers("protomaps",flavor(),{lang}))
});

export {buildStyle,token};
