// All GPS coordinates are synthetic; external network requests are blocked.
import {test,expect} from '@playwright/test';
test.beforeEach(async({page})=>{
 await page.route('**/*',async route=>{
  const url=route.request().url();
  if(url.startsWith('http://127.0.0.1:3098/')||url.startsWith('data:')||url.startsWith('blob:')) await route.continue();
  else await route.abort('blockedbyclient');
 });
});
async function locationStep(page){
 await page.goto('/register-business/v2-preview',{waitUntil:'domcontentloaded'});
 const next=page.getByRole('button',{name:'Continue',exact:true});
 await expect(next).toBeVisible();
 await next.click();await next.click();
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
 await map.click({position:{x:120,y:145}});
 await expect(page.getByText('Confirm the selected pin',{exact:true})).toBeVisible();
 await expect(next).toBeDisabled();
});
test('branch plan limits and downgrade preserves samples',async({page})=>{
 await page.goto('/register-business/v2-preview',{waitUntil:'domcontentloaded'});
 const add=page.getByRole('button',{name:'Add sample branch',exact:true});
 await expect(add).toBeVisible();
 for(let i=0;i<3;i++)await add.click();
 await expect(page.getByRole('button',{name:'Selected plan limit reached',exact:true})).toBeDisabled();
 await page.getByRole('button',{name:/Basic.*LKR/}).click();
 await expect(page.getByText('Reduce branches or choose a higher plan. Existing samples are not deleted automatically.',{exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Remove',exact:true})).toHaveCount(3);
});
