export function handleSyntheticProbe(request:Request,deps:{
 env?:Record<string,string|undefined>;
 authorize:()=>Promise<'authorized'|'unauthenticated'|'forbidden'|'unavailable'>;
 query:(sql:string,params:[string,number,number])=>Promise<{rows:unknown[]}>;
 transport:typeof fetch;
}):Promise<Response>;
