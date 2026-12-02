import type { Metadata } from 'next';
import Wizard from './Wizard';
import './registration-theme.css';
import {registrationDemo} from '@/lib/document-ai/registration-workflow.mjs';
export const dynamic='force-dynamic';
export const metadata: Metadata = { title: 'Business registration V2', robots: { index: false, follow: false } };
export default function Page() {
 const reports={CROPPED:registrationDemo('CROPPED'),CORRECTED:registrationDemo('CORRECTED'),MISSING_NIC:registrationDemo('MISSING_NIC'),REQUIRED_TIN:registrationDemo('REQUIRED_TIN')};
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Colombo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 return <Wizard documentAiReports={reports} intakeEnabled={process.env.SLBI_BR_V2_PRIVATE_INTAKE_ENABLED==='true'} tinRequired={today>='2027-04-01'}/>;
}
