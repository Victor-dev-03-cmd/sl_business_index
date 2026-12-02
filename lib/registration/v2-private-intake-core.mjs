// Real intake orchestration. Transport injected for deterministic tests; no fake success.
const assetKeys=['logo','cover','proof','tin','portrait'];
const extensions={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','application/pdf':'pdf'};
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
export async function stageIntakeWithTransport(payload,files,applicationId,{request,upload,onProgress=()=>{}}){
 if(!uuid(applicationId)||!files?.proof||typeof request!=='function'||typeof upload!=='function')throw Error('INVALID_FILES');
 const slots=assetKeys.flatMap(key=>{const f=files[key];return f?[{key,mime:f.type,bytes:f.size}]:[];});
 if(slots.some(s=>!Object.hasOwn(extensions,s.mime)||!Number.isSafeInteger(s.bytes)||s.bytes<1||s.bytes>10485760||(['proof','tin'].includes(s.key)?s.mime==='image/webp':s.mime==='application/pdf')))throw Error('INVALID_FILES');
 onProgress('Preparing secure application…');
 const begun=await request({action:'begin',applicationId,payload,slots});
 if(begun?.ok!==true||begun.applicationId!==applicationId||!uuid(begun.ownerId)||!['UPLOADING','RECEIVED'].includes(begun.status))throw Error('INTAKE_UNAVAILABLE');
 if(begun.status==='RECEIVED')return 'RECEIVED';
 if(!Array.isArray(begun.uploaded)||begun.uploaded.some(k=>!slots.some(s=>s.key===k)))throw Error('INVALID_RECEIPT');
 const uploaded=new Set(begun.uploaded);
 for(const s of slots){
  if(uploaded.has(s.key))continue;
  onProgress('Uploading '+s.key+'…');
  const path=begun.ownerId+'/'+applicationId+'/'+s.key+'.'+extensions[s.mime];
  await upload(path,files[s.key],s.mime);
 }
 return 'UPLOADING';
}
export async function submitIntakeWithTransport(payload,files,applicationId,transport){
 const status=await stageIntakeWithTransport(payload,files,applicationId,transport);
 if(status==='RECEIVED')return;
 const {request,onProgress=()=>{}}=transport;
 onProgress('Confirming receipt…');
 const done=await request({action:'finish',applicationId});
 if(done?.ok!==true||done.status!=='RECEIVED')throw Error('INTAKE_INCOMPLETE');
}
