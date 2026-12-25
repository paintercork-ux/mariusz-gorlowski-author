// Render the two language versions of AI in Practice from reviewed content.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const data=JSON.parse(readFileSync(resolve(root,'data/ai-practice.json'),'utf8'));
function renderPage(data,lang,review){
 const route=(lang,slug="")=>(lang==="pl"?"/pl":"")+"/writing/ai-in-practice/"+(slug?slug+"/":"");
 const escape=x=>String(x).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
 const layout=data.languages[lang], p=review?.languages[lang]||layout, slug=review?.slug||"", url=data.domain+route(lang,slug);
 const image=data.domain+"/assets/ai-practice/"+(review?.ogImage||[...data.reviews].sort((a,b)=>b.date.localeCompare(a.date))[0].ogImage);
 const before=layout.before.replace(/<nav aria-label="Language \/ Język" class="lang-switch">.*?<\/nav>/s,`<nav aria-label="Language / Język" class="lang-switch">${["en","pl"].map(l=>`<a href="${route(l,slug)}" hreflang="${l}" lang="${l}"${l===lang?' aria-current="page"':''}>${l.toUpperCase()}</a>`).join("")}</nav>`);
 const content=review?`<a class="ap-all-link" href="${route(lang)}">← ${escape(layout.back)}</a>${p.article}`:layout.hero+[...data.reviews].sort((a,b)=>b.date.localeCompare(a.date)).map(r=>r.languages[lang].card).join("");
 const structured = review ? JSON.stringify({
   "@context": "https://schema.org", "@type": "Article",
   mainEntityOfPage: url, headline: p.title.replace(/ \| Mariusz Gorlowski$/, ""),
   description: p.description, image, inLanguage: lang, datePublished: review.date,
   author: {"@type": "Person", "@id": data.domain + "/#author", name: "Mariusz Gorlowski", url: data.domain + "/"}
 }).replace(/</g, "\\u003c") : "";
 return `<!doctype html>\n<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#101d24"><meta name="robots" content="index,follow,max-image-preview:large"><title>${escape(p.title)}</title><meta name="description" content="${escape(p.description)}"><link rel="canonical" href="${url}"><link rel="alternate" hreflang="en" href="${data.domain+route("en",slug)}"><link rel="alternate" hreflang="pl" href="${data.domain+route("pl",slug)}"><meta property="og:type" content="${review?"article":"website"}"><meta property="og:site_name" content="Mariusz Gorlowski"><meta property="og:title" content="${escape(p.title)}"><meta property="og:description" content="${escape(p.description)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${image}"><meta name="twitter:card" content="summary_large_image"><link rel="icon" href="/assets/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="/styles.css?v=20261117-lang-gold-1"><link rel="stylesheet" href="/v4.css?v=20261127-ai-practice"><link rel="stylesheet" href="/share.css?v=20261119-profile-1"><link rel="stylesheet" href="/author-nav.css?v=20261225"><link rel="stylesheet" href="/ai-practice.css?v=3"><script type="module" src="/share.js?v=20261225"></script><script defer src="/ai-practice.js?v=2"></script><script defer src="/author-statistics/collect.js?v=1"></script>
${structured ? `<script type="application/ld+json">${structured}</script>\n` : ""}</head><body class="ap-page">${before}<div class="ap-wrap">${content}${layout.next||""}${layout.after}</body></html>\n`;
}
for(const lang of ['pl','en']) for(const review of [null,...data.reviews]) {const dir=resolve(root,lang==='pl'?'pl':'','writing','ai-in-practice',review?.slug||'');mkdirSync(dir,{recursive:true});writeFileSync(resolve(dir,'index.html'),renderPage(data,lang,review),'utf8');}

// Add the archive and every reviewed page to the shared sitemap without duplicates.
const urls=[];
for(const lang of ['pl','en']) for(const review of [null,...data.reviews]) {
  urls.push(data.domain+(lang==='pl'?'/pl':'')+'/writing/ai-in-practice/'+(review?review.slug+'/':''));
}
execFileSync('python3',[resolve(root,'scripts/sitemap_urls.py'),resolve(root,'sitemap.xml'),...urls],{stdio:'inherit'});
