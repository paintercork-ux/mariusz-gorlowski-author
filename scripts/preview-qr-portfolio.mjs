import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true});
await fs.mkdir('qr-preview',{recursive:true});
const metrics=[];
try {
 for(const [name,width,height] of [['phone',390,844],['desktop',1440,1000],['small-phone',320,700],['tablet',768,1024]]) {
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
  await page.route('**/*',route=>route.request().url().startsWith('http://127.0.0.1:8765/')?route.continue():route.abort());
  for(const [lang,prefix] of [['en',''],['pl','pl/']]){
   for(const [kind,path] of [['system',prefix+'qr-finder/'],['articles',prefix+'qr-finder/articles/']]){
    const response=await page.goto('http://127.0.0.1:8765/'+path,{waitUntil:'domcontentloaded'});
    assert.equal(response.status(),200);
    await page.evaluate(async()=>{for(const img of document.images)img.loading='eager';await Promise.all([...document.images].map(img=>img.decode().catch(()=>{})));await document.fonts.ready});
    const info=await page.evaluate(({kind})=>{
      const select=kind==='system'?'.qfp-product-media':'.qfp-article-entry .qfp-article-image';
      const cards=[...document.querySelectorAll(select)].map(e=>{const r=e.getBoundingClientRect();return {w:r.width,h:r.height}});
      const missing=[...document.querySelectorAll('main img')].filter(e=>!e.complete||!e.naturalWidth).map(e=>e.getAttribute('src'));
      const centeredBooks=kind!=='system'||[...document.querySelectorAll('.qfp-book-types>span')].every(e=>{const style=getComputedStyle(e);const r=e.getBoundingClientRect();const range=document.createRange();range.selectNodeContents(e);const t=range.getBoundingClientRect();return style.textAlign==='center'&&Math.abs((t.top+t.bottom-r.top-r.bottom)/2)<=2&&t.left>=r.left-1&&t.right<=r.right+1;});
      const fiveTagImages=kind!=='system'||document.querySelectorAll('.qfp-hero-tags img').length===2;
      const fullTagThumbs=kind!=='articles'||[...document.querySelectorAll('.qfp-article-entry img[src="/assets/tags.webp"],.qfp-article-entry img[src="/assets/qr-finder/editorial/tags-pair.webp"]')].every(img=>getComputedStyle(img).objectFit==='contain');
      const plantThumbnail=kind!=='articles'||!!document.querySelector('.qfp-article-entry img[src="/assets/qr-finder/editorial/stickers-plant.webp"]');
      return {viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth,cards,missing,centeredBooks,fiveTagImages,fullTagThumbs,plantThumbnail};
    },{kind});
    assert.equal(info.cards.length,4);
    assert.ok(info.scrollWidth<=width+1,JSON.stringify(info));
    assert.deepEqual(info.missing,[]);
    assert.ok(info.centeredBooks&&info.fiveTagImages&&info.fullTagThumbs&&info.plantThumbnail,JSON.stringify(info));
    assert.ok(info.cards.every(c=>Math.abs(c.w-info.cards[0].w)<=1&&Math.abs(c.h-info.cards[0].h)<=1),JSON.stringify(info));
    metrics.push({name,lang,kind,...info});
    if(name==='phone'||name==='desktop'){
      await page.screenshot({path:'qr-preview/'+lang+'-'+kind+'-'+name+'.png',fullPage:true,animations:'disabled'});
      if(kind==='system')await page.locator('.qfp-products').screenshot({path:'qr-preview/'+lang+'-products-'+name+'.png',animations:'disabled'});
    }
   }
  }
  await page.close();
 }
} finally {await browser.close()}
await fs.writeFile('qr-preview/layout-results.json',JSON.stringify(metrics,null,2));
console.log(JSON.stringify(metrics,null,2));
