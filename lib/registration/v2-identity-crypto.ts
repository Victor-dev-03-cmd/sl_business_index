// Isolated server-only cryptographic primitive. No production key provisioning or storage.
import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
import {MAX_EVIDENCE_BYTES} from './v2-evidence.ts';
export type SecretPurpose='br_number'|'nic_number'|'tin_number'|'document';
export type SecretContext=Readonly<{ownerId:string;draftId:string;recordId:string;purpose:SecretPurpose}>;
export type Key=Readonly<{id:string;bytes:Uint8Array}>;
export type Envelope=Readonly<{version:1;keyId:string;iv:Uint8Array;ciphertext:Uint8Array;tag:Uint8Array}>;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function aad(c:SecretContext,keyId:string){
 if(!uuid.test(c.ownerId)||!uuid.test(c.draftId)||!uuid.test(c.recordId)||!['br_number','nic_number','tin_number','document'].includes(c.purpose)||!(/^[A-Za-z0-9_-]{1,64}$/).test(keyId))throw Error('invalid_secret_context');
 return Buffer.from(JSON.stringify(['slbi-br-v2',1,keyId,c.ownerId,c.draftId,c.recordId,c.purpose]),'utf8');
}
function assertKey(k:Key){if(!(k.bytes instanceof Uint8Array)||k.bytes.length!==32)throw Error('invalid_key');}
function limit(c:SecretContext){return c.purpose==='document'?MAX_EVIDENCE_BYTES:512;}
export function encryptSecret(c:SecretContext,k:Key,plaintext:Uint8Array):Envelope{
 assertKey(k);const binding=aad(c,k.id);
 if(!(plaintext instanceof Uint8Array)||plaintext.length<1||plaintext.length>limit(c))throw Error('invalid_secret_size');
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',k.bytes,iv,{authTagLength:16});
 cipher.setAAD(binding);
 const ciphertext=Buffer.concat([cipher.update(plaintext),cipher.final()]);
 return {version:1,keyId:k.id,iv,ciphertext,tag:cipher.getAuthTag()};
}
export function decryptSecret(c:SecretContext,k:Key,e:Envelope):Buffer{
 try{
  assertKey(k);
  if(e.version!==1||e.keyId!==k.id||!(e.iv instanceof Uint8Array)||e.iv.length!==12||!(e.tag instanceof Uint8Array)||e.tag.length!==16||!(e.ciphertext instanceof Uint8Array)||e.ciphertext.length<1||e.ciphertext.length>limit(c))throw Error('invalid_envelope');
  const decipher=createDecipheriv('aes-256-gcm',k.bytes,e.iv,{authTagLength:16});
  decipher.setAAD(aad(c,k.id));decipher.setAuthTag(e.tag);
  return Buffer.concat([decipher.update(e.ciphertext),decipher.final()]);
 }catch{throw Error('secret_unavailable');}
}
// Use only in authorized private UI; never publish even a masked identity number.
export function maskIdentifier(value:string):string{
 if(typeof value!=='string'||!value.trim())return '••••';
 const normalized=value.trim();
 const tail=normalized.slice(-4);
 return normalized.length>4&&/^[A-Za-z0-9]{4}$/.test(tail)?'••••'+tail:'••••';
}
