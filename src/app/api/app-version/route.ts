import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({
    versionCode: 25,
    versionName: '3.7.6',
    apkUrl: 'https://awwad2030.vercel.app/Noor-AlQuran.apk',
    releaseDate: '2026-11-30',
    title: 'دعم اللغات المتعددة (العربية، الإنجليزية، الأردية، التركية)',
    notes: 'إضافة دعم كامل لتعدد اللغات يشمل العربية والإنجليزية والأردية والتركية مع الحفاظ التام على مواقيت الصلاة والمصحف الشريف وكافة الإعدادات.',
  });
}
