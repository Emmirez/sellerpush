/** Labels are translation keys (rendered by RecordManager in the member's language). */
export const SALES_FIELDS = [
  { key: 'date', label: 'st.date', type: 'date', required: true },
  { key: 'product', label: 'st.productSku', type: 'text', required: true },
  { key: 'marketplace', label: 'st.marketplace', type: 'text', default: 'Direct' },
  { key: 'hour', label: 'st.hour', type: 'number' },
  { key: 'orders', label: 'st.orders', type: 'number', required: true },
  { key: 'units', label: 'st.unitsOrdered', type: 'number', required: true },
  { key: 'salesValue', label: 'st.salesValueUsd', type: 'number', required: true },
  { key: 'sessions', label: 'st.sessions', type: 'number' },
];

export function sumBy(rows, key) {
  return rows.reduce((s, r) => s + Number(r[key] || 0), 0);
}

export function groupBy(rows, keyFn) {
  const m = new Map();
  rows.forEach((r) => { const k = keyFn(r); m.set(k, [...(m.get(k) || []), r]); });
  return m;
}
