/** wa.me needs the number in international form without "+": 0244 123 456 → 233244123456 (Ghana). */
export function waNumber(raw: string | undefined | null): string {
  let n = String(raw || '').replace(/\D/g, '');
  if (n.startsWith('00')) n = n.slice(2);
  else if (n.length === 10 && n.startsWith('0')) n = '233' + n.slice(1);
  return n;
}
export const waUrl = (raw: string | undefined | null, text?: string) => {
  const n = waNumber(raw);
  return n ? `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ''}` : '';
};
