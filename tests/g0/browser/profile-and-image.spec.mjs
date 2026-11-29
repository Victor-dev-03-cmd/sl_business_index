import {test,expect} from '@playwright/test';
test.beforeEach(async({page})=>{
 await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
 await page.goto('/about');
});
test('one account control at every responsive breakpoint',async({page})=>{
 const compact=page.locator('[data-slbi-profile-control="compact"]');
 const desktop=page.locator('[data-slbi-profile-control="desktop"]');
 for(const width of [390,640,768,820,1023,1024,1180,1440]){
  await page.setViewportSize({width,height:900});
  await expect(width<1024?compact:desktop).toBeVisible();
  await expect(width<1024?desktop:compact).toBeHidden();
 }
 await page.setViewportSize({width:820,height:900});
 await compact.click();
 await expect(compact).toHaveAttribute('aria-expanded','true');
 await page.setViewportSize({width:1180,height:900});
 await expect(compact).toHaveAttribute('aria-expanded','false');
});
test('public image deterrent cancels image events only and respects explicit export opt-out',async({page})=>{
 await expect(page.locator('body')).toHaveAttribute('data-slbi-public-image-protection','on');
 const results=await page.evaluate(()=>{
  const root=document.createElement('div');
  root.innerHTML='<img id="protected"><p id="text">Text</p><div data-slbi-image-save="allow"><img id="allowed"></div>';
  document.body.append(root);
  const allowed=(id,type)=>document.getElementById(id).dispatchEvent(new Event(type,{bubbles:true,cancelable:true}));
  const result={context:allowed('protected','contextmenu'),drag:allowed('protected','dragstart'),text:allowed('text','contextmenu'),export:allowed('allowed','contextmenu'),exportDrag:allowed('allowed','dragstart')};
  root.remove();return result;
 });
 expect(results).toEqual({context:false,drag:false,text:true,export:true,exportDrag:true});
});
