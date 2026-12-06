import './fonts';
import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { refreshShared } from './services/sharedData';

const root = createRoot(document.getElementById('root')!);
async function start() {
  root.render(<p className="p-8" dir="rtl">در حال بارگذاری…</p>);
  try {
    await refreshShared();
    root.render(<StrictMode><App /></StrictMode>);
    const refresh = () => { void refreshShared().catch(() => { /* Retain the last confirmed snapshot while offline. */ }); };
    window.setInterval(refresh,15000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  } catch {
    root.render(<div className="p-8" dir="rtl"><p role="alert">دریافت اطلاعات ممکن نشد. اتصال را بررسی و دوباره تلاش کنید.</p><button type="button" className="underline mt-4" onClick={() => void start()}>تلاش دوباره</button></div>);
  }
}
void start();
