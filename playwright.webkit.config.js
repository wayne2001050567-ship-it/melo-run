import {defineConfig} from '@playwright/test';
import base from './playwright.config.js';
export default defineConfig(base,{
  use:{...base.use,browserName:'webkit',launchOptions:{}},
});
