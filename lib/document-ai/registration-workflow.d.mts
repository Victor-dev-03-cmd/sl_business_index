export type DemoScenario='CROPPED'|'CORRECTED'|'MISSING_NIC'|'REQUIRED_TIN';
export type DemoReport={status:string;documents:{family:string;status:string;feedback:string}[];missing_families:string[];provider_dispatch:false;real_data_allowed:false;official_verification:'NOT_CHECKED';recommended_action:'MANUAL_REVIEW'};
export function registrationDemo(scenario:DemoScenario):DemoReport;
