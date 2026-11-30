import { useCallback, useEffect, useRef, useState } from 'react';
import { paymentsApi } from './api';
import { loadCheckout } from './loadCheckout';

/**
 * Pays for a won lot with Razorpay Checkout:
 * create the order on the server → open Checkout → send its result to the server to verify.
 * phase: idle → opening → checkout → verifying → paid (or back to idle with an error).
 */
export function usePayForLot(auctionId, { onPaid } = {}) {
  const [state, setState] = useState({ phase: 'idle', error: '' });
  const onPaidRef = useRef(onPaid);
  useEffect(() => {
    onPaidRef.current = onPaid;
  });

  const pay = useCallback(async () => {
    setState({ phase: 'opening', error: '' });
    try {
      const [order, Razorpay] = await Promise.all([paymentsApi.createOrder(auctionId), loadCheckout()]);

      const checkout = new Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: 'ArtBid',
        description: order.description,
        prefill: order.prefill,
        notes: { auctionId },
        theme: { color: '#c9a24d' },
        handler: async (result) => {
          setState({ phase: 'verifying', error: '' });
          try {
            const summary = await paymentsApi.verify(result);
            setState({ phase: 'paid', error: '' });
            onPaidRef.current?.(summary);
          } catch (err) {
            setState({
              phase: 'idle',
              error: err.message || "We couldn't confirm the payment yet. If money was taken, it will be confirmed shortly.",
            });
          }
        },
        modal: {
          confirm_close: true,
          // closed without paying: keep any error from a failed attempt so it stays visible
          ondismiss: () => setState((current) => (current.phase === 'checkout' ? { ...current, phase: 'idle' } : current)),
        },
      });
      // a failed attempt keeps Checkout open so the collector can try another way
      checkout.on('payment.failed', (response) =>
        setState({ phase: 'checkout', error: response?.error?.description || 'The payment failed. You can try again.' })
      );
      setState({ phase: 'checkout', error: '' });
      checkout.open();
    } catch (err) {
      setState({ phase: 'idle', error: err.message || "We couldn't start the payment. Please try again." });
    }
  }, [auctionId]);

  const { phase, error } = state;
  return { phase, error, pay, busy: phase === 'opening' || phase === 'checkout' || phase === 'verifying' };
}
