import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import AmazonTicker from '../landing/AmazonTicker.jsx';

/** Amazon prices ticker for the member dashboard — same items and settings as the landing page (Admin → CMS → Ticker). */
let cached = null;
export default function DashboardTicker() {
  const [ticker, setTicker] = useState(cached);
  useEffect(() => {
    let alive = true;
    api.get('/public/content').then((r) => { cached = r.ticker; if (alive) setTicker(r.ticker); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  return <AmazonTicker ticker={ticker} compact />;
}