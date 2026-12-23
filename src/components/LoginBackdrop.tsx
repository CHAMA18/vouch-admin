import { useEffect, useRef, useState } from 'react';

const SOURCE = {
  video: '/media/admin-login-backdrop.mp4',
  poster: '/media/admin-login-backdrop-poster.webp',
};

type NetworkInformationLike = { saveData?: boolean; effectiveType?: string };

function connectionAllowsVideo(): boolean {
  if (typeof navigator === 'undefined') return false;
  const connection = (navigator as Navigator & { connection?: NetworkInformationLike }).connection;
  if (!connection) return true;
  if (connection.saveData) return false;
  const type = String(connection.effectiveType || '');
  return !(type.includes('2g') || type === 'slow-2g');
}

// Animated command-centre backdrop for the operator sign-in panel. The poster
// paints at once. The video loads only on large screens when it can play, and
// only if the visitor has not asked for less motion.
export function LoginBackdrop() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [shouldLoad, setShouldLoad] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const node = wrapRef.current;
    if (!node) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const desktop = window.matchMedia('(min-width: 1024px)');
    let visible = false;
    let cancelled = false;

    const update = () => {
      if (cancelled) return;
      const allowed = visible && desktop.matches && !reduce.matches && connectionAllowsVideo() && !document.hidden;
      setShouldLoad(allowed);
    };

    const observer = 'IntersectionObserver' in window
      ? new IntersectionObserver((entries) => {
          visible = Boolean(entries[0]?.isIntersecting);
          update();
        }, { threshold: 0.05 })
      : null;
    if (observer) observer.observe(node);
    else { visible = true; update(); }

    const onChange = () => update();
    reduce.addEventListener?.('change', onChange);
    desktop.addEventListener?.('change', onChange);
    document.addEventListener('visibilitychange', onChange);
    return () => {
      cancelled = true;
      observer?.disconnect();
      reduce.removeEventListener?.('change', onChange);
      desktop.removeEventListener?.('change', onChange);
      document.removeEventListener('visibilitychange', onChange);
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !shouldLoad) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const tryPlay = () => {
      if (reduce.matches) { video.pause(); return; }
      const attempt = video.play();
      if (attempt) attempt.catch(() => {});
    };
    video.load();
    tryPlay();
    video.addEventListener('canplay', tryPlay);
    return () => video.removeEventListener('canplay', tryPlay);
  }, [shouldLoad]);

  return (
    <div ref={wrapRef} className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <img
        src={SOURCE.poster}
        alt=""
        decoding="async"
        fetchPriority="high"
        className="h-full w-full object-cover object-[68%_46%]"
      />
      {shouldLoad && (
        <video
          ref={videoRef}
          key={SOURCE.video}
          src={SOURCE.video}
          className={`auth-motion-video absolute inset-0 h-full w-full object-cover object-[68%_46%] transition-opacity duration-1000 ${
            ready ? 'opacity-100' : 'opacity-0'
          }`}
          autoPlay
          muted
          loop
          playsInline
          preload="none"
          poster={SOURCE.poster}
          tabIndex={-1}
          onPlaying={() => setReady(true)}
        />
      )}

      {/* Keep the headline, feature cards and footer sharp over the moving light. */}
      <div
        className="absolute inset-0"
        style={{ background: 'linear-gradient(100deg, rgba(4,11,7,0.89) 0%, rgba(4,11,7,0.72) 38%, rgba(4,11,7,0.3) 70%, rgba(4,11,7,0.03) 100%)' }}
      />
      <div className="absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-ink/65 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-ink/85 via-ink/40 to-transparent" />
      <div className="login-grid absolute inset-0 opacity-35" />
    </div>
  );
}
