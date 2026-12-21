import {defineConfig,devices} from '@playwright/test';
const origin=process.env.SI_INDEPENDENT_QA_ORIGIN;
if(!origin || !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) throw new Error('Launch via npm run qa:frontend; isolated origin required');
const workers=Number(process.env.SI_QA_WORKERS||2);
if(!Number.isInteger(workers)||workers<1||workers>4)throw new Error('Independent QA supports 1–4 workers');
export default defineConfig({
 testDir:'./e2e/independent',workers,fullyParallel:true,retries:0,timeout:90000,
 outputDir:'qa-reports/independent/artifacts',
 reporter:[['list'],['html',{outputFolder:'qa-reports/independent/html',open:'never'}],['json',{outputFile:'qa-reports/independent/results.json'}]],
 use:{baseURL:origin, screenshot:'only-on-failure',trace:'retain-on-failure',serviceWorkers:'block'},
 projects:[{name:'chromium',use:{...devices['Desktop Chrome']}}]
});
