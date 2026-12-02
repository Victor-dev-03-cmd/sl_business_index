// Admin directory query construction. No user credentials or privileged client here.
export const ADMIN_USER_PAGE_SIZE=10;
export const ADMIN_USER_FIELDS="id,full_name,username,role,created_at";
export function userSearchFilter(search){
  const term=String(search??"").trim().slice(0,100);
  if(!term)return null;
  const escaped=term.replace(/[\\%_]/g,m=>"\\"+m);
  const operand='"%'+escaped.replace(/\\/g,"\\\\").replace(/"/g,'\\"')+'%"';
  return ["full_name","username","email"].map(column=>column+".ilike."+operand).join(",");
}
export function userPageRange(page){
  const current=Number.isSafeInteger(page)&&page>0?page:1;
  const from=(current-1)*ADMIN_USER_PAGE_SIZE;
  if(!Number.isSafeInteger(from+ADMIN_USER_PAGE_SIZE-1))return [0,ADMIN_USER_PAGE_SIZE-1];
  return [from,from+ADMIN_USER_PAGE_SIZE-1];
}
