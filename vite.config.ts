import { defineConfig } from 'vite';
import { federation } from '@module-federation/vite';

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  plugins: [
    federation({
      name: 'host',
      remotes: {},
      shared: {
        react: { singleton: true },
        '@repo/shared-lib': { singleton: true },
      },
    }),
  ],
});
