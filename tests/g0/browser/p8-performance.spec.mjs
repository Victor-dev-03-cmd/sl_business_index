import {test,expect} from '@playwright/test';

test.beforeEach(async({page})=>{
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.hostname==='127.0.0.1')return route.continue();
  // No real provider, analytics, email or customer traffic.
  return route.abort();
 });
 await page.addInitScript(()=>{
  window.__p8={lcp:null,cls:null,maxInteraction:null};
  if(!('PerformanceObserver' in window))return;
  const observe=(type,callback)=>{try{new PerformanceObserver(list=>list.getEntries().forEach(callback)).observe({type,buffered:true});}catch{}};
  observe('largest-contentful-paint',e=>window.__p8.lcp=e.startTime);
  if(PerformanceObserver.supportedEntryTypes?.includes('layout-shift'))window.__p8.cls=0;
  observe('layout-shift',e=>{if(!e.hadRecentInput)window.__p8.cls=(window.__p8.cls??0)+e.value});
  observe('event',e=>{if(e.interactionId)window.__p8.maxInteraction=Math.max(window.__p8.maxInteraction??0,e.duration)});
 });
});

test('P8 public navigation and cold/warm browser measurements',async({page,browserName},testInfo)=>{
 const samples=[];
 for(const phase of ['cold-context','warm-reload']){
  const response=phase==='cold-context'?await page.goto('/about',{waitUntil:'load'}):await page.reload({waitUntil:'load'});
  expect(response?.status()).toBe(200);
  await expect(page.locator('main[data-slbi-info-page="about"]:visible')).toBeVisible();
  await page.waitForTimeout(800);
  samples.push(await page.evaluate(phase=>{
   const n=performance.getEntriesByType('navigation')[0];
   const assets=performance.getEntriesByType('resource').filter(x=>x.name.startsWith(location.origin));
   return {phase,ttfb:n.responseStart,domContentLoaded:n.domContentLoadedEventEnd,load:n.loadEventEnd,transferBytes:assets.reduce((s,x)=>s+x.transferSize,0),...window.__p8};
  },phase));
 }
 const mobile=testInfo.project.name!=='desktop-chromium';
 const dock=page.locator('[data-slbi-viewport-dock="true"]');
 if(mobile){
  await expect(dock).toBeVisible();
  const initial=await dock.boundingBox();
  await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
  await expect(dock).toBeVisible();
  const after=await dock.boundingBox();
  expect(Math.abs(initial.y-after.y)).toBeLessThan(3);
  await dock.getByRole('link',{name:'Categories'}).click();
  await expect(page).toHaveURL(/\/category(?:\?|$)/);
 }else await expect(dock).toBeHidden();
 console.log('P8_BROWSER_METRICS '+JSON.stringify({project:testInfo.project.name,browserName,samples}));
 await testInfo.attach('p8-browser-metrics',{body:JSON.stringify(samples,null,2),contentType:'application/json'});
});

test('P8 slow network guest protected redirects',async({page,browserName},testInfo)=>{
 if(browserName==='chromium'){
  const session=await page.context().newCDPSession(page);
  await session.send('Network.enable');
  await session.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:187500,uploadThroughput:93750});
 }else{
  await page.route('http://127.0.0.1:3098/**',async route=>{await new Promise(r=>setTimeout(r,150));await route.continue()});
 }
 for(const path of ['/vendor/dashboard','/admin/dashboard']){
  await page.goto(path,{waitUntil:'domcontentloaded',timeout:45000});
  await expect(page).toHaveURL(/\/login(?:\?|$)/,{timeout:15000});
 }
 console.log('P8_NETWORK '+JSON.stringify({project:testInfo.project.name,profile:browserName==='chromium'?'CDP 150ms / 1.5Mbps down / 0.75Mbps up':'WebKit request-delay only; not bandwidth throttled'}));
});
