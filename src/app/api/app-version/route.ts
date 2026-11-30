import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({
    versionCode: 27,
    versionName: '3.8.0',
    apkUrl: 'https://awwad2030.vercel.app/Noor-AlQuran.apk',
    releaseDate: '2026-11-30',
    title: 'تحديث الهوية البصرية: أنيس المحراب - نور وهدى',
    notes: 'تحديث الاسم والشعار الجديدين (أنيس المحراب - نور وهدى) مع التأثيرات الضوئية الملكية والفلاش والحفاظ التام على جميع الإعدادات.',
  });
}
