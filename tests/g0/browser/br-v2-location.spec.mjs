// All GPS coordinates are synthetic; external network requests are blocked.
import {test,expect} from '@playwright/test';
test.beforeEach(async({page,context})=>{
 const now=Math.floor(Date.now()/1000),id='00000000-0000-4000-8000-000000000012';
 const token=[Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url'),Buffer.from(JSON.stringify({sub:id,role:'authenticated',aud:'authenticated',exp:now+3600,iat:now,iss:'http://127.0.0.1:3097/auth/v1'})).toString('base64url'),'synthetic-fixture-signature'].join('.');
 const user={id,aud:'authenticated',role:'authenticated',email:'qa@example.invalid',app_metadata:{provider:'email'},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};
 const session={access_token:token,refresh_token:'synthetic-refresh',token_type:'bearer',expires_at:now+3600,expires_in:3600,user};
 await context.addCookies([{name:'sb-127-auth-token',value:'base64-'+Buffer.from(JSON.stringify(session)).toString('base64url'),url:'http://127.0.0.1:3098'}]);
 await page.route('**/*',async route=>{
  const url=route.request().url();
  if(url.startsWith('http://127.0.0.1:3097/rest/v1/categories?')){
   await route.fulfill({status:route.request().method()==='OPTIONS'?204:200,contentType:'application/json',headers:{'access-control-allow-origin':'http://127.0.0.1:3098','access-control-allow-headers':'authorization,apikey,x-client-info,accept-profile,content-profile,content-type,prefer,x-supabase-api-version','access-control-allow-methods':'GET, OPTIONS'},body:route.request().method()==='OPTIONS'?'':JSON.stringify([{id:'00000000-0000-4000-8000-000000000099',name:'Professional services',icon:null,parent_id:null}])});return;
  }
  if(url.startsWith('http://127.0.0.1:3098/')||url.startsWith('data:')||url.startsWith('blob:')) await route.continue();
  else await route.abort('blockedbyclient');
 });
});
async function locationStep(page){
 await page.goto('/register-business/v2-preview',{waitUntil:'domcontentloaded'});
 await expect(page).toHaveURL(/\/register-business\/v2-preview$/);
 const next=page.getByRole('button',{name:'Continue',exact:true});
 await expect(next).toBeVisible();
 await next.click();
 await page.getByLabel('Business name *',{exact:true}).fill('Example Business');
 await page.getByRole('button',{name:'Business category',exact:true}).click();
 await page.getByRole('option',{name:'Professional services',exact:true}).click();
 await next.click();
 await expect(page.getByRole('heading',{name:'Business location',exact:true})).toBeVisible();
 return next;
}
test('online and home privacy: no map, acknowledgement gates continuation',async({page})=>{
 const next=await locationStep(page);
 await page.getByRole('button',{name:'Online only',exact:true}).click();
 await expect(next).toBeDisabled();
 await expect(page.getByRole('button',{name:'Open interactive map',exact:true})).toHaveCount(0);
 await page.getByRole('checkbox',{name:'I confirm this business operates online only.'}).check();
 await expect(next).toBeEnabled();
 await page.getByRole('button',{name:'Home based',exact:true}).click();
 await expect(next).toBeDisabled();
 await page.getByLabel('Province',{exact:true}).selectOption('Northern');
 await page.getByLabel('District',{exact:true}).selectOption('Jaffna');
 await page.getByLabel('Sample town / village',{exact:true}).fill('Example Town');
 await page.getByRole('checkbox',{name:'I understand that only a broad area may be published after approval.'}).check();
 await expect(next).toBeEnabled();
 await expect(page.getByRole('button',{name:'Open interactive map',exact:true})).toHaveCount(0);
 await expect(page.getByText('Sample public location (not published)',{exact:true})).toBeVisible();
});
test('physical GPS opt-in, address confirmation and consent reset',async({page})=>{
 await page.addInitScript(()=>{
  window.__brGpsCalls=0;
  Object.defineProperty(navigator,'geolocation',{configurable:true,value:{
   getCurrentPosition:(ok)=>{window.__brGpsCalls++;setTimeout(()=>ok({coords:{latitude:9.66,longitude:80.01,accuracy:25},timestamp:Date.now()}),20);},
   watchPosition:()=>1,clearWatch:()=>{}
  }});
 });
 const next=await locationStep(page);
 await page.getByLabel('Province',{exact:true}).selectOption('Northern');
 await page.getByLabel('District',{exact:true}).selectOption('Jaffna');
 await page.getByLabel('Town / village / city',{exact:true}).fill('Jaffna');
 await page.getByLabel('Sample physical address',{exact:true}).fill('Example Shop, Main Road, Jaffna');
 await expect(next).toBeDisabled();
 expect(await page.evaluate(()=>window.__brGpsCalls)).toBe(0);
 await page.getByRole('button',{name:'Open interactive map',exact:true}).click();
 await page.getByRole('button',{name:'Use device GPS',exact:true}).click();
 await expect(page.getByText(/9\.660000, 80\.010000/)).toBeVisible();
 await page.getByRole('button',{name:'Confirm sample pin',exact:true}).click();
 await expect(next).toBeDisabled();
 await page.getByRole('checkbox',{name:'I agree that this sample business address and pin would be public after approval.'}).check();
 await expect(next).toBeEnabled();
 await page.getByLabel('Sample physical address',{exact:true}).fill('Example Shop, New Road, Jaffna');
 await expect(next).toBeDisabled();
 await expect(page.getByRole('checkbox',{name:'I agree that this sample business address and pin would be public after approval.'})).toHaveCount(0);
});
test('denied GPS leaves manual map selectable',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition:(_ok,err)=>setTimeout(()=>err({code:1,message:'denied'}),20)}}));
 const next=await locationStep(page);
 await page.getByRole('button',{name:'Open interactive map',exact:true}).click();
 await page.getByRole('button',{name:'Use device GPS',exact:true}).click();
 await expect(page.getByText('Location unavailable or inaccurate. Select a pin manually.',{exact:true})).toBeVisible();
 const map=page.locator('.leaflet-container');
 await expect(map).toBeVisible();
 const bounds=await map.boundingBox();
 if(!bounds)throw new Error('Map has no visible bounds');
 await map.click({position:{x:Math.round(bounds.width/2),y:Math.round(bounds.height/2)}});
 await expect(page.getByText('Confirm the selected pin',{exact:true})).toBeVisible();
 await expect(next).toBeDisabled();
});
test('branch plan limits and downgrade preserves samples',async({page})=>{
 const next=await locationStep(page);
 await page.getByRole('button',{name:'Online only',exact:true}).click();
 await page.getByRole('checkbox',{name:'I confirm this business operates online only.'}).check();
 await next.click();
 await page.getByLabel('Owner / contact name *',{exact:true}).fill('Example Person');
 await page.getByLabel('Contact number *',{exact:true}).fill('0770000000');
 await page.getByLabel('Business email *',{exact:true}).fill('business@example.invalid');
 await expect(page.getByLabel('Business email *',{exact:true})).toHaveValue('business@example.invalid');
 await page.getByLabel('Business email *',{exact:true}).blur();
 await next.click();
 await expect(page.getByRole('heading',{name:'Choose your plan',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Plus.*LKR/}).click();
 const add=page.getByRole('button',{name:'Add sample branch',exact:true});
 await expect(add).toBeVisible();
 for(let i=0;i<3;i++)await add.click();
 await expect(page.getByRole('button',{name:'Selected plan limit reached',exact:true})).toBeDisabled();
 await page.getByRole('button',{name:/Basic.*LKR/}).click();
 await expect(page.getByText('Reduce branches or choose a higher plan. Existing samples are not deleted automatically.',{exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Remove',exact:true})).toHaveCount(3);
});

test('editable wizard, local files, integrated plan and review retain state; no network submission',async({page})=>{
 await page.goto('/register-business/v2-preview',{waitUntil:'domcontentloaded'});
 const next=page.getByRole('button',{name:'Continue',exact:true});
 await expect(page.getByRole('heading',{name:'Choose your plan',exact:true})).toHaveCount(0);
 await next.click();
 await next.click();
 await expect(page.getByRole('alert').filter({hasText:'Complete the required fields to continue.'})).toBeVisible();
 await page.getByLabel('Business name *',{exact:true}).fill('Example Business');
 await page.getByRole('button',{name:'Business category',exact:true}).click();
 await page.getByRole('option',{name:'Professional services',exact:true}).click();
 await page.getByLabel('Business description',{exact:true}).fill('Fictional business details');
 await page.getByLabel('Business logo / profile picture',{exact:true}).setInputFiles({name:'sample.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j1ZsAAAAASUVORK5CYII=','base64')});
 await expect(page.getByText('sample.png',{exact:true})).toBeVisible();
 await next.click();
 await page.getByRole('button',{name:'Online only',exact:true}).click();
 await page.getByRole('checkbox',{name:'I confirm this business operates online only.'}).check();
 await next.click();
 await page.getByLabel('Owner / contact name *',{exact:true}).fill('Example Person');
 await page.getByLabel('Contact number *',{exact:true}).fill('0770000000');
 await page.getByLabel('Business email *',{exact:true}).fill('business@example.invalid');
 await expect(page.getByLabel('Business email *',{exact:true})).toHaveValue('business@example.invalid');
 await page.getByLabel('Business email *',{exact:true}).blur();
 await next.click();
 await expect(page.getByRole('heading',{name:'Choose your plan',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:/Basic Zero.*LKR/})).toHaveAttribute('aria-pressed','true');
 await next.click();
 await expect(page.getByRole('heading',{name:'Required evidence',exact:true})).toBeVisible();
 await page.getByLabel('BR number *',{exact:true}).fill('SAMPLE-ONLY');
 await page.getByLabel('BR certificate *',{exact:true}).setInputFiles({name:'fixture.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg/>')});
 await expect(page.getByText('Choose a supported file within 10 MB.',{exact:true})).toBeVisible();
 await page.getByLabel('BR certificate *',{exact:true}).setInputFiles({name:'sample.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\n% Fictional test file')});
 await expect(page.getByText('sample.pdf',{exact:true})).toBeVisible();
 await next.click();
 await expect(page.getByText('Example Business · Professional services',{exact:true})).toBeVisible();
 await expect(page.getByText(/business@example\.invalid/)).toBeVisible();
 await page.getByRole('button',{name:'Edit',exact:true}).first().click();
 await expect(page.getByLabel('Business name *',{exact:true})).toHaveValue('Example Business');
 await expect(page.getByText('sample.png',{exact:true})).toBeVisible();
 await next.click();
 await expect(page.getByRole('checkbox',{name:'I confirm this business operates online only.'})).toBeChecked();
 await next.click();await next.click();await next.click();
 await expect(page.getByText('sample.pdf',{exact:true})).toBeVisible();
 await next.click();
 await page.getByRole('button',{name:'Finish review',exact:true}).click();
 await expect(page.getByText('Preview complete. No application was submitted.',{exact:true})).toBeVisible();
});
test('individual branch has NIC and optional portrait, never BR evidence',async({page})=>{
 await page.goto('/register-business/v2-preview',{waitUntil:'domcontentloaded'});
 await page.getByRole('button',{name:/Individual \/ freelancer/}).click();
 const next=page.getByRole('button',{name:'Continue',exact:true});
 await next.click();
 await page.getByLabel('Business name *',{exact:true}).fill('Example Individual');
 await page.getByRole('button',{name:'Business category',exact:true}).click();
 await page.getByRole('option',{name:'Professional services',exact:true}).click();
 await next.click();
 await page.getByRole('button',{name:'Online only',exact:true}).click();
 await page.getByRole('checkbox',{name:'I confirm this business operates online only.'}).check();
 await next.click();
 await page.getByLabel('Owner / contact name *',{exact:true}).fill('Example Person');
 await page.getByLabel('Contact number *',{exact:true}).fill('0770000000');
 await page.getByLabel('Business email *',{exact:true}).fill('business@example.invalid');
 await expect(page.getByLabel('Business email *',{exact:true})).toHaveValue('business@example.invalid');
 await page.getByLabel('Business email *',{exact:true}).blur();
 await next.click();await next.click();
 await expect(page.getByLabel('NIC number *',{exact:true})).toBeVisible();
 await expect(page.getByLabel('NIC image *',{exact:true})).toBeVisible();
 await expect(page.getByLabel('Personal photo (optional)',{exact:true})).toBeVisible();
 await expect(page.getByLabel('BR number *',{exact:true})).toHaveCount(0);
});

test('primary registration entry reaches V2 for a new signed-in customer',async({page})=>{
 // Mock only the legacy entry's authenticated reads; existing tests retain their own fixtures.
 const origin='http://127.0.0.1:3097';
 const user={id:'00000000-0000-4000-8000-000000000012',aud:'authenticated',role:'authenticated',email:'qa@example.invalid',app_metadata:{provider:'email'},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};
 await page.route(origin+'/**',async route=>{
  const u=new URL(route.request().url());
  const headers={'access-control-allow-origin':'http://127.0.0.1:3098','access-control-allow-headers':'authorization,apikey,x-client-info,accept-profile,content-profile,content-type,prefer,x-supabase-api-version','access-control-allow-methods':'GET, OPTIONS'};
  if(route.request().method()==='OPTIONS'){await route.fulfill({status:204,headers});return;}
  let body;
  if(u.pathname==='/auth/v1/user')body=user;
  else if(u.pathname==='/rest/v1/profiles')body={role:'customer'};
  else if(u.pathname==='/rest/v1/businesses')body=[];
  else {await route.fallback();return;}
  await route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(body)});
 });
 await page.goto('/register-business',{waitUntil:'domcontentloaded'});
 await expect(page).toHaveURL(/\/register-business\/v2-preview$/);
 await expect(page.getByRole('button',{name:'Continue',exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Register Your Business',exact:true})).toHaveCount(0);
});

test('registration has no footer and step navigation restores the top viewport',async({page})=>{
 const next=await locationStep(page);
 await expect(page.locator('footer')).toHaveCount(0);
 await page.getByRole('button',{name:'Online only',exact:true}).click();
 await page.getByRole('checkbox',{name:'I confirm this business operates online only.'}).check();
 await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
 await next.click();
 await expect(page.getByRole('heading',{name:'Contact details',exact:true})).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBeLessThan(5);
 await page.getByLabel('Owner / contact name *',{exact:true}).fill('Example Person');
 await page.getByRole('button',{name:'Back',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Business location',exact:true})).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBeLessThan(5);
 await next.click();
 await expect(page.getByLabel('Owner / contact name *',{exact:true})).toHaveValue('Example Person');
 await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBeLessThan(5);
});

test('registration upload and navigation controls retain padding in both appearances',async({page})=>{
 await page.goto('/register-business/v2-preview',{waitUntil:'domcontentloaded'});
 await page.getByRole('button',{name:'Continue',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Business profile',exact:true})).toBeVisible();
 const root=page.locator('.slbi-registration');
 for(const theme of ['light','dark']){
  await page.evaluate(value=>document.documentElement.dataset.slbiTheme=value,theme);
  const dimensions=await root.evaluate(el=>{
   const css=selector=>getComputedStyle(el.querySelector(selector));
   const box=selector=>el.querySelector(selector).getBoundingClientRect();
   const choose=css('.br-file-choose'),back=css('.br-step-actions > .br-secondary'),next=css('.br-step-actions > .br-primary');
   const grid=css('.br-profile-uploads');
   const cards=[...el.querySelectorAll('.br-profile-uploads > .br-file-card')].map(node=>node.getBoundingClientRect());
   return {choosePadding:parseFloat(choose.paddingLeft),chooseFont:parseFloat(choose.fontSize),chooseHeight:box('.br-file-choose').height,backPadding:parseFloat(back.paddingLeft),nextPadding:parseFloat(next.paddingRight),backHeight:box('.br-step-actions > .br-secondary').height,nextHeight:box('.br-step-actions > .br-primary').height,gap:parseFloat(grid.gap),actualGap:cards[1].top>=cards[0].bottom?cards[1].top-cards[0].bottom:cards[1].left-cards[0].right,overflow:el.scrollWidth-el.clientWidth};
  });
  expect(dimensions.choosePadding).toBeGreaterThanOrEqual(12);
  expect(dimensions.chooseFont).toBeLessThanOrEqual(12);
  expect(dimensions.chooseHeight).toBeGreaterThanOrEqual(36);
  expect(dimensions.backPadding).toBeGreaterThanOrEqual(12);
  expect(dimensions.nextPadding).toBeGreaterThanOrEqual(12);
  expect(dimensions.backHeight).toBeGreaterThanOrEqual(44);
  expect(dimensions.nextHeight).toBeGreaterThanOrEqual(44);
  expect(dimensions.gap).toBeGreaterThanOrEqual(14);
  expect(dimensions.actualGap).toBeGreaterThanOrEqual(13);
  expect(dimensions.overflow).toBeLessThanOrEqual(1);
 }
});
