const { defineConfig } = require('@playwright/test');

const baseURL = process.env.ERTEGY_TEST_URL || 'http://127.0.0.1:4181';
module.exports = defineConfig({
  testDir: './test/browser',
  use: { baseURL, serviceWorkers: 'block', reducedMotion: 'reduce' },
  projects: [390, 768, 1440].map(width => ({
    name: 'chromium-' + width,
    use: { viewport: { width, height: width === 390 ? 844 : 980 }, hasTouch: width === 390 }
  })),
  webServer: process.env.ERTEGY_TEST_URL ? undefined : {
    command: 'npm run build && vercel dev --listen 127.0.0.1:4181', url: baseURL, reuseExistingServer: true, timeout: 30000
  }
});
