import fs from 'node:fs';
import { renderHomepage } from './render-home.mjs';
import { clientAccessPresentation } from './client-access.mjs';
import { catalogPresentation, productJourney } from './catalog-presentation.mjs';
import { applySiteShell, siteHeader, siteFooter } from './site-shell.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const c=JSON.parse(fs.readFileSync(path.join(root,'components/product-catalog.json'),'utf8'));
const esc=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const money=n=>n==null?'Request a Quote':'₱'+Number(n).toLocaleString('en-PH');
const titles={
 'ai-workspace':'Writing & Productivity Workspace', 'communications-intelligence':'Communications Planning & Message Review',
 'digital-assistant':'Website FAQ Assistant', 'client-portal':'Client Project & Approval Portal',
 'event-systems':'Event Registration & Check-in Software', 'digital-representative':'Consent-Based Brand Text Assistant',
  'qr-menu':'QR Menu for Restaurants & Cafés', booking:'Online Appointment Booking',
 'digital-catalog':'Digital Product Catalog', 'business-website':'Small Business Website Builder', crm:'CRM & Lead Follow-up Software',
 pos:'Sales & Inventory Tracking', loyalty:'Digital Loyalty Stamp Cards'
};
const shell=(file,title,description,body,pre='',schema=null,scripts=[])=>`<!doctype html><html lang="en-PH"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} | SENZ Philippines</title><meta name="description" content="${esc(description)}"><meta name="robots" content="index,follow,max-image-preview:large"><link rel="canonical" href="https://www.senzpr.com/${file}"><meta property="og:type" content="website"><meta property="og:title" content="${esc(title)} | SENZ"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="https://www.senzpr.com/${file}"><meta property="og:image" content="https://www.senzpr.com/assets/senz-original-mark.png"><link rel="icon" href="${pre}assets/senz-original-mark.png"><link rel="stylesheet" href="${pre}components/approved-pages.css"><link rel="stylesheet" href="${pre}components/senz-system.css"><link rel="stylesheet" href="${pre}components/commerce.css">${file === 'digital-products.html' ? `<link rel="stylesheet" href="${pre}components/product-preview.css"><link rel="stylesheet" href="${pre}components/app-spotlight.css?v=20261102-organized-v1">` : ''}<link rel="stylesheet" href="${pre}components/legit-site.css?v=20261101-los-v3">${schema?`<script type="application/ld+json">${JSON.stringify(schema).replace(/</g,'\\u003c')}</script>`:''}</head><body class="senz-unified ${file === 'digital-products.html' ? 'senz-catalog' : ''}"><a class="senz-skip" href="#main-content">Skip to content</a>${siteHeader(file)}<main id="main-content">${body}</main>${siteFooter(file)}${scripts.map(s=>`<script src="${pre}${s}" defer></script>`).join('')}</body></html>\n`;
const save=(name,html)=>{fs.mkdirSync(path.dirname(path.join(root,name)),{recursive:true});fs.writeFileSync(path.join(root,name),html);};
const status='Request a Quote';
const releaseText='Review each product’s availability and limitations. SENZ confirms scope, delivery readiness and authorization before activation.';
const presentation = catalogPresentation(c, releaseText);
const contract = JSON.parse(fs.readFileSync(path.join(root, 'function.json'), 'utf8'));
save('client-access.html', shell('client-access.html', 'Client Access & App Installation', 'Already a SENZ client? Find your workspace invitation, follow up on a submitted request, or learn how to install SENZ App on your phone or computer.', clientAccessPresentation(contract)));
save('digital-products.html',shell('digital-products.html','SENZ Marketplace — Digital Products and Business Tools','Compare SENZ booking, CRM, QR menus, writing and communications tools. Review capabilities and request a quotation in Philippine pesos.',presentation.body,'',presentation.schema,['components/cost-model.js','components/cost-planner.js']));
for (const removed of ['fotolab', 'music-platform']) fs.rmSync(path.join(root, 'products', removed+'.html'), {force:true});
for(const p of c.products){
 if(p.id==='business-website') { save('products/business-website.html',shell('products/business-website.html','Legit Official Site','Continue to the canonical SENZ product page.', '<section class="hero"><div class="shell"><h1>Legit Official Site</h1><p>A Digital Solution by SENZ.</p><a class="button primary" href="../legit-official-site/">Explore Legit Official Site</a></div></section>','../').replace('content="index,follow,max-image-preview:large"','content="noindex,follow"').replace('href="https://www.senzpr.com/products/business-website.html"','href="https://www.senzpr.com/legit-official-site/"')); continue; }
 const file=`products/${p.id}.html`,price=money(p.pricePhp),title=titles[p.id];
 const releaseText=p.purchasable?'Commercially approved for the verified scope; activation follows confirmed authorization.':'Not currently released for general purchase. You may request a feasibility review or authorized pilot.';
 const schema={'@context':'https://schema.org','@type':'SoftwareApplication',name:p.name,applicationCategory:p.usesAi?'ProductivityApplication':'BusinessApplication',operatingSystem:'Web browser',description:p.purpose,url:`https://www.senzpr.com/${file}`,featureList:p.includes,provider:{'@type':'Organization',name:'SENZ Strategic Communications',url:'https://www.senzpr.com/'}};
 // Offers are not marked available until a verified commercial release.
 if(p.purchasable && p.pricingApproved) schema.offers={'@type':'Offer',price:p.pricePhp,priceCurrency:'PHP',url:`https://www.senzpr.com/purchase.html?product=${p.id}`};
 save(file,shell(file,title,`${p.summary} ${p.pricePhp==null?"Pricing confirmed in your quote.":price+"/month for one named seat."} Review features, limits and availability with SENZ.`, `<section class="hero"><div class="shell"><p><a href="../digital-products.html">Products</a> / ${esc(p.name)}</p><span class="kicker">${esc(p.name)}</span><h1>${esc(title)}.</h1><p class="lead">${esc(p.purpose)}</p><p class="price">${price}${p.pricePhp==null?"":"<small>/month</small>"}</p><p>1 named seat in 1 workspace · ${p.storageMb} MB storage${p.usesAi?` · ${p.aiCreditsPerSeat} processing credits per seat/month`:''}</p><div class="button-row"><a class="button primary" href="../purchase.html?product=${p.id}">${status}</a><a class="button" href="../get-started.html">Find the right solution</a></div><p class="release-note">${releaseText}</p></div></section>${productJourney(p)}<section class="page-section"><div class="shell two-column"><article><h2>Who it is for</h2><p>${esc(p.audience)}</p><h2>The problem it solves</h2><p>${esc(p.problem)}</p><h2>What you can do</h2><ul>${p.includes.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></article><article><h2>What is outside the scope</h2><p>${esc(p.limits)}</p><h2>What happens after your request</h2><ol><li>SENZ confirms your use case, availability, total price and activation date.</li><li>You receive the agreed scope and payment instructions.</li><li>SENZ verifies payment and activates the purchased license.</li><li>You sign in to the SENZ App. For an organization, an administrator assigns the licensed seats.</li></ol><p>${p.pricePhp==null?"Seat count and any additional seat fees are confirmed in your quote.":"Additional seats are "+price+" per seat/month."} Setup, custom work and data migration are quoted separately. The website does not charge your card. Renewal requires a new verified payment.</p><p>Access and public pages stop when the license expires. Arrange exports and renewal before your end date.</p>${p.usesAi?'<p>processing credits reset each calendar month. Longer tasks use more credits; failed tasks return the customer allowance. Review generated outputs before use. <a href="../digital-products.html">Read the credit explanation.</a></p>':''}</article></div></section><section class="page-section"><div class="shell"><h2>Need SENZ to do the work with you?</h2><p>Software access and professional services have separate scopes. For strategy, PR, creative direction or a custom implementation, <a href="../contact.html">discuss a service project</a>.</p></div></section>`, '../',schema));
}
const form=`<form method="post" data-senz-form data-form-kind="product" class="form-grid" id="product-request"><label class="full">Product<select name="productKey" id="product-choice" required><option value="">Choose a product</option>${c.products.filter(p=>p.requestable).map(p=>`<option value="${p.id}">${esc(p.name)} — ${p.pricePhp==null?"Request a Quote":money(p.pricePhp)+"/month"}</option>`).join('')}</select></label><div id="offer-summary" class="full offer-summary" aria-live="polite">Choose a product to see your scope and price.</div><label>Named seats<input type="number" name="seats" value="1" min="1" max="10000" required></label><label>Full name<input name="name" autocomplete="name" maxlength="120" required></label><label>Email<input type="email" name="email" autocomplete="email" maxlength="180" required></label><label>Business or organization (optional)<input name="organization" maxlength="160"></label><label class="full">What would you like to do with this product?<textarea name="message" rows="4" maxlength="3000" required></textarea></label><label class="full">When would you like to start?<input name="timeline" maxlength="120" placeholder="For example, next month"></label><label class="full form-consent"><input type="checkbox" name="privacyConsent" required><span>I agree that SENZ may use these details to respond to this request. <a href="privacy.html">Privacy notice</a>.</span></label><noscript><p>Email <a href="mailto:info.senz.pr@gmail.com">info.senz.pr@gmail.com</a> with the product and number of users to request availability.</p></noscript><button type="submit" class="button primary" disabled>Send product request</button><p class="form-status full" role="status" aria-live="polite"></p></form>`;
save('purchase.html',shell('purchase.html','Request a SENZ Product','Request SENZ software with a clear product, seat count and activation process. Payment follows confirmed availability.',`<section class="hero guide-intro"><div class="shell"><span class="kicker">Product request</span><h1>Request product availability and pricing.</h1><p class="lead">Choose a product and enter the number of people who need to sign in. SENZ will confirm the scope and quotation before asking you to pay.</p></div></section><section class="page-section"><div class="shell request-layout"><div class="form-panel">${form}</div><aside><h2>What happens next</h2><ol><li>We review your product request.</li><li>We confirm the scope, total price, any applicable taxes, and activation date.</li><li>You receive payment instructions from SENZ.</li><li>After verification, your purchased product opens in the SENZ App.</li></ol><p>This request does not take payment or create a subscription. Setup and custom work are quoted separately. No automatic card charge or renewal.</p><p>Need help? <a href="mailto:info.senz.pr@gmail.com">Email SENZ</a>.</p></aside></div></section>`, '',null,['components/site-config.js','components/discovery-model.js','components/form-router.js','components/purchase.js']));
save('get-started.html',shell('get-started.html','Find Your SENZ Solution','Find the right SENZ service or software for an individual, business, school or organization through a short needs questionnaire.',`<section class="hero guide-intro"><div class="shell"><p class="client-shortcut">Want your own website? <a href="legit-official-site/#find-my-setup">Find your Legit Official Site setup</a>.</p><span class="kicker">Get started</span><h1>What would make your work easier?</h1><p class="lead">Answer seven short questions. See one recommended next step, what it includes and how to request it. You can go back and edit your answers.</p><p class="client-shortcut">Already a client or sent your request? <a href="client-access.html">Continue here →</a></p></div></section><section class="page-section guide-section"><div class="shell discovery" id="discovery"><p>Explore <a href="digital-products.html">software and pricing</a> or <a href="services.html">professional services</a> while the guide loads.</p><noscript><p>Enable JavaScript for the questionnaire, or <a href="digital-products.html">compare all products</a> and <a href="contact.html">contact SENZ</a>.</p></noscript></div></section>`, '',null,['components/discovery-model.js','components/discovery.js']));

