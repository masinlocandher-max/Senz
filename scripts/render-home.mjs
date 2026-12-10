import fs from 'node:fs';
import { quoteEmail } from './request-quote.mjs';
const content = JSON.parse(fs.readFileSync(new URL('../components/home-content.json', import.meta.url), 'utf8'));
const esc = s => String(s).replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const paths = {
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  back: '<path d="M20 12H4m6-6-6 6 6 6"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  person: '<circle cx="12" cy="7" r="3"/><path d="M5 21v-3a7 7 0 0 1 14 0v3M8 21h8"/>',
  briefcase: '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 12a23 23 0 0 0 18 0M10 13h4"/>',
  shop: '<path d="M4 10v11h16V10M3 10l2-7h14l2 7M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M9 21v-7h6v7"/>',
  team: '<circle cx="9" cy="6" r="3"/><path d="M3 21v-5a6 6 0 0 1 12 0v5M16 4a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 4v4"/>',
  school: '<path d="m2 8 10-5 10 5-10 5-10-5Zm4 2v7q6 5 12 0v-7m4-2v8"/>',
  institution: '<path d="m3 8 9-5 9 5H3Zm2 3v7m5-7v7m4-7v7m5-7v7M3 21h18M3 18h18"/>',
  message: '<path d="M21 14a3 3 0 0 1-3 3H8l-5 4V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v8ZM7 8h10M7 12h7"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  globe: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18M5 7h14M5 17h14"/>',
  support: '<path d="M4 13v-2a8 8 0 0 1 16 0v2M4 12H2v6h4v-6H4Zm16 0h2v6h-4v-6h2ZM20 18v2l-6 1"/>',
  check: '<path d="m5 12 4 4L19 6"/><circle cx="12" cy="12" r="10"/>',
  screen: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8m-4-4v4"/>',
  document: '<path d="M14 2H5v20h14V7l-5-5v5h5M8 12h8m-8 4h8"/>'
};
const icon = name => `<svg class="home-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths[name] || paths.grid}</svg>`;
const arrow = icon('arrow');
const cta = (label, href, primary = true) => `<a class="button ${primary ? 'primary' : 'secondary'}" href="${esc(href)}">${label}${arrow}</a>`;
const textLink = (label, href) => `<a class="home-text-link" href="${esc(href)}">${label}${arrow}</a>`;
const image = (src, alt, width = 1536, height = 1024) => `<img src="assets/${src}" alt="${esc(alt)}" width="${width}" height="${height}" loading="lazy" decoding="async">`;

// Native example UI stays separate from raster brand/photography assets.
function websitePreview(kind) {
  const options = {
    professional: {name:'MARA REYES', title:'Your next chapter.<br>A clearer direction.', sub:'Independent consultant', image:'legit-site-still-life.webp'},
    business: {name:'NORTHLINE STUDIO', title:'Good spaces.<br>Considered details.', sub:'Architecture & interiors', image:'senz-premium-workspace-hero.png'},
    portfolio: {name:'STUDIO LAYA', title:'A different<br>point of view.', sub:'Objects, spaces & stories', image:'legit-site-still-life.webp'}
  };
  const p = options[kind];
  return `<div class="home-mini-site home-mini-${kind}" aria-hidden="true"><div class="home-browser-bar"><i></i><i></i><i></i></div><div class="home-mini-nav"><b>${p.name}</b><span>ABOUT &nbsp; WORK &nbsp; CONTACT</span></div><div class="home-mini-content"><div><small>${p.sub}</small><p>${p.title}</p><span class="home-mini-cta">Let’s talk ${arrow}</span></div>${image(p.image, '')}</div><div class="home-mini-bottom"><span>A thoughtful approach.</span><span>Made personal.</span></div></div>`;
}

