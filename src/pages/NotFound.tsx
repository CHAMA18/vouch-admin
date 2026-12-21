import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-[64vh] flex-col items-center justify-center px-4 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-[12px] border border-line bg-[var(--hover)] text-muted">
        <Compass size={24} strokeWidth={1.7} />
      </span>
      <p className="eyebrow mt-5 text-faint">Error 404</p>
      <h1 className="display mt-2 text-[36px] text-fg sm:text-[46px]">
        This page slipped <em>away.</em>
      </h1>
      <p className="mt-3 max-w-md text-[13px] font-medium leading-relaxed text-muted">
        The console page you asked for does not exist, or it moved during an update. Head back to the overview to continue.
      </p>
      <Link to="/" className="btn btn-lime btn-sm mt-6">
        <ArrowLeft size={14} />
        Back to overview
      </Link>
    </div>
  );
}
