import {test,expect} from '@playwright/test';
test('global focus contract keeps a single thin visible outline in light and dark modes',async({page})=>{
 await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
 await page.goto('/about');
 await page.locator('main[data-slbi-info-page="about"]:visible').waitFor();
 await page.evaluate(()=>{
  const host=document.createElement('div');
  host.id='p8-focus-fixture';
  host.className='vendor-workspace-v6';
  host.style.cssText='position:fixed;top:120px;left:12px;z-index:99999;background:white;padding:8px';
  host.innerHTML='<div class="vendor-content"><input id="focus-input" class="focus:ring-4 focus:ring-orange-500" aria-label="Fixture input"><select id="focus-select" aria-label="Fixture select"><option>One</option></select><button id="focus-button" class="focus-visible:outline-2">Fixture button</button><div class="slbi-hero-search-form"><input id="focus-hero" aria-label="Fixture search"></div></div>';
  document.body.append(host);
 });
 for(const theme of ['light','dark']){
  await page.evaluate(theme=>{document.documentElement.dataset.slbiTheme=theme},theme);
  for(const id of ['focus-input','focus-select']){
   const control=page.locator('#'+id);
   await control.focus();
   const style=await control.evaluate(e=>{const s=getComputedStyle(e);return {width:s.outlineWidth,offset:s.outlineOffset,style:s.outlineStyle,shadow:s.boxShadow}});
   expect(style).toEqual({width:'1px',offset:'-1px',style:'solid',shadow:'none'});
  }
  await page.locator('#focus-select').focus();
  await page.keyboard.press('Tab');
  await expect(page.locator('#focus-button')).toBeFocused();
  expect(await page.locator('#focus-button').evaluate(e=>getComputedStyle(e).outlineWidth)).toBe('1px');
  await page.locator('#focus-hero').focus();
  expect(await page.locator('#focus-hero').evaluate(e=>getComputedStyle(e).outlineStyle)).toBe('none');
  expect(await page.locator('#focus-hero').evaluate(e=>getComputedStyle(e.parentElement).outlineWidth)).toBe('1px');
 }
});