function renderPromotion() {
  const panels = [
    ['01 / FOR CONTENT CREATORS', 'Website rental for content creators',
      'One link for your best work, brand deals and booking inquiries.',
      'legit-official-site/#creator-websites', 'Browse digital products', 'digital-products.html',
      'Mara Reyes', 'Creator portfolio', 'Selected work', 'Brand inquiries', 'Fictional website example'],
    ['02 / FOR SHOPS & CAFÉS', 'A POS setup for your business',
      'Plan how you’ll record counter sales, track stock and check daily totals.',
      quoteEmail('POS and inventory inquiry', 'Hello SENZ, I’d like to discuss a POS and inventory setup.\r\n\r\nBusiness type:\r\nNumber of locations or counters:\r\nHow we currently record sales and stock:\r\nWhat we’d like to improve:\r\n'),
      'See POS capabilities and limits', 'products/pos.html',
      'Mesa Coffee', 'Point-of-sale setup', 'Counter sales', 'Stock & daily totals', 'Illustrative setup, not a live product'],
    ['03 / FOR SERVICE BUSINESSES', 'A website for your service business',
      'Show your services, location and how customers can reach you.',
      quoteEmail('Service business website quote', 'Hello SENZ, I’d like to discuss a one-page website for my business.'),
      'See a business website example', 'legit-official-site/?example=business#website-examples',
      'Northline Studio', 'Service business website', 'Services & location', 'Customer inquiries', 'Fictional website example'],
    ['04 / FOR ORGANIZATIONS', 'Brand strategy and messaging',
      'Get clear on what to say, who needs to hear it and how to launch.',
      quoteEmail('Brand strategy project quote', 'Hello SENZ, I’d like to discuss a brand strategy and messaging project.'),
      'Explore communications services', 'services.html',
      'Project brief', 'Strategic communications', 'Who it’s for', 'What they need to hear', 'Illustrative project outline']
  ];
  return `<section class="home-promotions" aria-label="Featured SENZ services">
    <div class="home-shell">
      <div class="home-promo-heading"><p>SENZ Strategic Communications &amp; Digital Solutions</p><span>Philippines</span></div>
      <p class="home-promo-positioning">We clarify your message, then help you choose the right website and digital systems for how you sell, serve and operate.</p>
      <div class="home-promo-track" id="featured-services" tabindex="0" role="region" aria-label="Slide through featured services">
        ${panels.map(([label, title, description, quote, more, href, mockTitle, mockLabel, mockOne, mockTwo, mockNote], i) => {
          const heading = i === 0 ? 'h1' : 'h2';
          return `<article class="home-promo-slide" aria-labelledby="promo-title-${i}">
            <div class="home-promo-copy"><p class="home-promo-kicker">${label}</p><${heading} id="promo-title-${i}">${title}</${heading}>
            <p class="home-promo-description">${description}</p>
            <div class="button-row">${cta(i === 0 ? 'Explore creator website rental' : 'Request a quote', quote)}${textLink(more, href)}</div>
            <p class="home-promo-note">By quotation. ${i === 1 ? 'Scope and availability review only. Not available for purchase.' : 'Scope, fees and availability are confirmed before you commit.'}</p></div>
            <div class="home-promo-visual" aria-hidden="true"><div class="home-promo-mock"><div class="home-promo-mock-bar"><i></i><i></i><i></i></div>
            <p>${mockLabel}</p><strong>${mockTitle}</strong><span>${mockOne}</span><span>${mockTwo} ${arrow}</span></div><small>${mockNote}</small></div>
          </article>`;
        }).join('')}
      </div>
      <div class="home-promo-controls" hidden><p aria-live="polite" aria-atomic="true"><span data-promo-indicator>01</span> / ${String(panels.length).padStart(2, '0')}</p>
      <div><button type="button" aria-label="Previous service" aria-controls="featured-services" data-promo-step="-1">${icon('back')}</button><button type="button" aria-label="Next service" aria-controls="featured-services" data-promo-step="1">${arrow}</button></div></div>
    </div>
  </section>`;
}

