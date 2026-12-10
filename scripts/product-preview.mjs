import { existsSync } from 'node:fs';

const products = [
  ['Booking Desk', 'Keep event inquiries and follow-ups together.', '#booking-desk'],
  ['QR Menu', 'Let guests browse your menu at the table.', 'products/qr-menu.html'],
  ['Digital Catalog', 'Share your collection and invite product inquiries.', 'products/digital-catalog.html']
];

export function productLinks() {
  return `<nav class="preview-products" aria-label="Explore self-serve product previews">${products.map(([name, summary, href]) =>
    `<a href="${href}"><strong>${name}</strong><span>${summary}</span><i aria-hidden="true">↗</i></a>`).join('')}</nav>`;
}

export function bookingFigure(variant) {
  const hero = variant === 'hero';
  const asset = hero ? 'booking-desk-hero.webp' : 'booking-desk-detail.webp';
  const artwork = existsSync(new URL('../assets/' + asset, import.meta.url))
    ? `<img class="desk-art" src="assets/${asset}" alt="" width="${hero ? 1440 : 960}" height="${hero ? 810 : 640}" decoding="async">` : '';
  if (artwork) return `<figure class="desk-photo">${artwork}<figcaption>Booking Desk · Illustrative preview</figcaption></figure>`;
  return `<figure class="desk-figure"><div class="desk-sheet"><p class="desk-label">Booking Desk</p><strong>Garden reception</strong>
    <dl><div><dt>Event date</dt><dd>18 April</dd></div><div><dt>Venue</dt><dd>Casa Flora</dd></div><div><dt>Client budget</dt><dd>₱45,000</dd></div></dl>
    <p class="desk-follow">Next follow-up <b>Send proposal</b></p></div><figcaption>Illustrative inquiry · Sample data</figcaption></figure>`;
}
