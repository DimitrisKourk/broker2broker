//boxes are [west,south,east,north] in degrees; maxSpan is [width,height], as much as the server takes in one request

//the box the server takes at all
const LIMITS=[17,33,32,43];

//the view, or its middle where it's wider than one request may be
export const clippedView=([west,south,east,north],maxSpan)=>{
    const halfWidth=Math.min(east-west,maxSpan[0])/2, halfHeight=Math.min(north-south,maxSpan[1])/2;
    const lon=(west+east)/2, lat=(south+north)/2;
    return [lon-halfWidth,lat-halfHeight,lon+halfWidth,lat+halfHeight];
}

//rounded as the server takes it, and inside its limits
export const requestBox=([west,south,east,north])=>[Math.max(west,LIMITS[0]),Math.max(south,LIMITS[1]),
    Math.min(east,LIMITS[2]),Math.min(north,LIMITS[3])].map(value=>Number(value.toFixed(5)));

//twice the view each way, so small moves need no new request, but no wider than maxSpan or outside the limits
export const paddedBox=([west,south,east,north],maxSpan)=>{
    const halfWidth=Math.min(east-west,maxSpan[0]/2), halfHeight=Math.min(north-south,maxSpan[1]/2);
    const lon=(west+east)/2, lat=(south+north)/2;
    return requestBox([lon-halfWidth,lat-halfHeight,lon+halfWidth,lat+halfHeight]);
}

export const contains=(outer,[west,south,east,north])=>
    outer[0]<=west && outer[1]<=south && outer[2]>=east && outer[3]>=north;

//the box around a set of boxes, or null for none
export const union=(boxes)=>boxes.reduce((all,box)=>all
    ? [Math.min(all[0],box[0]),Math.min(all[1],box[1]),Math.max(all[2],box[2]),Math.max(all[3],box[3])]
    : box,null);
