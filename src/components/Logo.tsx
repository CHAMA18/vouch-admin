import { Link } from 'react-router-dom';

interface LogoProps {
  to?: string;
  tone?: 'adaptive' | 'dark';
  showAdminTag?: boolean;
  markOnly?: boolean;
  className?: string;
}

export function Logo({ to = '/', tone = 'adaptive', showAdminTag = true, markOnly = false, className = '' }: LogoProps) {
  const wordColor = tone === 'dark' ? 'text-[#f7f5ed]' : 'text-fg';
  const dotColor = tone === 'dark' ? 'text-lime' : 'text-[var(--fg)]';
  return (
    <Link to={to} className={`group inline-flex items-center gap-2.5 ${className}`} aria-label="Vouch Admin home">
      <span className="flex h-[34px] w-[34px] items-center justify-center rounded-[11px] bg-lime transition-transform duration-300 group-hover:-rotate-6">
        <svg viewBox="0 0 24 24" className="h-[20px] w-[20px]" fill="none" aria-hidden="true">
          <path d="M5 6.2 12 18.2 19 6.2" stroke="#08120E" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M8.9 6.2 12 11.4l3.1-5.2" stroke="#08120E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.55" />
          <circle cx="12" cy="18.1" r="1.6" fill="#08120E" />
        </svg>
      </span>
      {!markOnly ? (
        <span className="flex items-center gap-2">
          <span className={`text-[22px] font-extrabold leading-none tracking-[-0.055em] ${wordColor}`}>
            vouch<span className={dotColor}>.</span>
          </span>
          {showAdminTag ? (
            <span className="rounded-[5px] border border-white/15 bg-white/[0.06] px-1.5 py-[3px] text-[9px] font-extrabold uppercase tracking-[0.16em] text-white/70">
              Admin
            </span>
          ) : null}
        </span>
      ) : null}
    </Link>
  );
}
