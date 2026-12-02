import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('Fast route transitions give same-tap feedback for link and router.push, without trapping taps',()=>{
  const root=read('app/RootClientLayout.tsx');
  const indicator=read('app/components/RouteNavigationFeedback.tsx');
  const dock=read('app/components/MobilePublicDock.tsx');
  const home=read('app/HomePageClient.tsx');
  const hero=read('app/components/HeroSearch.tsx');
  assert.match(root,/<RouteNavigationFeedback\s*\/>/);
  assert.match(indicator,/document.addEventListener\('click',handleClick,true\)/);
  assert.match(indicator,/data-slbi-route-feedback="true"/);
  assert.match(indicator,/Opening page…/);
  assert.match(indicator,/pointer-events-none/);
  assert.match(indicator,/usePathname\(\)/);
  assert.match(indicator,/url\.pathname===window\.location\.pathname/);
  assert.match(indicator,/setOpening\(false\)/);
  assert.match(indicator,/window.setTimeout\(clear,9000\)/);
  assert.match(indicator,/window.addEventListener\('slbi:navigation-start',onProgrammaticNavigation\)/);
  assert.match(hero,/window.dispatchEvent\(new Event\("slbi:navigation-start"\)\)/);
  assert.match(home,/window.dispatchEvent\(new Event\("slbi:navigation-start"\)\)/);
  assert.match(dock,/SmartPrefetchLink/);
  assert.match(dock,/prefetch:false/);
  assert.match(home,/<SmartPrefetchLink/);
  assert.match(read('app/MobileHomeExperience.tsx'),/<SmartPrefetchLink/);
  assert.match(dock,/'\/business\/'\+encodeURIComponent/);
  assert.doesNotMatch(dock,/window.location.assign/);
});

