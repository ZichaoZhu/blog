import { test, expect } from '@playwright/test';

test('sidebar TOC retains a single highlighted native link after repeated anchor and history navigation', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/notes/operating-systems-lec0/');
  const cdp = await page.context().newCDPSession(page);
  const clickListenerCount = async () => {
    const { result } = await cdp.send('Runtime.evaluate', {
      expression: 'document.querySelector("#sidebar-toc-content a")',
    });
    if (!result.objectId) return 0;
    try {
      const { listeners } = await cdp.send('DOMDebugger.getEventListeners', { objectId: result.objectId });
      return listeners.filter(listener => listener.type === 'click').length;
    } finally {
      await cdp.send('Runtime.releaseObject', { objectId: result.objectId });
    }
  };
  try {
    const active = page.locator('#sidebar-toc-content a[aria-current=location]');
    await expect(active).toHaveCount(1);
    await expect.poll(clickListenerCount).toBe(0);
    const hashes = await page.locator('#sidebar-toc-content a').evaluateAll(links => links.map(link => link.getAttribute('href')!));
    expect(hashes.length).toBeGreaterThan(1);
    for (let i = 0; i < 6; i++) {
      await page.evaluate(hash => { window.location.hash = hash; }, hashes[i % hashes.length]);
      const id = hashes[i % hashes.length].slice(1);
      await expect.poll(() => page.evaluate(() => decodeURIComponent(location.hash.slice(1)))).toBe(id);
      await expect(active).toHaveCount(1);
      expect(await clickListenerCount()).toBe(0);
    }
    await page.goBack();
    await expect.poll(() => page.evaluate(() => decodeURIComponent(location.hash.slice(1)))).toBe(hashes[4 % hashes.length].slice(1));
    await expect(active).toHaveCount(1);
    expect(await clickListenerCount()).toBe(0);
  } finally {
    await cdp.detach();
  }
});

test('desktop and inline contents land just below the header and select the clicked section',async({page})=>{
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:900});
  await page.goto('/notes/rua-arena-reading/');
  await page.evaluate(()=>document.fonts.ready);
  const menu=page.locator(width===390?'.inline-toc':'#sidebar-toc-content');
  if(width===390)await menu.locator('summary').click();
  const target=menu.getByRole('link',{name:'任务设置',exact:true});
  await target.click();
  await expect.poll(()=>page.evaluate(()=>Math.abs(document.getElementById('任务设置')!.getBoundingClientRect().top-document.getElementById('navbar')!.getBoundingClientRect().bottom-24))).toBeLessThan(4);
  if(width===390)await expect(menu.locator('nav')).toBeHidden();
  else await expect(target).toHaveAttribute('aria-current','location');
 }
});
