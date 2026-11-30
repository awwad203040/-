import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({
    versionCode: 24,
    versionName: '3.7.5',
    apkUrl: 'https://awwad2030.vercel.app/Noor-AlQuran.apk',
    releaseDate: '2026-11-30',
    title: 'كتم الأذان بقلب الهاتف وضبط الوضع الصامت لمدة 20 دقيقة وإيقاف فلاش الكشاف',
    notes: 'إمكانية إيقاف صوت الأذان بقلب الجهاز على الشاشة مثل تطبيق صلاتك، وضبط استعادة الصوت تلقائياً بعد 20 دقيقة من الأذان دون استمرار الصامت، وإيقاف فلاش الكشاف نهائياً مع الحفاظ على كافة الإعدادات.',
  });
}
