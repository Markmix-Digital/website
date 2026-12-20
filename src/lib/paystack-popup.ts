// Browser side: opens Paystack's secure payment popup over our own page (card, mobile money, bank).
// The server creates the transaction first (it holds the secret key) and sends us its access code.
const SRC = 'https://js.paystack.co/v2/inline.js';
let loading: Promise<any> | null = null;

/** Load Paystack's popup script once (it's only fetched when someone is about to pay). */
export function loadPaystack(): Promise<any> {
  const w = window as any;
  if (w.PaystackPop) return Promise.resolve(w.PaystackPop);
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SRC;
    s.async = true;
    s.onload = () => (w.PaystackPop ? resolve(w.PaystackPop) : reject(new Error('Paystack did not load')));
    s.onerror = () => { loading = null; reject(new Error('Paystack did not load')); };
    document.head.appendChild(s);
  });
  return loading;
}

/** Start loading early (e.g. when the visitor picks an amount) so the popup opens instantly. */
export const warmPaystack = () => { loadPaystack().catch(() => {}); };

export interface PopupResult { status: 'success' | 'cancel'; reference?: string }

/** Open the popup for a transaction the server already created. Resolves when it's paid or closed. */
export async function openPaystack(accessCode: string): Promise<PopupResult> {
  const PaystackPop = await loadPaystack();
  return new Promise((resolve, reject) => {
    const popup = new PaystackPop();
    popup.resumeTransaction(accessCode, {
      onSuccess: (t: { reference?: string }) => resolve({ status: 'success', reference: t?.reference }),
      onCancel: () => resolve({ status: 'cancel' }),
      onError: (e: { message?: string }) => reject(new Error(e?.message || 'Payment could not start')),
    });
  });
}
