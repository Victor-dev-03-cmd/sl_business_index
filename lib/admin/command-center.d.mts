export const DAY_MS:number;
export const ALLOWED_DAYS:number[];
export function dayKey(value:string):string|null;
export function overviewWindow(days:number,now?:number):{start:string;end:string;days:string[]};
export function completeRows<T>(result:{error:unknown;data:T[]|null;count:number|null}):T[]|null;
export function dailyCounts(rows:{created_at:string}[]|null,days:string[]):number[]|null;
export function topGroups<T extends object>(rows:T[]|null,key:keyof T,limit?:number):{name:string;value:number}[]|null;
