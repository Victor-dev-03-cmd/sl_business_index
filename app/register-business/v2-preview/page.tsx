import type { Metadata } from 'next';
import Wizard from './Wizard';
import './registration-theme.css';
export const dynamic='force-dynamic';
export const metadata: Metadata = { title: 'Business registration V2', robots: { index: false, follow: false } };
export default function Page() {
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Colombo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 return <Wizard intakeEnabled={process.env.SLBI_BR_V2_PRIVATE_INTAKE_ENABLED==='true'} tinRequired={today>='2027-04-01'}/>;
}
