// Official reference directory only. No network requests, credentials or scraping.
export const OFFICIAL_SOURCES=[
 {id:'drc',name:'DRC / eROC',url:'https://eroc.drc.gov.lk/',scope:'incorporated_company',mode:'manual_registry'},
 {id:'western',name:'Western Province Business Names Registrar',url:'https://bnr.wp.gov.lk/sin/?lang=en&page_id=2628',scope:'provincial_business',mode:'manual_authority'},
 {id:'central',name:'Central Province Business Names Registrar',url:'https://tourism.cp.gov.lk/si/tourism-business-registration',scope:'provincial_business',mode:'manual_authority'},
 {id:'other_province',name:'Relevant provincial registrar / issuing authority',url:null,scope:'provincial_business',mode:'manual_authority'},
 {id:'drp',name:'Department for Registration of Persons',url:'https://drp.gov.lk/en/nicverification.php',scope:'identity',mode:'institutional_permission_required'}
] as const;
export type SourceId=typeof OFFICIAL_SOURCES[number]['id'];
export function sourceOptions(scope:'incorporated_company'|'provincial_business'|'identity'){return OFFICIAL_SOURCES.filter(s=>s.scope===scope);}
export function externalLookupEnabled(){return false as const;}
