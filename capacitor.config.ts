import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'org.noor.alquran',
  appName: 'أنيس المحراب',
  webDir: 'public',
  server: {
    url: 'https://awwad2030.vercel.app',
    cleartext: true,
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: true,
    backgroundColor: '#123B2A',
  },
};

export default config;
