import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'المصحف الشريف — أنيس المحراب - نور وهدى',
  description: 'اقرأ القرآن الكريم مع أنيس المحراب - نور وهدى | Quran Mushaf — Anis Al-Mihrab',
};

export default function MushafLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
