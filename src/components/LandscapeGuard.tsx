import React, { useEffect, useState } from "react";
import { Maximize2, RotateCw } from "lucide-react";

type OrientationWithLock = ScreenOrientation & {
  lock?: (orientation: "landscape" | "landscape-primary" | "landscape-secondary" | "portrait") => Promise<void>;
};

export async function tryEnterLandscape(requestFull = true): Promise<boolean> {
  try {
    if (requestFull && document.fullscreenEnabled && !document.fullscreenElement) {
      const el = document.documentElement;
      if (typeof el.requestFullscreen === "function") {
        await el.requestFullscreen().catch(() => {});
      }
    }
    const orientation = window.screen?.orientation as OrientationWithLock | undefined;
    if (orientation && typeof orientation.lock === "function") {
      await orientation.lock("landscape");
      return true;
    }
  } catch {
    // Browsers or sandboxed iframes may reject orientation lock silently
  }
  return false;
}

export const LandscapeGuard: React.FC = () => {
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const check = () => {
      const portrait = window.innerHeight > window.innerWidth && window.innerWidth < 920;
      setIsPortraitMobile(portrait);
      if (!portrait) setDismissed(false);
    };
    check();
    window.addEventListener("resize", check);
    window.addEventListener("orientationchange", check);

    // Try automatic landscape lock silently on mount
    void tryEnterLandscape(false);

    // Also try on the very first user gesture so mobile browsers honor the lock
    const onFirstGesture = () => {
      void tryEnterLandscape(false);
    };
    window.addEventListener("pointerdown", onFirstGesture, { once: true, passive: true });
    window.addEventListener("keydown", onFirstGesture, { once: true });

    return () => {
      window.removeEventListener("resize", check);
      window.removeEventListener("orientationchange", check);
      window.removeEventListener("pointerdown", onFirstGesture);
      window.removeEventListener("keydown", onFirstGesture);
    };
  }, []);

  if (!isPortraitMobile || dismissed) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-[#04090D]/96 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center select-none">
      <div className="relative mb-6 flex items-center justify-center">
        <div className="w-24 h-24 rounded-2xl border-2 border-emerald-400/40 bg-emerald-500/10 flex items-center justify-center">
          <div className="w-9 h-16 rounded-lg border-2 border-amber-300 bg-[#0D161F] flex items-center justify-center animate-rotate-landscape shadow-[0_0_24px_rgba(245,197,66,0.35)]">
            <div className="w-2 h-2 rounded-full bg-emerald-400 mt-auto mb-1.5" />
          </div>
        </div>
        <RotateCw className="w-6 h-6 text-emerald-400 absolute -top-2 -right-2 animate-spin [animation-duration:6s]" />
      </div>

      <h2 className="font-display text-4xl font-extrabold italic tracking-tight text-white">
        MODO HORIZONTAL
      </h2>
      <p className="mt-2 max-w-xs text-sm text-slate-300 leading-relaxed">
        Gira tu dispositivo en horizontal para disfrutar la cancha completa, controles amplios y máxima fluidez.
      </p>

      <div className="mt-6 flex flex-col gap-2.5 w-full max-w-xs">
        <button
          onClick={async () => {
            await tryEnterLandscape(true);
            setTimeout(() => {
              if (window.innerWidth >= window.innerHeight) {
                setDismissed(true);
              }
            }, 300);
          }}
          className="w-full py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display text-xl font-extrabold tracking-wide flex items-center justify-center gap-2 transition-colors"
        >
          <Maximize2 className="w-5 h-5" />
          Activar Pantalla Horizontal
        </button>
        <button
          onClick={() => setDismissed(true)}
          className="w-full py-2 rounded-lg bg-white/10 hover:bg-white/15 text-slate-300 font-display text-base font-bold transition-colors"
        >
          Continuar de todas formas
        </button>
      </div>
    </div>
  );
};