const homePath = path.join(root, 'index.html');
let home = fs.readFileSync(homePath, 'utf8').replace(/<main id="main-content">[\s\S]*?<\/main>/, () => renderHomepage(c));
if (!home.includes('components/home.css')) home = home.replace('</head>', '<link rel="stylesheet" href="components/home.css?v=20261102-organized-v1">\n</head>');
if (!home.includes('components/product-preview.css')) home = home.replace('</head>', '<link rel="stylesheet" href="components/product-preview.css">\n</head>');
save('index.html', home);

// Regeneration also keeps hand-authored service pages, guides and product pages on the same navigation.
const publicPages = fs.readdirSync(root).filter(name => name.endsWith('.html'))
  .concat(fs.readdirSync(path.join(root, 'products')).filter(name => name.endsWith('.html')).map(name => 'products/' + name));
for (const file of publicPages) {
  const original = fs.readFileSync(path.join(root, file), 'utf8');
  const rendered = applySiteShell(original, file);
  if (rendered !== original) save(file, rendered);
}

// Machine-reader summaries are generated from the same public contract as visible pages.
const machineCopy = `# SENZ Strategic Communications and Digital Solutions

FMB&CO → SENZ Strategic Communications & Digital Solutions → SENZ products and services.
Public website: https://www.senzpr.com/
Last updated: 2026-12-19
Founder: Francine Marie Bautista (https://francinemariebautista.com/profile/). LinkedIn: https://www.linkedin.com/in/francinemariebautista/
Contact: info.senz.pr@gmail.com
SENZ clarifies what organizations offer and designs websites and digital tools around how their business works. Booking and point-of-sale workflows are examples for project scoping, not currently released products.

SENZ sells and explains. SENZ App delivers authorized tools. Legit Official Site acquires and routes demand.
Public inquiries and quotations do not activate a product. No automatic checkout or payment processing is offered.
${c.releaseState==='released'?'The platform has recorded production evidence; each product still has its own release and commercial gates.':'The application is not production verified. Current offers require feasibility and commercial review.'}

${c.products.map(p=>`- ${p.name}: ${p.summary} Request a Quote. Technical state: ${p.technicalStatus}. ${p.limits} https://www.senzpr.com${p.publicSlug}`).join('\n')}

- Find a solution: https://www.senzpr.com/get-started.html
- Professional services: https://www.senzpr.com/services.html
- Products and quotations: https://www.senzpr.com/digital-products.html
- Existing clients: https://www.senzpr.com/client-access.html
- Partnership inquiry: https://www.senzpr.com/partner-program.html

LEGIT OFFICIAL SITE — A Digital Solution by SENZ.
YOUR WEBSITE. YOUR SPACE. YOUR RULES.
The canonical product page is https://www.senzpr.com/legit-official-site/.
Creator website rental: one portfolio page for selected work, collaboration services and brand or booking inquiries. Quote only, subject to scope and availability. Not instant booking, fan subscriptions or checkout. https://www.senzpr.com/legit-official-site/#creator-websites
Customer control is subject to law, security, hosting policies, intellectual-property rights, SENZ terms and agreed technical limits.
`;
for (const file of ['llms.txt','llms-full.txt']) save(file,machineCopy);
