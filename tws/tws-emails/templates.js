'use strict';
require('./load-env');

// ---------------------------------------------------------------------------
// Every customer email: subject + plain-text version + HTML version with the card.
// Use render(name, { user, order, extra }) to get { subject, html, text }.
// ---------------------------------------------------------------------------

const COLORS = {
  page: '#070b16',
  card: '#0f172a',
  border: '#1f2b4a',
  panel: '#0b1224',
  text: '#f1f4fb',
  body: '#c3cce3',
  muted: '#a3aecb',
  blue: '#2563eb',
  link: '#7aa7ff',
  green: '#10b981',
};
const PILLS = {
  green: { bg: '#0e2b2a', fg: '#34d399' },
  blue: { bg: '#12254d', fg: '#7aa7ff' },
};
const F = 'font-family:Arial,Helvetica,sans-serif;';

const ACTIVATION_STEPS = ['Order placed', 'Customer ID entered', 'Verified', 'Pack sent to your email', 'Downloaded', 'Review (optional)'];
const REFUND_STEPS = ['Refund requested', 'Refund verified', 'Refund issued'];

// Change these to your real page addresses (or set LINK_* in .env).
function links() {
  const site = (process.env.SITE_URL || 'http://localhost:3000').replace(/\/+$/, '');
  return {
    site,
    activate: process.env.LINK_ACTIVATE || site + '/', // activation page (Customer ID step, order status)
    downloads: process.env.LINK_DOWNLOADS || site + '/', // where the customer downloads the pack
    review: process.env.LINK_REVIEW || site + '/', // review page
    security: process.env.LINK_SECURITY || site + '/', // password / account security page
  };
}

