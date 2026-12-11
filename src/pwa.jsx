import { useEffect, useState } from 'react';

const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export function InstallApp({ prefs, setPrefs, banner = false }) {
  const [prompt, setPrompt] = useState(window.langkahInstallPrompt);
  const [standalone, setStandalone] = useState(installed);
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  useEffect(() => {
    const ready = () => setPrompt(window.langkahInstallPrompt);
    const done = () => setStandalone(true);
    const query = matchMedia('(display-mode: standalone)');
    const change = () => setStandalone(installed());
    window.addEventListener('langkah-install-ready', ready);
    window.addEventListener('appinstalled', done);
    query.addEventListener('change', change);
    return () => {
      window.removeEventListener('langkah-install-ready', ready);
      window.removeEventListener('appinstalled', done);
      query.removeEventListener('change', change);
    };
  }, []);
  if (standalone || (!prompt && !ios) || (banner && prefs.installDismissed)) return null;
  async function install() {
    if (!prompt) return;
    await prompt.prompt();
    await prompt.userChoice;
    window.langkahInstallPrompt = null;
    setPrompt(null);
    if (banner) setPrefs({installDismissed:true});
  }
  return <div className={banner ? 'pwa-banner' : 'setting-row'}>
    {ios ? <p>Pasang aplikasi melalui Bagikan → Tambah ke Layar Utama.</p>
      : <button className="button primary" onClick={install}>Pasang aplikasi</button>}
    {banner && <button className="button quiet" onClick={() => setPrefs({installDismissed:true})} aria-label="Tutup ajakan pemasangan">Nanti</button>}
  </div>;
}

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  window.langkahInstallPrompt = event;
  window.dispatchEvent(new Event('langkah-install-ready'));
});

export function PwaUpdate() {
  const [worker, setWorker] = useState(null);
  useEffect(() => {
    if (!import.meta.env.PROD || location.protocol !== 'https:' || !('serviceWorker' in navigator)) return;
    let disposed = false, refreshing = false;
    const change = () => {
      if (refreshing) location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', change);
    navigator.serviceWorker.register('/sw.js', {updateViaCache:'none'}).then(registration => {
      const show = () => { if (!disposed && registration.waiting) setWorker(registration.waiting); };
      show();
      registration.addEventListener('updatefound', () => {
        const next = registration.installing;
        next?.addEventListener('statechange', () => { if (next.state === 'installed') show(); });
      });
    }).catch(() => {});
    window.langkahApplyUpdate = () => { refreshing = true; };
    return () => { disposed = true; navigator.serviceWorker.removeEventListener('controllerchange', change); };
  }, []);
  return worker && <div className="pwa-update" role="status">Versi baru tersedia · <button className="button primary" onClick={() => {
    window.langkahApplyUpdate?.();
    worker.postMessage('SKIP_WAITING');
  }}>Muat ulang</button></div>;
}
