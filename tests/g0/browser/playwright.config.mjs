import {defineConfig,devices} from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: '**/*.spec.mjs',
  fullyParallel: false,
  timeout: 90_000,
  expect: {timeout: 12_000},
  retries: 0,
  reporter: [['list'],['json',{outputFile:'test-results/p8-browser-report.json'}]],
  use: {
    baseURL: 'http://127.0.0.1:3098',
    trace: 'off',
    screenshot: 'off',
    video: 'off',
    serviceWorkers: 'block',
  },
  projects: [
    {name: 'android-chromium', use: {...devices['Pixel 7'], browserName: 'chromium'}},
    {name: 'ios-webkit', use: {...devices['iPhone 13'], browserName: 'webkit'}},
    {name: 'desktop-chromium', use: {browserName: 'chromium', viewport: {width: 1440, height: 900}}},
  ],
  webServer: [{command:'node tests/g0/browser/registration-auth-fixture.mjs',url:'http://127.0.0.1:3097/health',reuseExistingServer:false,timeout:10000},{
    command: 'npm run start -- -p 3098',
    env:{NEXT_PUBLIC_SUPABASE_URL:'http://127.0.0.1:3097',NEXT_PUBLIC_SUPABASE_ANON_KEY:'ci-placeholder-key',NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:''},
    port: 3098,
    reuseExistingServer: false,
    timeout: 65_000,
    stdout: 'ignore',
    stderr: 'pipe',
  }],
});
