//Builds the search map's always-on lines (the borders of the regional units and municipalities, and the cadastre's
//sectors) from the database into one tile file, db/data/tiles/outlines.pmtiles, so the map loads only the part in view,
//as detailed as its zoom shows. Needs ogr2ogr (GDAL 3.8 or newer). Run it again after npm run db:outlines or
//db:borders:
//  npm run db:outline-tiles
import 'dotenv/config';
import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { createWriteStream } from 'node:fs';
import { mkdir, mkdtemp, rename, rm, stat, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { connection } from '../src/BackEnd/dbconfig.js';

const TILES=path.join(import.meta.dirname,'../db/data/tiles');
const OUT=path.join(TILES,'outlines.pmtiles');

//A settlement without sectors (scripts/outlines/buildings_only.py) has its outline in the sector layer instead.
//area_id: the area that tells the map whether a line is outside the viewer's plan: a border's own, a sector's municipality.
//Each layer's zooms reach a little past the ones useLevelLines.js shows it at, as a clicked area's next level can show
//from further out
const AREAS=`SELECT a.location_id AS area_id, a.polygons
             FROM area_outlines a
             JOIN locations l ON l.location_id = a.location_id
             WHERE l.level = $1
             ORDER BY a.location_id`;
const LAYERS={
    regional_unit:{minzoom:4,maxzoom:8,sql:AREAS,values:["regional_unit"]},
    municipality:{minzoom:5,maxzoom:11,sql:AREAS,values:["municipality"]},
    sector:{minzoom:8,maxzoom:13,values:[],sql:`SELECT l.municipality_id AS area_id, o.polygons
             FROM settlement_sectors o
             JOIN locations l ON l.location_id = o.location_id
             UNION ALL
             SELECT l.municipality_id, o.polygons
             FROM settlement_outlines o
             JOIN locations l ON l.location_id = o.location_id
             WHERE NOT EXISTS (SELECT 1 FROM settlement_sectors s WHERE s.location_id = o.location_id)`}
};

//lines, not polygons: a polygon cut at a tile's edge would be drawn along the cut too
const writeLayer= async (file,rows)=>{
    const stream=createWriteStream(file);
    for(const {area_id,polygons} of rows){
        const feature={type:"Feature",properties:{area_id},geometry:{type:"MultiLineString",coordinates:polygons.flat()}};
        if(!stream.write(JSON.stringify(feature)+"\n")) await once(stream,"drain");
    }
    stream.end();
    await once(stream,"finish");
}

const work=await mkdtemp(path.join(os.tmpdir(),'outline-tiles-'));
//built beside the old file and moved over it at the end, so a failed build leaves the old one in place
const building=path.join(TILES,'outlines.new.pmtiles');
try{
    await mkdir(TILES,{recursive:true});
    await rm(building,{force:true});
    for(const [name,{sql,values}] of Object.entries(LAYERS)){
        const {rows}=await connection.query(sql,values);
        if(rows.length===0) throw new Error(`No ${name} lines in the database: run npm run db:outlines and db:borders first`);
        await writeLayer(path.join(work,`${name}.geojsonl`),rows);
        console.log(`${name}: ${rows.length}`);
    }
    await writeFile(path.join(work,'layers.vrt'),`<OGRVRTDataSource>${Object.keys(LAYERS).map(name=>
        `<OGRVRTLayer name="${name}"><SrcDataSource relativeToVRT="1">${name}.geojsonl</SrcDataSource></OGRVRTLayer>`).join("")}</OGRVRTDataSource>`);
    await writeFile(path.join(work,'conf.json'),JSON.stringify(Object.fromEntries(Object.entries(LAYERS).map(([name,{minzoom,maxzoom}])=>
        [name,{target_name:name,minzoom,maxzoom}]))));
    const zooms=Object.values(LAYERS);
    //simplified by up to 4 of a tile's 4096 units, half a pixel. MAX_SIZE is well above the largest tile, or ogr2ogr
    //would drop lines to fit its default
    await promisify(execFile)('ogr2ogr',['-f','PMTiles',building,path.join(work,'layers.vrt'),
        '-dsco',`MINZOOM=${Math.min(...zooms.map(layer=>layer.minzoom))}`,
        '-dsco',`MAXZOOM=${Math.max(...zooms.map(layer=>layer.maxzoom))}`,
        '-dsco',`CONF=${path.join(work,'conf.json')}`,
        '-dsco','SIMPLIFICATION=4','-dsco','SIMPLIFICATION_MAX_ZOOM=1','-dsco','MAX_SIZE=3000000']);
    await rename(building,OUT);
    console.log(`db/data/tiles/outlines.pmtiles: ${((await stat(OUT)).size/1e6).toFixed(1)} MB`);
}
finally{
    await rm(work,{recursive:true,force:true});
    await rm(building,{force:true});
    await connection.end();
}
