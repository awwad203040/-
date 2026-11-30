import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({
    versionCode: 26,
    versionName: '3.7.7',
    apkUrl: 'https://awwad2030.vercel.app/Noor-AlQuran.apk',
    releaseDate: '2026-11-30',
    title: 'بوصلة القبلة المشرفة وإصلاح إيقاف الأذان بقلب الهاتف ومنع الفلاش',
    notes: 'إضافة بوصلة صلاة تفاعلية فائقة الدقة في نافذة مواقيت الصلاة، وإصلاح إيقاف الأذان بقلب الجهاز، ومنع وميض الفلاش تماماً أثناء الأذان.',
  });
}
