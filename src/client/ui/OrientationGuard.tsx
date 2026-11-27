import { useEffect, useState } from 'react';

export function OrientationGuard() {
  const [isPortrait, setIsPortrait] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const check = () => {
      const portrait = window.innerHeight > window.innerWidth && window.innerWidth < 900;
      setIsPortrait(portrait);
      if (!portrait) setDismissed(false);
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  const enterLandscapeFullscreen = async () => {
    try {
      const el = document.documentElement;
      if (!document.fullscreenElement && el.requestFullscreen) {
        await el.requestFullscreen();
      }
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (o: string) => Promise<void>;
      };
      if (orientation?.lock) {
        await orientation.lock('landscape');
      }
    } catch {
      // iOS Safari does not support orientation.lock; user rotates physically
    }
  };

  if (!isPortrait || dismissed) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-sky-500/95 text-white p-6 text-center backdrop-blur-md">
      <div className="chubby-card text-slate-800 rounded-3xl p-6 max-w-sm w-full flex flex-col items-center gap-4">
        <div className="w-16 h-12 rounded-xl border-4 border-amber-500 bg-amber-100 flex items-center justify-center animate-bounce">
          <span className="font-display font-bold text-amber-700 text-sm">16:9</span>
        </div>
        <h2 className="font-display text-2xl font-bold text-slate-900">
          Putar HP ke Mode Landscape!
        </h2>
        <p className="text-sm font-semibold text-slate-600 leading-snug">
          Monopoly Party! dirancang khusus untuk layar horizontal agar papan 3D Nusantara terlihat luas dan jempol nyaman bermain.
        </p>
        <button
          type="button"
          onClick={enterLandscapeFullscreen}
          className="chubby-btn w-full py-3 px-5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-display font-bold text-base border-b-4 border-emerald-700 cursor-pointer"
        >
          Putar &amp; Fullscreen Landscape
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="text-xs font-bold text-slate-400 underline cursor-pointer"
        >
          Lanjutkan tetap di mode ini
        </button>
      </div>
    </div>
  );
}
