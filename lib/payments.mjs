/** payments.mjs — online payment through Razorpay. Off unless both keys are set. */
import crypto from 'crypto';

export const paymentKey = () => process.env.RAZORPAY_KEY_ID || '';
export const paymentsOn = () => Boolean(paymentKey() && process.env.RAZORPAY_KEY_SECRET);

const signed = (text, secret, signature) => {
  if (!secret || typeof signature !== 'string') return false;
  const want = Buffer.from(crypto.createHmac('sha256', secret).update(text).digest('hex'));
  const got = Buffer.from(signature);
  return got.length === want.length && crypto.timingSafeEqual(got, want);
};

/** Signature the checkout window returns after a payment. */
export const checkoutSignatureOk = (orderId, paymentId, signature) => signed(`${orderId}|${paymentId}`, process.env.RAZORPAY_KEY_SECRET, signature);
/** Signature on Razorpay's own message to our server. `raw` is the unparsed body. */
export const webhookSignatureOk = (raw, signature) => signed(raw, process.env.RAZORPAY_WEBHOOK_SECRET, signature);

/** `rupees` is taken from our database, never from the browser. */
export async function createPaymentOrder(rupees, receipt) {
  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Basic ${Buffer.from(`${paymentKey()}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64')}`,
    },
    body: JSON.stringify({ amount: rupees * 100, currency: 'INR', receipt, payment_capture: 1 }),
    signal: AbortSignal.timeout(10_000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.id) throw new Error(data.error?.description || `Razorpay answered ${res.status}`);
  return data.id;
}
