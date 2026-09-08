import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.opdsystem.app',
  appName: 'OPD System',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
