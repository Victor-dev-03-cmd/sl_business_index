'use client';
import {useState} from 'react';
import type {DemoReport,DemoScenario} from '@/lib/document-ai/registration-workflow.mjs';

const copy={
 en:{title:'Document AI — evidence preview',notice:'Fictional samples only. No files uploaded, AI service contacted or application submitted.',crop:'Cropped BR',correct:'Replacement BR',nic:'Missing NIC',tin:'Required TIN missing',retry:'Try replacement',review:'Ready for human review',correction:'Replacement requested',incomplete:'Evidence incomplete',pending:'Analysis pending',unavailable:'Unavailable',missing:'Missing evidence',capture:'Capture the complete document clearly.',rule:'Document checks need human review.',candidate:'Analysis candidate only.',manual:'Government verification not performed. Admin makes the final decision.'},
 ta:{title:'Document AI — ஆதார முன்னோட்டம்',notice:'கற்பனை மாதிரிகள் மட்டுமே. கோப்புப் பதிவேற்றம், AI சேவை அழைப்பு அல்லது விண்ணப்பச் சமர்ப்பிப்பு இல்லை.',crop:'முழுமையற்ற BR',correct:'மாற்று BR',nic:'NIC இல்லை',tin:'தேவையான TIN இல்லை',retry:'மாற்று மாதிரியைச் சோதிக்க',review:'மனித மீளாய்வுக்குத் தயார்',correction:'மாற்று ஆவணம் தேவை',incomplete:'ஆதாரம் முழுமையில்லை',pending:'பகுப்பாய்வு நிலுவை',unavailable:'கிடைக்கவில்லை',missing:'தேவையான ஆதாரம்',capture:'முழு ஆவணத்தையும் தெளிவாகப் படம் எடுக்கவும்.',rule:'ஆவணச் சரிபார்ப்புகளுக்கு மனித மீளாய்வு தேவை.',candidate:'பகுப்பாய்வு முடிவு மட்டுமே.',manual:'அரசு சரிபார்ப்பு செய்யப்படவில்லை. இறுதி முடிவு நிர்வாகியிடம்.'},
 si:{title:'Document AI — සාක්ෂි පෙරදසුන',notice:'ආදර්ශ දත්ත පමණි. ගොනු උඩුගත කිරීමක්, AI සේවා ඇමතුමක් හෝ අයදුම්පතක් යොමු කිරීමක් සිදු නොවේ.',crop:'අසම්පූර්ණ BR',correct:'ප්‍රතිස්ථාපන BR',nic:'NIC නොමැත',tin:'අවශ්‍ය TIN නොමැත',retry:'ප්‍රතිස්ථාපන ආදර්ශය බලන්න',review:'මානව සමාලෝචනයට සූදානම්',correction:'නව ලේඛනයක් අවශ්‍යයි',incomplete:'සාක්ෂි අසම්පූර්ණයි',pending:'විශ්ලේෂණය අපේක්ෂිතයි',unavailable:'ලබාගත නොහැක',missing:'අවශ්‍ය සාක්ෂි',capture:'සම්පූර්ණ ලේඛනය පැහැදිලිව ඡායාරූපගත කරන්න.',rule:'ලේඛන පරීක්ෂාවට මානව සමාලෝචනය අවශ්‍යයි.',candidate:'විශ්ලේෂණ ප්‍රතිඵලයක් පමණි.',manual:'රජයේ සත්‍යාපනය සිදු කර නැත. අවසාන තීරණය පරිපාලක සතුය.'}
} as const;
export default function DocumentAiPreview({lang,reports}:{lang:keyof typeof copy;reports:Record<DemoScenario,DemoReport>}){
 const [scenario,setScenario]=useState<DemoScenario>('CROPPED');
 const t=copy[lang],r=reports[scenario];
 const statuses:Record<string,string>={CORRECTION_REQUIRED:t.correction,MANUAL_REVIEW_READY:t.review,EVIDENCE_INCOMPLETE:t.incomplete,ANALYSIS_PENDING:t.pending};
 const feedback:Record<string,string>={CAPTURE_QUALITY:t.capture,RULE_REVIEW_REQUIRED:t.rule,ANALYSIS_CANDIDATE_ONLY:t.candidate};
 const options:[DemoScenario,string][]=[['CROPPED',t.crop],['CORRECTED',t.correct],['MISSING_NIC',t.nic],['REQUIRED_TIN',t.tin]];
 return <section aria-label={t.title} className="space-y-4 rounded-xl border border-neutral-200 bg-neutral-50 p-4 sm:p-5">
 <h3 className="font-semibold text-neutral-900">{t.title}</h3>
 <p className="text-xs leading-relaxed text-neutral-600">{t.notice}</p>
 <div className="grid grid-cols-2 gap-2">{options.map(([id,label])=><button key={id} type="button" aria-pressed={scenario===id} onClick={()=>setScenario(id)} className={'rounded-lg border p-3 text-left text-sm focus-visible:outline focus-visible:outline-2 '+(scenario===id?'border-orange-600 bg-orange-50':'border-neutral-300 bg-white')}>{label}</button>)}</div>
 <div className="space-y-3 rounded-lg border border-neutral-200 bg-white p-4" aria-live="polite">
 <p className="font-medium text-neutral-900">{statuses[r.status]??t.unavailable}</p>
 {r.documents.map(d=><div key={d.family} className="border-t pt-3 text-sm"><strong>{d.family}</strong><p className="mt-1 text-neutral-600">{feedback[d.feedback]??t.rule}</p></div>)}
 {r.missing_families.length>0&&<p className="text-sm">{t.missing}: {r.missing_families.join(', ')}</p>}
 {r.status==='CORRECTION_REQUIRED'&&<button type="button" onClick={()=>setScenario('CORRECTED')} className="rounded-lg bg-neutral-900 px-4 py-2 text-sm text-white">{t.retry}</button>}
 <p className="border-t pt-3 text-xs text-neutral-600">{t.manual}</p>
 </div></section>;
}
