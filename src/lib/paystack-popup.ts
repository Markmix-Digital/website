// Browser side: opens Paystack's secure payment popup over our own page (card, mobile money, bank).
// The server creates the transaction first (it holds the secret key) and sends us its access code.
//
// Speed: as soon as the page is idle we connect to Paystack, load its script and wake our own server,
// so pressing "Donate" / "Pay now" only has to wait for the payment itself to be created.
const SRC = 'https://js.paystack.co/v2/inline.js';
let loading: Promise<any> | null = null;

/** Load Paystack's popup script once. */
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

let warmed = false;
/** Get everything ready ahead of time: connections, Paystack's script and our server. Safe to call often. */
export function warmPaystack() {
  if (warmed) return;
  warmed = true;
  for (const href of ['https://js.paystack.co', 'https://checkout.paystack.com', 'https://api.paystack.co']) {
    const l = document.createElement('link');
    l.rel = 'preconnect'; l.href = href; l.crossOrigin = '';
    document.head.appendChild(l);
  }
  loadPaystack().catch(() => {});
  fetch('/api/donate/warm', { cache: 'no-store' }).catch(() => {});
}

/** Start getting ready as soon as the page has finished loading (without slowing the page down). */
export function warmWhenIdle() {
  const go = () => warmPaystack();
  if ('requestIdleCallback' in window) (window as any).requestIdleCallback(go, { timeout: 2500 });
  else setTimeout(go, 1200);
}

// A full-screen "Opening secure payment…" cover, shown the moment the button is pressed.
let cover: HTMLDivElement | null = null;
export function showOpening(text = 'Opening secure payment…') {
  if (!cover) {
    cover = document.createElement('div');
    cover.setAttribute('role', 'status');
    cover.style.cssText = 'position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;background:rgba(5,8,20,.55);backdrop-filter:blur(2px);color:#fff;font:600 1rem/1.4 system-ui,sans-serif;';
    cover.innerHTML = '<div style="display:grid;justify-items:center;gap:.9rem;padding:1.4rem 1.8rem;border-radius:16px;background:rgba(15,20,40,.92);box-shadow:0 10px 40px rgba(0,0,0,.4)"><span style="width:34px;height:34px;border-radius:50%;border:3px solid rgba(255,255,255,.25);border-top-color:#fff;animation:mmspin .8s linear infinite"></span><span data-t></span><span style="font-weight:400;font-size:.85rem;opacity:.75">🔒 Secured by Paystack</span></div><style>@keyframes mmspin{to{transform:rotate(360deg)}}</style>';
  }
  cover.querySelector('[data-t]')!.textContent = text;
  if (!cover.isConnected) document.body.appendChild(cover);
}
export function hideOpening() { cover?.remove(); }

export interface PopupResult { status: 'success' | 'cancel'; reference?: string }

/** Open the popup for a transaction the server already created. Resolves when it's paid or closed. */
export async function openPaystack(accessCode: string): Promise<PopupResult> {
  const PaystackPop = await loadPaystack();
  return new Promise((resolve, reject) => {
    const done = setTimeout(hideOpening, 10_000); // never leave the cover up
    const end = () => { clearTimeout(done); hideOpening(); };
    const popup = new PaystackPop();
    popup.resumeTransaction(accessCode, {
      onLoad: end,
      onSuccess: (t: { reference?: string }) => { end(); resolve({ status: 'success', reference: t?.reference }); },
      onCancel: () => { end(); resolve({ status: 'cancel' }); },
      onError: (e: { message?: string }) => { end(); reject(new Error(e?.message || 'Payment could not start')); },
    });
  });
}
