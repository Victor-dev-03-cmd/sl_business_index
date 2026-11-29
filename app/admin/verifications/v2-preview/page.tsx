import type {Metadata} from 'next';import VerificationPreview from './VerificationPreview';
export const metadata:Metadata={title:'Verification workspace — sample only',robots:{index:false,follow:false}};
export default function Page(){return <VerificationPreview/>;}
