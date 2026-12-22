import { APP_NAME, LOGO_SRC, MARK_SRC } from '@/lib/brand';

/** Le logo fourni est sur fond noir : il est toujours posé sur une surface sombre. */
export const Logo = ({ className = '' }: { className?: string }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img src={LOGO_SRC} width={640} height={540} alt="Logo Guvia" className={`h-auto ${className}`} />
);

export const Wordmark = () => (
  <span className="flex items-center gap-2">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={MARK_SRC} width={160} height={160} alt="" className="size-9 rounded-lg" />
    <span className="text-lg font-bold tracking-tight whitespace-nowrap">{APP_NAME}</span>
  </span>
);
