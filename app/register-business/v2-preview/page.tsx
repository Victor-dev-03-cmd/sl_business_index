import type { Metadata } from 'next';
import Wizard from './Wizard';
import {liveScanConfig} from '@/lib/document-ai/live-image-scan.mjs';
import './registration-theme.css';
export const dynamic='force-dynamic';
export const metadata: Metadata = { title: 'Business registration V2', robots: { index: false, follow: false } };
export default function Page() {
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Colombo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 return <Wizard intakeEnabled={process.env.SLBI_BR_V2_PRIVATE_INTAKE_ENABLED==='true'} liveScan={liveScanConfig(process.env).ready&&!!process.env.SLBI_DOCUMENT_AI_LIVE_DATABASE_URL} tinRequired={today>='2027-04-01'}/>;
}
