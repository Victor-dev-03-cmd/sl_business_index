// Isolated server-side contract. No production connection or default transport.
import {randomUUID} from 'node:crypto';
const QUERY='SELECT dia01_private.reserve_probe($1::uuid,$2::integer,$3::integer) AS reserved';
export function createSyntheticReservation(query,attemptId=randomUUID()){
  if(typeof query!=='function'||typeof attemptId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(attemptId))throw new Error('Invalid reservation configuration');
  let used=false;
  return async ({maxDailyRequests,maxMonthlyUsd,maxOutputTokens}={})=>{
    if(used)return false;
    used=true;
    if(!Number.isInteger(maxDailyRequests)||maxDailyRequests<1||maxDailyRequests>100||!Number.isInteger(maxMonthlyUsd)||maxMonthlyUsd<1||maxMonthlyUsd>10||maxOutputTokens!==256)return false;
    try{
      const r=await query(QUERY,[attemptId,maxDailyRequests,maxMonthlyUsd]);
      return Array.isArray(r?.rows)&&r.rows.length===1&&r.rows[0]?.reserved===true;
    }catch{return false;}
  };
}
