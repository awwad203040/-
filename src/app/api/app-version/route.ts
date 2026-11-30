import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({
    versionCode: 27,
    versionName: '3.8.0',
    apkUrl: 'https://awwad2030.vercel.app/Anis-AlMihrab.apk',
    releaseDate: '2026-11-30',
    title: 'أنيس المحراب - نور وهدى | Anis Al-Mihrab – Nour Wa Huda',
    notes: 'تحديث الهوية الكاملة: أنيس المحراب - نور وهدى (Anis Al-Mihrab – Nour Wa Huda) مع الحفاظ التام على جميع الإعدادات.',
  });
}
