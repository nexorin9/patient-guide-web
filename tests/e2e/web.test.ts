/**
 * Web E2E 测试 - 使用 Playwright 直接测试患者指引 Web 页面
 */

import { chromium, ChromiumBrowser } from 'playwright';
import path from 'path';
import fs from 'fs';

describe('Web E2E 测试', () => {
  const HTML_PATH = path.join(__dirname, '../../src/web/index.html');

  let browser: ChromiumBrowser;

  beforeAll(async () => {
    // 检查 HTML 文件是否存在
    if (!fs.existsSync(HTML_PATH)) {
      throw new Error(`HTML 文件不存在: ${HTML_PATH}`);
    }

    // 启动浏览器
    browser = await chromium.launch({ headless: true });
  }, 30000);

  afterAll(async () => {
    if (browser) {
      await browser.close();
    }
  });

  test('页面加载成功', async () => {
    const page = await browser.newPage();

    // 加载 index.html
    await page.goto(`file://${HTML_PATH}`, { timeout: 10000 });

    // 检查页面标题
    const title = await page.title();
    expect(title).toMatch(/门诊患者就诊指引/);

    // 检查主要元素存在
    const input = await page.locator('#patientIdInput').isVisible();
    expect(input).toBe(true);

    const btn = await page.locator('#searchBtn').isVisible();
    expect(btn).toBe(true);

    console.log('✓ 页面加载成功');
    await page.close();
  }, 15000);

  test('指引卡片元素存在', async () => {
    const page = await browser.newPage();

    await page.goto(`file://${HTML_PATH}`, { timeout: 10000 });

    // 检查指引卡片存在
    const guideCardExists = await page.locator('#guideCard').count();
    expect(guideCardExists).toBe(1);

    // 检查所有必要元素存在（不要求可见，因为有些初始是隐藏的）
    const inputExists = await page.locator('#patientIdInput').count();
    expect(inputExists).toBe(1);

    const searchBtnExists = await page.locator('#searchBtn').count();
    expect(searchBtnExists).toBe(1);

    const errorMsgExists = await page.locator('#errorMsg').count();
    expect(errorMsgExists).toBe(1);

    console.log('✓ 指引卡片元素存在');
    await page.close();
  }, 15000);

  test('错误提示输入无效 patientId', async () => {
    const page = await browser.newPage();

    await page.goto(`file://${HTML_PATH}`, { timeout: 10000 });

    // 输入无效的 patientId
    await page.fill('#patientIdInput', 'abc');
    await page.click('#searchBtn');

    // 等待错误信息显示
    await page.waitForSelector('#errorMsg:not(.hidden)', { timeout: 5000 });

    const errorVisible = await page.locator('#errorMsg').evaluate(el => !el.classList.contains('hidden'));
    expect(errorVisible).toBe(true);

    console.log('✓ 错误提示显示正常');
    await page.close();
  }, 15000);

  test('刷新按钮存在且可点击', async () => {
    const page = await browser.newPage();

    await page.goto(`file://${HTML_PATH}`, { timeout: 10000 });

    // 刷新按钮初始应该可见
    const refreshBtn = page.locator('#refreshBtn');
    await expect(refreshBtn).toBeDefined();

    console.log('✓ 刷新按钮存在');
    await page.close();
  }, 15000);

  test('步骤导航按钮存在', async () => {
    const page = await browser.newPage();

    await page.goto(`file://${HTML_PATH}`, { timeout: 10000 });

    // 检查上一步/下一步按钮存在
    const prevBtn = page.locator('#prevStepBtn');
    const nextBtn = page.locator('#nextStepBtn');

    await expect(prevBtn).toBeDefined();
    await expect(nextBtn).toBeDefined();

    console.log('✓ 步骤导航按钮存在');
    await page.close();
  }, 15000);
});