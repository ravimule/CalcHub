import {defineConfig,devices} from '@playwright/test'
export default defineConfig({
  testDir:'e2e',fullyParallel:true,timeout:30_000,
  use:{baseURL:'http://127.0.0.1:4173/CalcHub/',trace:'retain-on-failure'},
  webServer:{command:'npm run preview -- --host 127.0.0.1',url:'http://127.0.0.1:4173/CalcHub/',reuseExistingServer:true},
  projects:[
    {name:'desktop',use:{...devices['Desktop Chrome'],channel:'chrome'}},
    {name:'mobile',use:{...devices['Pixel 5'],channel:'chrome'}}
  ]
})
