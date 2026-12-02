export type IntakeTransportReply={ok:boolean;status:string;applicationId?:string;ownerId?:string;uploaded?:string[]};
export function submitIntakeWithTransport(payload:unknown,files:Record<string,File|null>,applicationId:string,transport:{request:(body:unknown)=>Promise<IntakeTransportReply>;upload:(path:string,file:File,mime:string)=>Promise<void>;onProgress?:(status:string)=>void}):Promise<void>;

export function stageIntakeWithTransport(payload:unknown,files:Record<string,File|null>,applicationId:string,transport:{request:(body:unknown)=>Promise<IntakeTransportReply>;upload:(path:string,file:File,mime:string)=>Promise<void>;onProgress?:(status:string)=>void}):Promise<'UPLOADING'|'RECEIVED'>;
