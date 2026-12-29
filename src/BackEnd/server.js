import 'dotenv/config'; // loads .env before anything else reads process.env
import express from 'express';
const app = express();
import cors from 'cors';
import path from 'path';

app.use(cors({
    origin: 'http://localhost:5173',
    methods: ['POST', 'PUT', 'GET','DELETE', 'OPTIONS', 'HEAD'],
    credentials: true
}));


import bodyParser from 'body-parser';
app.use(bodyParser.json({limit:'50mb'}));
app.use(bodyParser.urlencoded({ extended: true,limit:'50mb' }));
app.use(express.json({limit:'50mb'}));
app.use(express.urlencoded({ extended: true,limit:'50mb' }));
import {connection} from './dbconfig.js';


import userRouter from './Modules/user/user.routes.js';
import propertyRouter from './Modules/property/property.routes.js';
import locationRouter from './Modules/location/location.routes.js';
import geocodingRouter from './Modules/geocoding/geocoding.routes.js';

import passport from 'passport';
import session from 'express-session';

import {valkeyClient} from './valkeyClient.js';
import { RedisStore } from 'connect-redis';     

//connect-redis passes node-redis style set options ({expiration:{type:"EX",value}}), which glide silently ignores,
//so translate them to glide's {expiry:{type,count}} or session keys never expire (get/expire/del already match)
const sessionClient={
    get: (key)=>valkeyClient.get(key),
    set: (key,value,options)=>valkeyClient.set(key,value,options?.expiration
        ? {expiry:{type:options.expiration.type,count:options.expiration.value}}
        : undefined),
    expire: (key,seconds)=>valkeyClient.expire(key,seconds),
    del: (keys)=>valkeyClient.del(keys),
};
const redisStore=new RedisStore({ client: sessionClient,prefix: "sess:" })

app.use(
    session({
        store: redisStore,
        secret: process.env.SESSION_SECRET,
        resave: false,
        saveUninitialized: false,
        rolling: true, // re-send the cookie on every response so the expiry slides with activity
        cookie: {
            secure: process.env.NODE_ENV === 'production', // only transmit cookie over https in production
            httpOnly: true, // prevent client side JS from reading the cookie
            sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax', // 'none' requires secure:true, needed if frontend/backend end up on different domains in production
            maxAge: 1000 * 60 * 60 * 12, // 12 hours of inactivity, in milliseconds
        },
    })
);
app.use(passport.initialize());
app.use(passport.session());
import {passportConfig} from  './utils/passportAuthStrategy.js';
import {isAuthenticated, isActiveMember} from './utils/userAuthorization.js';
passportConfig(connection);

//images need the session, so they're mounted after passport; per-property visibility checks are a separate follow-up
app.use('/property-images',isActiveMember,express.static(path.join(import.meta.dirname,'/imageUploads/properties')));
app.use('/profile-images',isAuthenticated,express.static(path.join(import.meta.dirname,'/imageUploads/profiles')));
//the map's tile files (built per db/data/README.md, git-ignored), the base map and the search map's lines, with how long
//a browser may keep them; the map asks for byte ranges of them, which sendFile answers. Only these files are served,
//not their folder, which also holds the pmtiles tool
const MAP_TILES={'greece.pmtiles':'1d','outlines.pmtiles':'1h'};
for(const [file,maxAge] of Object.entries(MAP_TILES)){
    app.get(`/map-tiles/${file}`,isActiveMember,(req,res)=>{
        res.sendFile(path.join(import.meta.dirname,'../../db/data/tiles',file),{maxAge},(e)=>{
            if(e && !res.headersSent) res.status(e.status ?? 500).end();
        });
    });
}


app.use("/api/user",userRouter({db:connection,redisStore:redisStore}));
app.use("/api/property",propertyRouter({db:connection}));
app.use("/api/location",locationRouter({db:connection}));
app.use("/api/geocoding",geocodingRouter({db:connection}));



const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});