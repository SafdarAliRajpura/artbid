const CHECKOUT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';

let loading = null;

/**
 * Razorpay's Checkout script, loaded only when someone is about to pay (never on other pages).
 * Resolves to window.Razorpay. A failed load can be retried.
 */
export function loadCheckout() {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = CHECKOUT_SRC;
    script.async = true;
    script.onload = () => (window.Razorpay ? resolve(window.Razorpay) : reject(new Error('Razorpay did not load')));
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error("We couldn't load the secure payment window. Please check your connection and try again."));
    };
    document.head.append(script);
  });
  return loading;
}
