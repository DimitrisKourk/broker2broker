import * as osmLocal from './osmLocal.js';

//the reverse-geocoding providers, by the name GEOCODER_PROVIDER (.env) picks them with.
//A provider exports reverse({database, lat, lon}) and resolves to {street, number, distanceMeters} (number may be
//null), or null when it finds nothing; it throws on failure. A paid service goes in its own file here, reading its
//API key from .env, and ignores database. Its terms must allow storing the result, as the broker saves the address
const PROVIDERS={
    'osm-local': osmLocal,
};

const DEFAULT_PROVIDER='osm-local';

//read once at startup, so a misspelt name stops the server rather than failing every lookup
const providerName=process.env.GEOCODER_PROVIDER || DEFAULT_PROVIDER;
if(!Object.hasOwn(PROVIDERS,providerName)){
    throw new Error(`Unknown GEOCODER_PROVIDER "${providerName}"; one of: ${Object.keys(PROVIDERS).join(', ')}`);
}
const provider=PROVIDERS[providerName];

export {provider,providerName}
