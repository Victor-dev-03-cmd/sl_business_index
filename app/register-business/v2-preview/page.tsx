import type { Metadata } from 'next';
import Wizard from './Wizard';
export const metadata: Metadata = { title: 'Business onboarding V2 — design preview', robots: { index: false, follow: false } };
export default function Page() { return <Wizard />; }
