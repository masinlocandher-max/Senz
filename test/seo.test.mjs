import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');
const pages=['legit-official-site/index.html','tools/daily-sales-check/index.html',...fs.readdirSync(root).filter(x=>x.endsWith('.html')),...fs.readdirSync(root+'/products').map(x=>'products/'+x)];
const sitemap=fs.readFileSync(root+'/sitemap.xml','utf8');
const contents=new Map(pages.map(file=>[file,fs.readFileSync(root+'/'+file,'utf8')]));
test('every public page has a unique title, description, one heading and canonical sitemap entry',()=>{
 const titles=new Set();
 for(const [file,html]of contents){
  const title=html.match(/<title>(.*?)<\/title>/s)?.[1];assert.ok(title,file);assert.ok(!titles.has(title),file+' duplicate title');titles.add(title);
  assert.match(html,/<meta\s+name="description"\s+content="[^" ]/i,file);
  assert.equal((html.match(/<h1(?:\s|>)/g)||[]).length,1,file);
  const ids = [...html.matchAll(/\sid=["']([^"']+)["']/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length, file+' duplicate element ID');
  // The not-found page is served at any missing address: it must not be indexed or listed.
  if(file==='404.html'){assert.match(html,/<meta name="robots" content="noindex"/);assert.ok(!/rel="canonical"/.test(html));assert.ok(!sitemap.includes('404.html'));continue;}
  const canonical=html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/i)?.[1];assert.ok(canonical?.startsWith('https://www.senzpr.com/'),file);assert.ok(sitemap.includes(canonical),file+' sitemap');
  for(const match of html.matchAll(/<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g))assert.doesNotThrow(()=>JSON.parse(match[1]),file);
 }
});
test('local page and component links resolve, including named anchors',()=>{
 for(const [file,html]of contents)for(const m of html.matchAll(/(?:href|src)="([^"]+)"/g)){
  if(/^(https?:|mailto:|tel:|data:|javascript:)/.test(m[1]))continue;
  const url=new URL(m[1].replaceAll('&amp;','&'),'https://www.senzpr.com/'+file);
  let target=decodeURIComponent(url.pathname.slice(1))||'index.html'; if(target.endsWith('/')) target+='index.html';
  assert.ok(fs.existsSync(root+'/'+target),file+' -> '+target);
  if(url.hash&&contents.has(target)){
    const id=decodeURIComponent(url.hash.slice(1));assert.ok(contents.get(target).includes(`id="${id}"`)||contents.get(target).includes(`id='${id}'`),file+' -> '+target+url.hash);
  }
 }
});
test('product pages keep quote-only scope and the website alias has one canonical destination',()=>{
 const c=JSON.parse(fs.readFileSync(root+'/components/product-catalog.json','utf8'));
 for(const p of c.products){
  const file=p.publicSlug.slice(1)+(p.publicSlug.endsWith('/')?'index.html':'');const html=contents.get(file);assert.ok(html,p.id);
  assert.equal(p.pricePhp,null);assert.ok(!html.includes('"@type":"Offer"'),p.id+' premature offer');
  if(p.id!=='business-website'){assert.ok(html.includes('purchase.html?product='+p.id));assert.match(html,/Request a Quote/);assert.ok(html.includes('What is outside the scope'));}
 }
 const alias=contents.get('products/business-website.html');assert.match(alias,/noindex,follow/);assert.match(alias,/https:\/\/www.senzpr.com\/legit-official-site\//);assert.ok(!sitemap.includes('/products/business-website.html'));
});

test('removed music and photo products cannot reappear as offers',()=>{
 const c=JSON.parse(fs.readFileSync(root+'/components/product-catalog.json','utf8'));
 assert.equal(c.products.length,13);
 for(const key of ['fotolab','music-platform']){
  assert.ok(!c.products.some(p=>p.id===key));assert.ok(!c.plans.some(p=>p.products.includes(key)));
  assert.ok(!fs.existsSync(root+'/products/'+key+'.html'));assert.ok(!sitemap.includes('/products/'+key+'.html'));
  assert.ok(!contents.get('purchase.html').includes('value="'+key+'"'));
  for(const file of ['llms.txt','llms-full.txt'])assert.ok(!fs.readFileSync(root+'/'+file,'utf8').includes('/products/'+key+'.html'));
 }
});
test('no page or stylesheet loads a font from an outside provider',()=>{
 const files=[...pages,...fs.readdirSync(root+'/components').filter(x=>x.endsWith('.css')).map(x=>'components/'+x)];
 for(const file of files)assert.doesNotMatch(fs.readFileSync(root+'/'+file,'utf8'),/fonts\.(googleapis|gstatic)\.com/,file);
});

test('the homepage renders creator rental first without JavaScript and keeps the founder portrait on About', () => {
 const home=contents.get('index.html');
 const rental=contents.get('legit-official-site/index.html');
 const first=home.slice(home.indexOf('<main id="main-content">'),home.indexOf('<section class="home-opening'));
 assert.match(first,/<h1[^>]+>Website rental for content creators<\/h1>/);
 assert.match(first,/href="mailto:info\.senz\.pr@gmail\.com\?subject=Creator%20website%20rental%20quote/);
 assert.match(first,/href="legit-official-site\/#creator-websites"/);
 assert.doesNotMatch(home,/(?:francine-marie-bautista-senz-founder|fmb-founder)[^"'<>]*\.(?:jpg|png|webp)/i);
 assert.match(contents.get('about.html'),/francine-marie-bautista-senz-founder\.jpg/);
 assert.match(rental,/This is a portfolio with an inquiry path, not instant booking/);
 assert.match(rental,/Fan subscriptions, checkout and a custom domain are not included/);
});

test('rental pricing and guide keep a direct email option alongside the existing request path', () => {
 const rental=contents.get('legit-official-site/index.html');
 for (const section of ['rental-quote','find-my-setup']) {
  const start=rental.indexOf('id="'+section+'"');
  assert.ok(start>=0,section);
  const html=rental.slice(start,rental.indexOf('</section>',start));
  assert.match(html,/href="mailto:info\.senz\.pr@gmail\.com"/);
  assert.match(html,/href="\.\.\/contact\.html\?interest=Legit%20Official%20Site"/);
 }
});
