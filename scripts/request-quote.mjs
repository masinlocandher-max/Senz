const inbox = 'info.senz.pr@gmail.com';
export const quoteEmail = (subject, body) =>
  `mailto:${inbox}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
export const creatorQuote = quoteEmail('Creator website rental quote', 'Hello SENZ, I’d like a quote for a creator website.\r\n\r\nName or creator handle:\r\nLink to my work:\r\nType of brand deals or bookings I accept:\r\nTarget launch date (if any):\r\n');
