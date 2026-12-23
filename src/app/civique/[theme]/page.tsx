import { CivicTheme } from '@/components/Civique';
import { THEMES } from '@/lib/civique';

export const dynamicParams = false;
export const generateStaticParams = () => THEMES.map((t) => ({ theme: String(t.id) }));

export default async function CivicThemePage({ params }: { params: Promise<{ theme: string }> }) {
  return <CivicTheme theme={Number((await params).theme)} />;
}
