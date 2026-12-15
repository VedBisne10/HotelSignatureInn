import { defineConfig, loadEnv, Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const FORBIDDEN_VITE_KEY_PATTERN =
  /(SECRET|API_KEY|OPENAI|OPENROUTER|MONGO|JWT|PASSWORD|PRIVATE|REGISTRATION_CODE)/i;
const FORBIDDEN_VITE_VALUE_PATTERN = /^(sk-[a-zA-Z0-9_-]{12,}|mongodb(?:\+srv)?:\/\/)/i;

/**
 * Build-time & dev-startup security guard that aborts immediately if anyone
 * accidentally prefixes a backend secret or API key with `VITE_` in `frontend/.env`.
 */
const preventFrontendSecretExposurePlugin = (): Plugin => ({
  name: 'prevent-frontend-secret-exposure',
  config(_config, { mode }) {
    const clientEnv = loadEnv(mode, process.cwd(), 'VITE_');
    for (const [key, value] of Object.entries(clientEnv)) {
      if (FORBIDDEN_VITE_KEY_PATTERN.test(key)) {
        throw new Error(
          `[SECURITY BLOCK] Forbidden frontend environment variable "${key}". Never prefix secrets or API keys with VITE_!`
        );
      }
      if (FORBIDDEN_VITE_VALUE_PATTERN.test(value.trim())) {
        throw new Error(
          `[SECURITY BLOCK] Environment variable "${key}" appears to contain a secret key or database URI. Keep secrets strictly in backend/.env!`
        );
      }
    }
  },
});

export default defineConfig({
  plugins: [react(), preventFrontendSecretExposurePlugin()],
  envPrefix: ['VITE_'],
  build: {
    sourcemap: false,
  },
  server: {
    host: true, // Listen on 0.0.0.0 so mobile phones on the same Wi-Fi can scan & open QR links
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
      },
      '/socket.io': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
        ws: true,
      },
    },
  },
  preview: {
    host: true,
    port: 5173,
  },
});