function esc(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function firstName(name) {
  return String(name || '').trim().split(/\s+/)[0] || 'there';
}

function paidWith(o) {
  return o.cardBrand && o.cardLast4 ? `${o.cardBrand} ending ${o.cardLast4}` : 'your original payment method';
}

// ---------------------------------------------------------------------------
// The email contents. Each one returns a plain description that the layout below
// turns into both the card (HTML) and the plain-text version.
// ---------------------------------------------------------------------------
const TEMPLATES = {
  // 1. First time someone signs in with their email
  welcome(d) {
    return {
      subject: `Welcome to Trader WorkStation, ${d.first}`,
      preheader: 'Your account is ready.',
      pill: 'Account created',
      title: 'Welcome to Trader WorkStation',
      paragraphs: [
        `Hi ${d.first}, thanks for signing in. Your account is ready, and you are signed in with ${d.email}. Here is how getting your first indicator pack works:`,
      ],
      list: [
        { title: 'Place your order', text: 'Pick your pack and pay securely with Stripe.' },
        { title: 'Add your TradeStation Customer ID', text: 'So the indicator works only on your TradeStation account.' },
        { title: 'Get your pack by email', text: 'We verify your ID, then send your files to your inbox.' },
      ],
      button: { label: 'Explore Trader WorkStation', url: d.L.site },
    };
  },

  // 2. Signed in from a new device. extra: { time, device, location }
  signedIn(d) {
    return {
      subject: 'You are signed in to Trader WorkStation',
      preheader: 'A new sign-in to your account.',
      pill: 'New sign-in',
      pillTone: 'blue',
      title: 'You are signed in',
      paragraphs: [
        `Hi ${d.first}, you just signed in to your Trader WorkStation account with ${d.email}. Here are the details:`,
      ],
      rows: [
        ['Time', d.extra.time || new Date().toUTCString()],
        ['Device', d.extra.device],
        ['Location', d.extra.location],
      ],
      after: ['If this was you, there is nothing to do. If it was not, secure your account now and reply to this email so we can help.'],
      button: { label: 'Secure my account', url: d.L.security },
    };
  },

  // 3. Order placed. order: { id, date }
  orderPlaced(d) {
    return {
      subject: `We have your order, ${d.first} (Order ${d.order.id})`,
      preheader: 'One last step: add your TradeStation Customer ID.',
      pill: 'Order placed',
      title: 'We have your order',
      paragraphs: [
        `Hi ${d.first}, thank you for your order ${d.order.id}${d.order.date ? ', placed on ' + d.order.date : ''}. One last step: add your TradeStation Customer ID so the indicator works only on your TradeStation account.`,
      ],
      steps: { labels: ACTIVATION_STEPS, current: 2, tag: 'Your next step' },
      button: { label: 'Add my Customer ID', url: d.L.activate },
    };
  },

  // 4. Stripe confirmed the payment. order: { id, product, amount, cardBrand, cardLast4, date, receiptUrl }
  paymentReceived(d) {
    const o = d.order;
    return {
      subject: `Payment received, thank you (Order ${o.id})`,
      preheader: 'Your Stripe payment went through.',
      pill: 'Payment received',
      title: 'Payment received, thank you',
      paragraphs: [`Hi ${d.first}, Stripe has confirmed your payment. Here is your receipt:`],
      rows: [
        ['Order ID', o.id],
        ['Product', o.product],
        ['Amount paid', o.amount],
        ['Paid with', o.cardBrand && o.cardLast4 ? `${o.cardBrand} ending ${o.cardLast4}` : ''],
        ['Date', o.date],
      ],
      after: ['What is next: add your TradeStation Customer ID. We will verify it and email your pack.'],
      button: { label: 'Add my Customer ID', url: d.L.activate },
      link: o.receiptUrl ? { label: 'View Stripe receipt', url: o.receiptUrl } : null,
    };
  },

  // 5. Customer entered their Customer ID. order: { id, customerId }
  customerIdEntered(d) {
    return {
      subject: 'We received your Customer ID',
      preheader: 'We are verifying it now.',
      pill: 'Customer ID received',
      pillTone: 'blue',
      title: 'We received your Customer ID',
      paragraphs: [
        `Hi ${d.first}, you entered TradeStation Customer ID ${d.order.customerId} for order ${d.order.id}. Our team is now verifying it, and we will email you as soon as it is done.`,
      ],
      steps: { labels: ACTIVATION_STEPS, current: 3, tag: 'In progress' },
      after: ['Entered it wrong? Reply to this email with the correct number and we will fix it.'],
      button: { label: 'View my order status', url: d.L.activate },
    };
  },

  // 6. Customer ID verified. order: { id, customerId }
  customerIdVerified(d) {
    return {
      subject: 'Your Customer ID is verified',
      preheader: 'We are getting your pack ready.',
      pill: 'Customer ID verified',
      title: 'Your Customer ID is verified',
      paragraphs: [
        `Good news, ${d.first}. TradeStation Customer ID ${d.order.customerId} has been verified for order ${d.order.id}. We are getting your pack ready and will email it to ${d.email} shortly.`,
      ],
      steps: { labels: ACTIVATION_STEPS, current: 4, tag: 'Coming up next' },
      button: { label: 'View my order status', url: d.L.activate },
    };
  },

  // 7. Pack sent
  packSent(d) {
    return {
      subject: 'Your Trader WorkStation pack is in your inbox',
      preheader: 'Check your inbox (and spam folder).',
      pill: 'Pack sent',
      title: 'Your pack is in your inbox',
      paragraphs: [
        `Hi ${d.first}, we have sent your Trader WorkStation pack to ${d.email}. Cannot see it? Check your spam or promotions folder. Download the files and follow the install steps inside.`,
      ],
      steps: { labels: ACTIVATION_STEPS, current: 5, tag: 'Your next step' },
      button: { label: 'Go to my downloads', url: d.L.downloads },
      footerNote: 'Need help installing? Just reply to this email.',
    };
  },

  // 8. Customer downloaded the pack. order.isFirstOrder = false changes the wording for repeat customers.
  orderCompleted(d) {
    const first = d.order.isFirstOrder !== false;
    return {
      subject: first ? 'Your first order with TWS is completed successfully' : 'Your order with TWS is completed successfully',
      preheader: 'Thank you for trusting us.',
      pill: 'Order completed',
      title: first ? 'Your first order with TWS is completed successfully' : 'Your order with TWS is completed successfully',
      paragraphs: [
        `Hi ${d.first}, you have downloaded your pack, which means your ${first ? 'first ' : ''}order with Trader WorkStation is complete. Thank you for trusting us. If you have a minute, we would love to hear how it went.`,
      ],
      steps: { labels: ACTIVATION_STEPS, current: 6, tag: 'Optional' },
      button: { label: 'Write a review', url: d.L.review },
    };
  },

  // 9. Refund verified. order: { id, amount, cardBrand, cardLast4 }
  refundVerified(d) {
    const o = d.order;
    return {
      subject: 'Your refund is verified: expect it in 2 to 3 working days',
      preheader: 'Your refund will arrive within 2 to 3 working days.',
      pill: 'Refund verified',
      title: 'Your refund is verified',
      paragraphs: [
        `Hi ${d.first}, we have verified your refund request for order ${o.id}. The amount will be refunded to ${paidWith(o)} within 2 to 3 working days.`,
      ],
      rows: [
        ['Order ID', o.id],
        ['Refund amount', o.amount],
        ['Refunded to', paidWith(o)],
        ['Expected', 'Within 2 to 3 working days'],
      ],
      steps: { labels: REFUND_STEPS, current: 3, tag: '2 to 3 working days' },
      footerNote: 'We will email you again as soon as the refund is issued. Questions? Just reply to this email.',
    };
  },

  // 10. Refund issued. order: { id, amount, cardBrand, cardLast4, refundDate }
  refundIssued(d) {
    const o = d.order;
    return {
      subject: `We have refunded your payment (Order ${o.id})`,
      preheader: 'Your refund has been issued.',
      pill: 'Refund issued',
      title: 'We have refunded your payment',
      paragraphs: [
        `Hi ${d.first}, we have refunded ${o.amount || 'your payment'} for order ${o.id} to ${paidWith(o)}. Depending on your bank, it may take a little longer to show on your statement.`,
      ],
      rows: [
        ['Order ID', o.id],
        ['Amount refunded', o.amount],
        ['Refunded to', paidWith(o)],
        ['Date refunded', o.refundDate],
      ],
      steps: { labels: REFUND_STEPS, current: 4, tag: '' },
      footerNote: 'We are sorry it did not work out this time. If there is anything we could have done better, reply to this email, we read every message.',
    };
  },
};

// ---------------------------------------------------------------------------
// Layout: turns a description into the HTML card (email-safe: tables + inline styles)
// ---------------------------------------------------------------------------
function paragraphHtml(text) {
  return `<p style="margin:0;font-size:15px;line-height:1.6;color:${COLORS.body};${F}">${esc(text)}</p>`;
}

function listHtml(items) {
  const rows = items
    .map(
      (it, i) => `<tr>
<td width="28" valign="top" style="padding:0 0 14px 0;"><div style="width:26px;height:26px;line-height:26px;border-radius:14px;border:1px solid ${COLORS.blue};color:${COLORS.link};font-size:13px;font-weight:bold;text-align:center;${F}">${i + 1}</div></td>
<td valign="top" style="padding:0 0 14px 14px;${F}"><div style="font-size:15px;font-weight:bold;color:${COLORS.text};">${esc(it.title)}</div><div style="font-size:14px;line-height:1.5;color:${COLORS.muted};">${esc(it.text)}</div></td>
</tr>`
    )
    .join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table>`;
}

function rowsHtml(rows) {
  const shown = rows.filter((r) => r[1]);
  if (!shown.length) return '';
  const body = shown
    .map((r, i) => {
      const top = i ? `border-top:1px solid ${COLORS.border};` : '';
      return `<tr>
<td style="padding:12px 16px;background:${COLORS.panel};${top}font-size:14px;color:${COLORS.muted};${F}">${esc(r[0])}</td>
<td align="right" style="padding:12px 16px;background:${COLORS.panel};${top}font-size:14px;font-weight:bold;color:${COLORS.text};${F}">${esc(r[1])}</td>
</tr>`;
    })
    .join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${COLORS.border};border-radius:12px;border-collapse:separate;overflow:hidden;">${body}</table>`;
}

function stepsHtml(st) {
  const rows = st.labels
    .map((label, i) => {
      const n = i + 1;
      const done = n < st.current;
      const cur = n === st.current;
      const bg = done ? COLORS.green : cur ? COLORS.blue : COLORS.card;
      const border = done ? COLORS.green : cur ? COLORS.blue : '#3a4a72';
      const fg = done ? '#04281d' : cur ? '#ffffff' : COLORS.muted;
      const mark = done ? '&#10003;' : String(n);
      const labelColor = done || cur ? COLORS.text : COLORS.muted;
      const tag = cur && st.tag ? esc(st.tag) : '';
      return `<tr>
<td width="28" style="padding:3px 0;"><div style="width:26px;height:26px;line-height:26px;border-radius:14px;border:1px solid ${border};background:${bg};color:${fg};font-size:13px;font-weight:bold;text-align:center;${F}">${mark}</div></td>
<td style="padding:3px 0 3px 14px;font-size:15px;font-weight:${cur ? 'bold' : 'normal'};color:${labelColor};${F}">${esc(label)}</td>
<td align="right" style="padding:3px 0;font-size:12px;font-weight:bold;color:${COLORS.link};${F}">${tag}</td>
</tr>`;
    })
    .join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table>`;
}

function buttonHtml(button, link) {
  const btn = `<a href="${esc(button.url)}" style="display:inline-block;padding:14px 24px;border-radius:10px;background:${COLORS.blue};color:#ffffff;font-size:15px;font-weight:bold;text-decoration:none;${F}">${esc(button.label)}</a>`;
  const extra = link ? `<a href="${esc(link.url)}" style="display:inline-block;margin-left:20px;color:${COLORS.link};font-size:14px;font-weight:bold;${F}">${esc(link.label)}</a>` : '';
  return btn + extra;
}

function footerText(c) {
  const parts = [c.footerNote || 'Need help? Just reply to this email.', 'Trader WorkStation'];
  if (process.env.BUSINESS_ADDRESS) parts.push(process.env.BUSINESS_ADDRESS);
  return parts.join(' · ');
}

function renderHtml(c) {
  const pill = PILLS[c.pillTone || 'green'];
  const blocks = [];

  blocks.push(`<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td width="40" height="40" align="center" bgcolor="${COLORS.blue}" style="border-radius:10px;color:#ffffff;font-size:14px;font-weight:bold;${F}">TWS</td>
<td style="padding-left:12px;font-size:15px;font-weight:bold;color:${COLORS.text};${F}">Trader WorkStation</td>
</tr></table>`);
  blocks.push(`<span style="display:inline-block;padding:6px 12px;border-radius:999px;background:${pill.bg};color:${pill.fg};font-size:12px;font-weight:bold;${F}">${esc(c.pill)}</span>`);
  blocks.push(`<h1 style="margin:0;font-size:26px;line-height:1.25;color:${COLORS.text};${F}">${esc(c.title)}</h1>`);
  (c.paragraphs || []).forEach((p) => blocks.push(paragraphHtml(p)));
  if (c.list) blocks.push(listHtml(c.list));
  if (c.rows) {
    const r = rowsHtml(c.rows);
    if (r) blocks.push(r);
  }
  if (c.steps) blocks.push(stepsHtml(c.steps));
  (c.after || []).forEach((p) => blocks.push(paragraphHtml(p)));
  if (c.button) blocks.push(buttonHtml(c.button, c.link));
  blocks.push(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="border-top:1px solid ${COLORS.border};padding-top:16px;font-size:13px;line-height:1.6;color:${COLORS.muted};${F}">${esc(footerText(c))}</td></tr></table>`);

  const rows = blocks.map((b) => `<tr><td style="padding-bottom:20px;">${b}</td></tr>`).join('\n');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(c.subject)}</title>
