// Pure, bounded aggregate helpers. Local dates use Sri Lanka UTC+05:30.
export const DAY_MS=86400000;
const OFFSET=19800000;
export const ALLOWED_DAYS=[7,30,90];
export function dayKey(value){
 const ms=Date.parse(value);
 return Number.isFinite(ms)?new Date(ms+OFFSET).toISOString().slice(0,10):null;
}
export function overviewWindow(days,now=Date.now()){
 if(!ALLOWED_DAYS.includes(days)||!Number.isFinite(now))throw Error("Invalid overview period");
 const midnight=Math.floor((now+OFFSET)/DAY_MS)*DAY_MS-OFFSET;
 const start=midnight-(days-1)*DAY_MS;
 return {start:new Date(start).toISOString(),end:new Date(now).toISOString(),days:Array.from({length:days},(_,i)=>dayKey(new Date(start+i*DAY_MS).toISOString()))};
}
export function completeRows(result){
 return !result.error&&Array.isArray(result.data)&&Number.isInteger(result.count)&&result.count===result.data.length?result.data:null;
}
export function dailyCounts(rows,days){
 if(!rows)return null;
 const counts=new Map(days.map(day=>[day,0]));
 for(const row of rows){
  const key=dayKey(row.created_at);
  if(counts.has(key))counts.set(key,counts.get(key)+1);
 }
 return days.map(day=>counts.get(day));
}
export function topGroups(rows,key,limit=6){
 if(!rows)return null;
 const counts=new Map();
 for(const row of rows){
  const name=typeof row[key]==="string"?row[key].trim().slice(0,100):"";
  if(name)counts.set(name,(counts.get(name)||0)+1);
 }
 return [...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,limit).map(([name,value])=>({name,value}));
}
