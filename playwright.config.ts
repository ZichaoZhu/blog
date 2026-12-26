import {defineConfig} from '@playwright/test';
const port = Number(process.env.BLOG_PREVIEW_PORT || 4321);
const baseURL = "http://127.0.0.1:" + port;
export default defineConfig({testDir:'./tests/e2e',testIgnore:'paper-tree-*.spec.ts',timeout:30000,fullyParallel:false,workers:1,use:{baseURL,viewport:{width:1440,height:900},trace:'retain-on-failure'},reporter:'list',webServer:{command:'pnpm preview --host 127.0.0.1 --port '+port,url:baseURL,reuseExistingServer:!process.env.CI,env:{SITE_MODE:'preview',ASTRO_PREVIEW_BACKGROUND:'1'}},outputDir:'test-results/blog'});