</head>
<body style="margin:0;padding:0;background:${COLORS.page};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(c.preheader || '')}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${COLORS.page}">
<tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" bgcolor="${COLORS.card}" style="width:100%;max-width:600px;background:${COLORS.card};border:1px solid ${COLORS.border};border-radius:16px;">
<tr><td style="padding:32px 32px 12px 32px;${F}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${rows}
</table>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

function renderText(c) {
  const lines = [c.title, ''];
  (c.paragraphs || []).forEach((p) => lines.push(p, ''));
  if (c.list) {
    c.list.forEach((it, i) => lines.push(`${i + 1}. ${it.title} - ${it.text}`));
    lines.push('');
  }
  if (c.rows) {
    const shown = c.rows.filter((r) => r[1]);
    if (shown.length) {
      shown.forEach((r) => lines.push(`${r[0]}: ${r[1]}`));
      lines.push('');
    }
  }
  if (c.steps) {
    c.steps.labels.forEach((label, i) => {
      const n = i + 1;
      const mark = n < c.steps.current ? '[x]' : n === c.steps.current ? '[>]' : '[ ]';
      lines.push(`${mark} ${label}${n === c.steps.current && c.steps.tag ? ' (' + c.steps.tag + ')' : ''}`);
    });
    lines.push('');
  }
  (c.after || []).forEach((p) => lines.push(p, ''));
  if (c.button) lines.push(`${c.button.label}: ${c.button.url}`);
  if (c.link) lines.push(`${c.link.label}: ${c.link.url}`);
  lines.push('', '--', footerText(c));
  return lines.join('\n');
}

// ---------------------------------------------------------------------------
function render(name, { user, order, extra } = {}) {
  const build = TEMPLATES[name];
  if (!build) throw new Error('Unknown email: ' + name);
  if (!user || !user.email) throw new Error('user.email is required');
  const d = {
    user,
    email: user.email,
    first: firstName(user.name),
    order: order || {},
    extra: extra || {},
    L: links(),
  };
  const c = build(d);
  return { subject: c.subject, html: renderHtml(c), text: renderText(c) };
}

module.exports = { render, NAMES: Object.keys(TEMPLATES), firstName };
