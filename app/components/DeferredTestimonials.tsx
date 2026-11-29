'use client';
import {useEffect,useRef,useState} from 'react';
import dynamic from 'next/dynamic';
const Testimonials=dynamic(()=>import('./Testimonials'),{ssr:false});
export default function DeferredTestimonials(){
 const root=useRef<HTMLDivElement>(null);
 const [ready,setReady]=useState(false);
 useEffect(()=>{
  const node=root.current;
  if(!node)return;
  if(typeof IntersectionObserver==='undefined'){setReady(true);return;}
  const observer=new IntersectionObserver(entries=>{
   if(entries.some(entry=>entry.isIntersecting)){setReady(true);observer.disconnect();}
  },{rootMargin:'600px 0px'});
  observer.observe(node);
  return()=>observer.disconnect();
 },[]);
 return <div ref={root} data-slbi-deferred-testimonials>{ready?<Testimonials/>:<div aria-hidden="true" className="h-px"/>}</div>;
}
