// Uses the coordinate system of lib/live/geo.ts (Natural Earth coastline).
// Approximate local equirectangular display transform calibrated against its town pins.
// Business points are public approved listings only, grouped in 0.1 degree cells.
// No raw device/recipient coordinates, addresses or identifiers are returned.
export const MIN_VISITOR_GROUP=5;
export const GRID_DEGREES=.1;
export function directoryBuckets(rows){
 if(!Array.isArray(rows))return null;
 const cells=new Map();
 let unmapped=0,total=0;
 for(const row of rows){
  if(row.status!=="approved")continue;
  total++;
  const lat=row.latitude,lon=row.longitude;
  if(lat==null||lon==null||lat===""||lon===""||!Number.isFinite(Number(lat))||!Number.isFinite(Number(lon))||Number(lat)<5.8||Number(lat)>10||Number(lon)<79.4||Number(lon)>82){unmapped++;continue;}
  const latCell=Math.floor(Number(lat)*10),lonCell=Math.floor(Number(lon)*10);
  const key=latCell+":"+lonCell;
  const old=cells.get(key);
  if(old){old.count++;continue;}
  const centerLat=(latCell+.5)/10,centerLon=(lonCell+.5)/10;
  cells.set(key,{name:"Area "+centerLat.toFixed(2)+"°N, "+centerLon.toFixed(2)+"°E",count:1,x:Math.round(175+104*(centerLon-79.2)),y:Math.round(43+104*(10.1-centerLat))});
 }
 return {total,unmapped,buckets:[...cells.values()].sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name))};
}
export function visibleVisitorBuckets(rows,knownNames){
 if(!Array.isArray(rows))return [];
 return rows.filter(row=>knownNames.includes(row.name)&&Number.isInteger(row.count)&&row.count>=MIN_VISITOR_GROUP&&Number.isFinite(row.x)&&Number.isFinite(row.y)).map(({name,count,x,y})=>({name,count,x,y})).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name));
}
export function orbitMatrix(yaw,pitch,zoom){
 const angle=yaw*Math.PI/180;
 const tilt=Math.cos(Math.max(0,Math.min(70,pitch))*Math.PI/180);
 const scale=.82*Math.max(.65,Math.min(1.6,zoom));
 const a=Math.cos(angle)*scale,b=Math.sin(angle)*scale*tilt,c=-Math.sin(angle)*scale,d=Math.cos(angle)*scale*tilt;
 return {a,b,c,d,e:350-a*336-c*274,f:210-b*336-d*274};
}
export function projectPoint(matrix,x,y){
 return {x:matrix.a*x+matrix.c*y+matrix.e,y:matrix.b*x+matrix.d*y+matrix.f};
}