test('Streaming route-level skeleton exists before Supabase business metadata finishes',()=>{
  const rootLoading=read('app/loading.tsx');
  const businessLoading=read('app/business/[slug]/loading.tsx');
  assert.match(rootLoading,/role="status"/);
  assert.match(rootLoading,/Loading page content…/);
  assert.match(businessLoading,/data-slbi-business-route-skeleton="true"/);
  assert.match(businessLoading,/Opening business profile/);
  assert.doesNotMatch(businessLoading,/supabase|fetch\(/);
  const businessPage=read('app/business/[slug]/page.tsx');
  assert.match(businessPage,/import \{cache\} from 'react'/);
  assert.match(businessPage,/const getBusinessDetails=cache\(/);
  assert.match(businessPage,/generateMetadata/);
});

test('Business profile map is loaded only as location area approaches viewport',()=>{
  const page=read('app/business/[slug]/BusinessDetailsClient.tsx');
  const map=read('app/business/[slug]/DeferredBusinessMap.tsx');
  assert.match(page,/<DeferredBusinessMap lat=\{lat\} lng=\{lng\} business=\{business\}/);
  assert.match(map,/IntersectionObserver/);
  assert.match(map,/rootMargin:"200px 0px"/);
  assert.match(map,/if\(!node\)return/);
  assert.match(map,/observer.disconnect\(\)/);
  assert.match(map,/inView\s*\n?\s*\?<LeafletMap/);
  assert.match(map,/dynamic\(\(\)=>import\("@\/components\/LeafletMap"\)/);
  assert.doesNotMatch(page,/import\("@\/components\/LeafletMap"\)/);
  assert.match(page,/isApprovedVerifiedBusiness\(business\)/);
});

test('Mobile Home removes invisible desktop component trees without SSR hydration mismatch',()=>{
  const home=read('app/HomePageClient.tsx');
  assert.match(home,/useState\(true\)/);
  assert.match(home,/window.matchMedia\('\(min-width: 640px\)'\)/);
  assert.match(home,/setRenderDesktopSections\(media.matches\)/);
  assert.match(home,/media.removeEventListener\?\.\('change',update\)/);
  assert.match(home,/\{renderDesktopSections&&<>/);
  assert.match(home,/if\(!renderDesktopSections\)return/);
  assert.match(home,/\[renderDesktopSections, categoriesLoading/);
  assert.match(home,/\[renderDesktopSections, featuredLoading/);
  assert.match(home,/<MobileHomeExperience/);
});

test('Only a brief cold-open logo, and search suggestions use touch and keyboard click',()=>{
  const loader=read('app/components/LoadingProvider.tsx');
  const hero=read('app/components/HeroSearch.tsx');
  assert.match(loader,/setShowIntro\(false\), 160/);
  assert.doesNotMatch(loader,/setShowIntro\(false\), 1000/);
  assert.match(hero,/onClick=\{\(\)\s*=>\s*handleCategoryClick\(cat.name\)\}/);
  assert.match(hero,/onClick=\{\(\)\s*=>\s*\{\s*window.dispatchEvent\(/);
  assert.doesNotMatch(hero,/onMouseDown=\{\(\)=>router.push/);
});

test('P2 bounded prefetch respects network and route boundaries',async()=>{
 const {canPrefetch,eligiblePublicRoute,createPrefetchBudget}=await import('../lib/navigation/prefetch-policy.ts');
 assert.equal(canPrefetch({saveData:true}),false);
 for(const effectiveType of ['slow-2g','2g','3g'])assert.equal(canPrefetch({effectiveType}),false);
 assert.equal(canPrefetch({downlink:1}),false);
 assert.equal(canPrefetch({},false),false);
 assert.equal(canPrefetch({},true,false),false);
 assert.equal(canPrefetch({effectiveType:'4g',downlink:5}),true);
 for(const href of ['/admin/dashboard','/vendor/dashboard','/register-business','/nearby','/login','//evil.test','/business/a?preview=1','/business/../admin'])assert.equal(eligiblePublicRoute(href),false);
 const reserve=createPrefetchBudget();
 assert.equal(reserve('/business/a',0),true);
 assert.equal(reserve('/business/a',1),false);
 for(const href of ['/business/b','/category','/about'])assert.equal(reserve(href,1),true);
 assert.equal(reserve('/business/c',2),false);
 assert.equal(reserve('/business/c',30001),true);
 assert.equal(reserve('/business/a',30001),false);
 assert.equal(reserve('/business/a',60001),true);
 const link=read('app/components/SmartPrefetchLink.tsx');
 assert.match(link,/prefetch=\{false\}/);
 assert.match(link,/observer.disconnect\(\)/);
 assert.match(link,/canPrefetch\(net,navigator.onLine,document.visibilityState/);
});

test('P3 shared cache contains only anonymous category data',()=>{
 const source=read('lib/discovery/public-cache.ts');
 assert.match(source,/unstable_cache/);
 assert.match(source,/persistSession:false/);
 assert.doesNotMatch(source,/cookies\(|SERVICE_ROLE|createServerClient/);
 assert.match(source,/revalidate:120/);
 assert.match(source,/\.eq\('businesses.status','approved'\)/);
 assert.match(read('app/page.tsx'),/queryFn:getPublicCategories/);
 assert.match(read('app/HomePageClient.tsx'),/useQuery\(publicCategoryQuery\)/);
 assert.match(read('app/components/Navbar.tsx'),/useQuery\(publicCategoryQuery\)/);
 assert.match(read('app/api/public/categories/route.ts'),/createCategoryApi\(getPublicCategories\)/);
 assert.match(read('lib/discovery/category-http.ts'),/503/);
 assert.doesNotMatch(read('app/business/[slug]/page.tsx'),/unstable_cache/);
});

test('P4 request-scoped business embedding preserves slug precedence and no persistent private cache',()=>{
 const page=read('app/business/[slug]/page.tsx');
 assert.match(page,/const getBusinessDetails=cache\(/);
 assert.match(page,/business_profile_content\(services,gallery_paths\)/);
 assert.match(page,/isUUID\?query\.or/);
 assert.match(page,/find\(item=>item.slug===slugOrId\)/);
 assert.doesNotMatch(page,/\.select\('\*'\)|unstable_cache|\.from\('business_profile_content'\)/);
 assert.match(page,/isPublicApprovedBusiness\(business\)/);
 assert.match(read('app/category/[slug]/page.tsx'),/const getCategory=cache\(/);
 assert.match(read('app/components/MobilePublicDock.tsx'),/\[profileResult,ownedResult\]=await Promise.all/);
});
test('P4 notification list is demand-loaded and stale account responses are rejected',()=>{
 const bell=read('app/components/NotificationBell.tsx');
 assert.match(bell,/void load\(false\)/);
 assert.match(bell,/full\?supabase.from\('notifications'\)/);
 assert.match(bell,/void load\(true\)/);
 assert.match(bell,/currentUid.current===uid&&generation.current===epoch&&request.current===version/);
 assert.match(bell,/\.eq\('user_id',uid\)/);
});

test('P5 Hono public endpoint preserves success, failure and isolation',async()=>{
 const {createCategoryApi}=await import('../lib/discovery/category-http.ts');
 const snapshot={rows:[{id:'fixture',name:'Dining'}],fetchedAt:123};
 const app=createCategoryApi(async()=>snapshot);
 const response=await app.request('/api/public/categories');
 assert.equal(response.status,200);
 assert.equal(response.headers.get('cache-control'),'no-store');
 assert.deepEqual(await response.json(),snapshot);
 for(const path of ['/api/admin','/api/vendor','/api/auth/session-status'])assert.equal((await app.request(path)).status,404);
 assert.equal((await app.request('/api/public/categories',{method:'POST'})).status,404);
 const failed=await createCategoryApi(async()=>{throw Error('private fixture')}).request('/api/public/categories');
 assert.equal(failed.status,503);
 assert.equal(failed.headers.get('cache-control'),'no-store');
 assert.deepEqual(await failed.json(),{error:'Categories unavailable'});
});

test('P6 defers below-fold testimonials, report modal and non-Latin font preload',()=>{
 const home=read('app/HomePageClient.tsx');
 assert.match(home,/renderMobileSections&&<MobileHomeExperience/);
 assert.match(home,/setRenderMobileSections\(!media.matches\)/);
 assert.match(home,/<DeferredTestimonials\s*\/>/);
 const deferred=read('app/components/DeferredTestimonials.tsx');
 assert.match(deferred,/dynamic\(\(\)=>import\('\.\/Testimonials'\)/);
 assert.match(deferred,/IntersectionObserver/);
 assert.match(deferred,/ready\?<Testimonials/);
 const layout=read('app/layout.tsx');
 assert.match(layout,/Noto_Sans_Tamil\([^\n]*preload: false/);
 assert.match(layout,/Noto_Sans_Sinhala\([^\n]*preload: false/);
 const business=read('app/business/[slug]/BusinessDetailsClient.tsx');
 assert.match(business,/showReportModal&&<ReportModal/);
 assert.match(business,/loading="lazy" quality=\{65\} sizes=\{bentoSize/);
});

test('P7 protected dashboard requests are account-scoped and demand-driven',()=>{
 const overview=read('app/admin/dashboard/page.tsx');
 assert.match(overview,/queryKey:\["admin-command-center",uid,account\?\.role,days\]/);
 assert.match(overview,/enabled:staff&&!management/);
 assert.match(overview,/dynamic\(\(\)=>import\("\.\/LegacyBusinessManagement"\)/);
 assert.match(overview,/if\(management\)return/);
 const admin=read('app/admin/dashboard/LegacyBusinessManagement.tsx');
 assert.match(admin,/queryKey: \["admin-businesses", uid, filter\]/);
 assert.match(admin,/queryKey: \["admin-featured-ids", uid\]/);
 assert.match(admin,/queryKey: \["admin-stats", uid\]/);
 assert.equal((admin.match(/enabled: staff/g)||[]).length,3);
 assert.match(admin,/\[all,pending,verifications\]=await Promise.all/);
 for(const path of ['app/admin/layout.tsx','app/vendor/layout.tsx']){
  const layout=read(path);
  assert.match(layout,/href=\{item.href\} prefetch=\{false\}/);
  assert.match(layout,/key=\{user\?\.id\|\|'guest'\}/);
 }
 const billing=read('app/vendor/billing/page.tsx');
 assert.match(billing,/\[planRes, subRes, ownedRes, requestRes, settingsRes\] = await Promise.all/);
 assert.match(billing,/\.eq\('user_id',user.id\)/);
});
