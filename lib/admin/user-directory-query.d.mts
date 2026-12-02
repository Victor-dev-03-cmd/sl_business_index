export const ADMIN_USER_PAGE_SIZE:10;
export const ADMIN_USER_FIELDS:"id,full_name,username,role,created_at";
export function userSearchFilter(search:unknown):string|null;
export function userPageRange(page:number):[number,number];
