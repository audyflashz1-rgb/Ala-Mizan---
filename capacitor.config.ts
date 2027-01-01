import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.alamizan.app',
  appName: 'Ala Mizan',
  webDir: 'dist',
  backgroundColor: '#0B0B0D',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#0B0B0D',
    allowMixedContent: false,
  },
};

export default config;
