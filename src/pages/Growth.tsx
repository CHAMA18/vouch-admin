import { RefreshCw } from 'lucide-react';
import { Badge, Button, CardSkeleton, ErrorPanel, PageHeader } from '../components/ui';
import { useResource } from '../lib/api';
import { dateTime, pct } from '../lib/format';
import type { GrowthData } from '../lib/types';

function duration(seconds: number | null): string {
  if (seconds === null || seconds === undefined) return 'No data yet';
  if (seconds < 60) return `${Math.round(seconds)}s`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} min`;
  const hours = Math.floor(seconds / 3600);
  const mins = Math.round((seconds % 3600) / 60);
  return hours >= 24 ? `${(hours / 24).toFixed(1)} days` : `${hours}h ${mins}m`;
}

export default function GrowthPage() {
  const { data, loading, error, refresh } = useResource<GrowthData>('/api/admin/growth');
  const maxCount = data ? Math.max(1, ...data.funnel.map((step) => step.count)) : 1;

  return (
    <div>
      <PageHeader
        eyebrow="Growth analytics"
        title="Full funnel"
        description="Sign-up, onboarding, publish, first look, first offer, acceptance, and closing. Times are measured from request publish."
        actions={<Button variant="outline" size="sm" icon={<RefreshCw size={14} />} onClick={refresh}>Refresh</Button>}
      />

      {loading && !data ? <CardSkeleton /> : error && !data ? <ErrorPanel message={error.message} onRetry={refresh} /> : data ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-faint">
            <Badge tone="lime" dot>Live data</Badge>
            <span>Updated {dateTime(data.generatedAt)}</span>
          </div>

          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[10px] border border-line bg-[var(--line)] sm:grid-cols-4">
            {[
              ['Borrowers', data.milestones.borrowers],
              ['Onboarded', data.milestones.onboarded],
              ['Requests published', data.milestones.published],
              ['First look claimed', data.milestones.firstLook],
              ['Requests with an offer', data.milestones.firstOffer],
              ['Accepted', data.milestones.accepted],
              ['Closing completed', data.milestones.closingCompleted],
              ['Verified lenders', `${data.milestones.verifiedLenders}/${data.milestones.lenders}`],
            ].map(([label, value]) => (
              <div key={String(label)} className="bg-surface p-4">
                <p className="text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-faint">{label}</p>
                <p className="num mt-1.5 text-[26px] font-extrabold leading-none tracking-[-0.045em] text-fg">{value}</p>
              </div>
            ))}
          </div>

          <section className="rounded-[10px] border border-line bg-surface p-5">
            <p className="label">Conversion funnel</p>
            <ul className="mt-4 space-y-4">
              {data.funnel.map((step, index) => (
                <li key={step.key}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-[12.5px] font-extrabold text-fg">{index + 1}. {step.label}</p>
                    <p className="num text-[12.5px] font-extrabold text-fg">{step.count} <span className="font-bold text-faint">· {pct(step.conversionFromSignupBps, 1)} of sign-ups</span></p>
                  </div>
                  <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-[var(--hover)]">
                    <div className="h-full rounded-full bg-lime" style={{ width: `${Math.max(step.count > 0 ? 2 : 0, (step.count / maxCount) * 100)}%` }} />
                  </div>
                  {step.conversionFromPreviousBps !== null ? (
                    <p className="mt-1 text-[10.5px] font-bold text-faint">{pct(step.conversionFromPreviousBps, 1)} from the previous step</p>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>

          <div className="grid gap-4 lg:grid-cols-3">
            <section className="rounded-[10px] border border-line bg-surface p-5">
              <p className="label">Time to milestone</p>
              <dl className="mt-3 space-y-3 text-[12.5px]">
                <div><dt className="font-bold text-faint">Published to first look</dt><dd className="mt-0.5 text-[17px] font-extrabold text-fg">{duration(data.timings.firstLookSeconds)}</dd></div>
                <div><dt className="font-bold text-faint">Published to first offer</dt><dd className="mt-0.5 text-[17px] font-extrabold text-fg">{duration(data.timings.firstOfferSeconds)}</dd></div>
                <div><dt className="font-bold text-faint">Published to acceptance</dt><dd className="mt-0.5 text-[17px] font-extrabold text-fg">{duration(data.timings.acceptSeconds)}</dd></div>
              </dl>
            </section>

            <section className="rounded-[10px] border border-line bg-surface p-5">
              <p className="label">Step conversion rates</p>
              <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2.5 text-[12px]">
                {[
                  ['Onboard', data.rates.onboardBps],
                  ['Publish', data.rates.publishBps],
                  ['First look', data.rates.firstLookBps],
                  ['First offer', data.rates.firstOfferBps],
                  ['Accept', data.rates.acceptBps],
                  ['Closing', data.rates.closingBps],
                  ['Request expiry', data.rates.requestExpiryBps],
                  ['Offer expiry', data.rates.offerExpiryBps],
                  ['Email verified', data.rates.borrowerEmailVerificationBps],
                  ['Lender verified', data.rates.lenderVerificationBps],
                ].map(([label, value]) => (
                  <div key={String(label)} className="flex items-center justify-between gap-2 rounded-[6px] bg-[var(--input-bg)] px-2.5 py-2">
                    <dt className="font-semibold text-muted">{label}</dt><dd className="font-extrabold text-fg">{pct(Number(value), 1)}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section className="rounded-[10px] border border-line bg-surface p-5">
              <p className="label">Where users stall</p>
              <dl className="mt-3 space-y-3 text-[12.5px]">
                <div><dt className="font-bold text-faint">Onboarded, no request yet</dt><dd className="mt-0.5 text-[21px] font-extrabold text-fg">{data.gaps.onboardedWithoutRequest}</dd></div>
                <div><dt className="font-bold text-faint">Open 24h+ with no offer</dt><dd className="mt-0.5 text-[21px] font-extrabold text-fg">{data.gaps.openWithoutOffer24h}</dd></div>
                <div><dt className="font-bold text-faint">Expired requests</dt><dd className="mt-0.5 text-[21px] font-extrabold text-fg">{data.gaps.expiredRequests}</dd></div>
                <div><dt className="font-bold text-faint">Expired proposals</dt><dd className="mt-0.5 text-[21px] font-extrabold text-fg">{data.gaps.expiredOffers}</dd></div>
              </dl>
            </section>
          </div>
        </div>
      ) : null}
    </div>
  );
}
