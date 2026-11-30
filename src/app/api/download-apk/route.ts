import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  // Use high-speed GitHub raw mirror as primary reliable host for the signed release APK
  const githubApkUrl = 'https://github.com/awwad203040/awwad2030/raw/main/public/Anis-AlMihrab.apk';
  
  return NextResponse.redirect(githubApkUrl, {
    status: 307,
    headers: {
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'X-App-Name': 'Anis Al-Mihrab - Nour Wa Huda',
      'X-App-Title': encodeURIComponent('أنيس المحراب - نور وهدى'),
      'Content-Disposition': 'attachment; filename="Anis-AlMihrab.apk"',
    },
  });
}