export function renderHomepage(catalog) {
  const find = id => {
    const product = catalog.products.find(p => p.id === id);
    if (!product) throw new Error(`Missing homepage product: ${id}`);
    return product;
  };
  const groups = content.productGroups.map(group => `<div class="home-product-group"><h3>${esc(group.name)}</h3><ul>${group.ids.map(id => {
    const p = find(id);
    return `<li><a href="${esc(p.publicSlug.slice(1))}"><span><strong>${esc(p.name.replace(/^SENZ /, ''))}</strong><small>${esc(p.summary)}</small><small>${esc(p.publicStatusLabel)}</small></span>${arrow}</a></li>`;
  }).join('')}</ul></div>`).join('');
  const templates = [['professional','Professional','For freelancers & personal brands'],['business','Business','For startups & growing businesses'],['portfolio','Portfolio','For creatives & independent work']];
  const featured = [
    ['pos','POS and Inventory','Plan how to record counter sales, stock and daily totals.',`<div class="home-menu-preview" aria-hidden="true"><div class="home-menu-brand">MESA<br><small>COFFEE COUNTER · EXAMPLE</small></div>${image('senz-app-merienda.webp','')}<div><strong>Counter sales</strong><span>Stock counts · Daily totals</span></div></div>`],
    ['qr-menu','QR Menu','Make your latest menu easy to find.',`<div class="home-menu-preview" aria-hidden="true"><div class="home-menu-brand">MESA<br><small>THE NEIGHBORHOOD TABLE</small></div>${image('senz-app-merienda.webp','')}<div><strong>A little something good.</strong><span>Fresh from the kitchen</span></div></div>`],
    ['booking','Booking','Let customers request a time.',`<div class="home-product-screen">${image('app-screen-bookings.webp','SENZ Booking sample appointment dashboard.',1440,1009)}</div>`],
    ['digital-catalog','Digital Catalog','Show your products. Invite an inquiry.',`<div class="home-catalog-preview" aria-hidden="true"><b>THE CONSIDERED COLLECTION</b><div>${image('senz-catalog-sample.webp','',1254,1254)}</div><span>Objects for everyday living.</span></div>`]
  ];
  return `<main id="main-content">
  ${renderPromotion()}
  <section class="home-opening home-overview" aria-labelledby="hero-title"><div class="home-shell">
    <h2 id="hero-title">Explore SENZ</h2>
    <ol class="home-connection home-image-columns" id="solutions" aria-label="Explore services and company">
      <li><a class="home-image-card" href="services.html"><img src="assets/senz-strategy-v2.webp" width="1400" height="933" alt="" loading="lazy" decoding="async"><div class="home-image-caption"><strong>Communications</strong>${arrow}</div></a></li>
      <li><a class="home-image-card" href="#digital-solutions"><img src="assets/senz-connected-workspace.webp" width="1536" height="1024" alt="" loading="lazy" decoding="async"><div class="home-image-caption"><strong>Digital solutions</strong>${arrow}</div></a></li>
      <li><a class="home-image-card" href="about.html"><img src="assets/senz-signature-glass.webp" width="1536" height="1024" alt="" loading="lazy" decoding="async"><div class="home-image-caption"><strong>About SENZ</strong>${arrow}</div></a></li>
    </ol>
    <div id="who-we-help" class="home-audience"><p>For creators, independent professionals, businesses and organizations in the Philippines.</p></div>
  </div></section>
  <section class="home-rental" id="website-rental" aria-labelledby="rental-heading"><div class="home-shell"><div class="home-section-heading"><div><p class="home-label">Website rental</p><h2 id="rental-heading">Your space.<br>Your next chapter.</h2></div><div><p class="home-lead">A professional home for your work, your business and your next opportunity. Explore a direction that feels like you.</p><div class="button-row">${cta('Explore website rental', 'legit-official-site/')}${textLink('How it works', 'legit-official-site/#how-it-works')}</div></div></div><div class="home-template-grid">${templates.map(([kind,title,description])=>`<a class="home-template-card" href="legit-official-site/?example=${kind === 'business' ? 'business' : 'professional'}#website-examples"><div class="home-template-art">${websitePreview(kind)}</div><div class="home-card-copy"><h3>${title}</h3><p>${description}</p><span class="home-round-arrow">${arrow}</span></div></a>`).join('')}</div><p class="home-note home-sample-note">Fictional design directions. Your content, design, setup, support and renewal terms are agreed in your quote.</p></div></section>
  <section class="home-company-note" id="human-led" aria-label="How SENZ works"><div class="home-shell"><p>Positioning, messaging and the customer experience, planned together.</p>${textLink('Explore our communications work', 'services.html')}</div></section>
  <section class="home-products" id="digital-solutions" aria-labelledby="digital-heading"><div class="home-shell"><div class="home-section-heading"><div><p class="home-label">Digital solutions</p><h2 id="digital-heading">Tools for how<br>your business runs.</h2></div><div><p class="home-lead">Start with the work you need to make easier: counter sales and stock, appointment requests, or showing customers what you sell.</p>${textLink('Explore all products', 'digital-products.html')}</div></div><div class="home-featured-products">${featured.map(([id,title,description,visual])=>{
    const p = find(id);
    return `<a class="home-product-card" href="${esc(p.publicSlug.slice(1))}"><div class="home-product-art">${visual}</div><div class="home-card-copy"><h3>${title}</h3><p>${description}</p><span class="home-product-status">${esc(p.publicStatusLabel)}</span><span class="home-card-link">Explore ${arrow}</span></div></a>`;
  }).join('')}</div><p class="home-availability">Product previews. Ask about scope and availability before making any commitment.</p><details class="home-full-catalog"><summary>Explore the complete product range <span>${catalog.products.length} solutions</span>${icon('chevron')}</summary><div class="home-product-groups">${groups}</div><div class="button-row" id="packages">${cta('Compare products &amp; pricing', 'digital-products.html')}${cta('Help me choose', 'get-started.html', false)}</div></details></div></section>
  <section class="home-app" id="senz-app" aria-labelledby="app-heading"><div class="home-shell home-app-layout"><figure class="home-app-device"><div class="home-phone"><img src="assets/app-screen-crm-mobile.webp" width="390" height="844" loading="lazy" decoding="async" alt="Actual SENZ CRM mobile interface showing sample client follow-ups."></div><figcaption>Actual interface · Sample data</figcaption></figure><div class="home-app-copy"><p class="home-label">SENZ App</p><h2 id="app-heading">All your tools.<br>One workspace.</h2><p class="home-lead">A place for your eligible SENZ tools, assigned to your account when your service is ready and activated.</p><div class="button-row">${cta('Existing client? Start here', 'client-access.html', false)}${textLink('Explore the app', 'digital-products.html')}</div><p class="home-note">${catalog.releaseState === 'released' ? 'Access depends on your activated products and assigned seats.' : 'Public app access is not yet released. Existing clients can follow up on requests and access arrangements.'}</p></div><ul class="home-app-benefits"><li>${icon('grid')}<div><h3>Your licensed tools</h3><p>Access follows your agreed service.</p></div></li><li>${icon('document')}<div><h3>Keep work together</h3><p>One place for the tools you use.</p></div></li><li>${icon('screen')}<div><h3>Desktop or mobile</h3><p>A browser-based workspace.</p></div></li></ul></div></section>
  <section class="home-company-note" id="partnership" aria-label="Partner with SENZ"><div class="home-shell"><p>Work with SENZ to bring digital services to your clients.</p>${textLink('Partner program', 'partner-program.html')}</div></section>
  <section class="home-company-note home-company-last" id="authority-check" aria-labelledby="closing-heading"><div class="home-shell"><div><h2 id="closing-heading">Let’s talk about your project.</h2><p>Tell us your goal. We’ll confirm what’s possible and send a quote if it’s a fit.</p></div>${cta('Email SENZ', 'mailto:info.senz.pr@gmail.com')}</div></section>
  </main>`;
}
