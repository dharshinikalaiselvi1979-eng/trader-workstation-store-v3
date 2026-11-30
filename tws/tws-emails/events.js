'use strict';
// One function per step. Call each one from your website code at the moment it happens.
//
//   user  = { name, email }
//   order = { id, product, amount: '$99.00', cardBrand, cardLast4, date, customerId,
//             receiptUrl, refundDate, isFirstOrder }
//
// Every email that belongs to an order is sent only once per order, so calling a function
// twice by mistake (for example a repeated Stripe webhook) will not email the customer twice.

const { render } = require('./templates');
const { sendMail } = require('./mailer');
const { hasSent, markSent } = require('./sent-log');

async function send(name, data, dedupeKey) {
  if (dedupeKey && hasSent(dedupeKey)) return { skipped: true };
  const { subject, html, text } = render(name, data);
  const result = await sendMail({ to: data.user.email, subject, html, text });
  if (dedupeKey) markSent(dedupeKey);
  return { sent: true, result };
}

module.exports = {
  // 1. first time someone signs in with their email
  sendWelcome: (user) => send('welcome', { user }, `welcome:${user.email}`),

  // 2. signed in from a new device. extra = { time, device, location }
  sendSignedIn: (user, extra) => send('signedIn', { user, extra }),

  // 3. order placed
  sendOrderPlaced: (user, order) => send('orderPlaced', { user, order }, `order-placed:${order.id}`),

  // 4. Stripe payment confirmed
  sendPaymentReceived: (user, order) => send('paymentReceived', { user, order }, `payment:${order.id}`),

  // 5. customer entered their TradeStation Customer ID
  sendCustomerIdEntered: (user, order) => send('customerIdEntered', { user, order }, `id-entered:${order.id}:${order.customerId}`),

  // 6. you clicked Verify on the Customer ID
  sendCustomerIdVerified: (user, order) => send('customerIdVerified', { user, order }, `id-verified:${order.id}`),

  // 7. pack sent to the customer's email
  sendPackSent: (user, order) => send('packSent', { user, order }, `pack-sent:${order.id}`),

  // 8. customer downloaded the pack: "your first order with TWS is completed successfully"
  sendOrderCompleted: (user, order) => send('orderCompleted', { user, order }, `completed:${order.id}`),

  // 9. refund verified (2 to 3 working days)
  sendRefundVerified: (user, order) => send('refundVerified', { user, order }, `refund-verified:${order.id}`),

  // 10. refund issued
  sendRefundIssued: (user, order) => send('refundIssued', { user, order }, `refund-issued:${order.id}`),
};
