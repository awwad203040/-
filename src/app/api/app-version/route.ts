import { NextResponse } from 'next/server';

export async function GET() {
  const buildId =
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.VERCEL_DEPLOYMENT_ID ||
    process.env.NEXT_PUBLIC_APP_BUILD_ID ||
    '3.8.0';

  return NextResponse.json(
    {
      versionCode: 27,
      versionName: '3.8.0',
      buildId,
      apkUrl: 'https://awwad2030.vercel.app/Anis-AlMihrab.apk',
      releaseDate: '2026-12-01',
      title: 'أنيس المحراب - نور وهدى | Anis Al-Mihrab – Nour Wa Huda',
      notes:
        'تحديث تلقائي صامت: نافذة أركان الإسلام الخمسة، تحسين عرض الشاشة الرئيسية في صفحة واحدة، وتحديث تلقائي عند الفتح مع الحفاظ التام على جميع الإعدادات.',
    },
    {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        Pragma: 'no-cache',
        Expires: '0',
      },
    }
  );
}
