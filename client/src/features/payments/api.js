import { api, unwrap } from '@/lib/api';

export const paymentsApi = {
  /** Where the payment for a won lot stands (the winner or the artist). */
  forAuction: (auctionId, signal) => api.get(`/payments/auctions/${auctionId}`, { signal }).then(unwrap),
  /** Creates (or resumes) the Razorpay order. The amount is decided by the server. */
  createOrder: (auctionId) => api.post('/payments/orders', { auctionId }).then(unwrap),
  /** Hands Checkout's result to the server, which checks its signature. */
  verify: (result) =>
    api
      .post('/payments/verify', {
        razorpay_order_id: result.razorpay_order_id,
        razorpay_payment_id: result.razorpay_payment_id,
        razorpay_signature: result.razorpay_signature,
      })
      .then(unwrap),
};
