import type { Metadata } from 'next';
import Wizard from './Wizard';
import {registrationDemo} from '@/lib/document-ai/registration-workflow.mjs';
export const metadata: Metadata = { title: 'Business onboarding V2 — design preview', robots: { index: false, follow: false } };
export default function Page() {
 const reports={CROPPED:registrationDemo('CROPPED'),CORRECTED:registrationDemo('CORRECTED'),MISSING_NIC:registrationDemo('MISSING_NIC'),REQUIRED_TIN:registrationDemo('REQUIRED_TIN')};
 return <Wizard documentAiReports={reports}/>;
}
