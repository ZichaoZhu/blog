import {test,expect} from '@playwright/test';

test('article position buttons respond to pointer and keyboard and return to their own course',async({page})=>{
 await page.goto('/notes/japanese-lec1-gojuon/');
 const nav=page.getByRole('navigation',{name:'文章位置',exact:true});
 const back=nav.getByRole('link',{name:/返回课程/});
 const rest=await back.evaluate(el=>getComputedStyle(el).backgroundColor);
 await back.hover();await page.waitForTimeout(180);
 expect(await back.evaluate(el=>getComputedStyle(el).backgroundColor)).not.toBe(rest);
 await page.mouse.down();await page.waitForTimeout(180);
 const pressed=await back.evaluate(el=>getComputedStyle(el).backgroundColor);
 await page.mouse.move(0,0);await page.mouse.up();
 expect(pressed).not.toBe(rest);
 await nav.getByRole('link',{name:'浏览主题',exact:true}).focus();
 await page.keyboard.press('Enter');await expect(page).toHaveURL('/topics/');
 await page.goBack();await expect(page.locator('html')).not.toHaveClass(/is-page-transitioning/);await back.focus();await page.keyboard.press('Enter');
 await expect(page).toHaveURL('/courses/japanese/');
});

test('lecture cards preserve first, middle and last boundaries outside the reading surface',async({page})=>{
 await page.goto('/notes/japanese-lec1-gojuon/');
 const nav=page.getByRole('navigation',{name:'上下讲',exact:true});
 await expect(nav.getByRole('link')).toHaveCount(1);
 expect(await nav.evaluate(el=>el.closest('article')===null)).toBe(true);
 await nav.getByRole('link',{name:/下一讲/}).click();
 await expect(page).toHaveURL('/notes/japanese-lec2-pitch-accent/');
 await expect(nav.getByRole('link')).toHaveCount(2);
 await expect(page.locator('html')).not.toHaveClass(/is-page-transitioning/);
 await page.waitForFunction(()=>window.swup?.navigating!==true);
 await nav.getByRole('link',{name:/下一讲/}).focus();await page.keyboard.press('Enter');
 await expect(page).toHaveURL('/notes/japanese-lec3-dakuon-and-choon/');
 await expect(nav.getByRole('link')).toHaveCount(1);
 await expect(nav.getByRole('link',{name:/上一讲/})).toHaveAttribute('href','/notes/japanese-lec2-pitch-accent/');
});

test('metadata remains ordered, its subject links work and article controls fit small screens',async({page})=>{
 for(const width of [320,390,1440]){
  await page.setViewportSize({width,height:1000});await page.goto('/notes/japanese-lec2-pitch-accent/');
  const meta=page.getByRole('region',{name:'文章信息',exact:true});
  await expect(meta).toBeVisible();
  expect(await meta.locator('[data-meta-field]').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('data-meta-field')))).toEqual(['author','date','minutes','words','type']);
  const subjects=page.getByRole('region',{name:'分类与标签',exact:true});
  await expect(subjects).toBeVisible();
  expect(await subjects.locator('[data-meta-field]').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('data-meta-field')))).toEqual(['course','tags']);
  if(width<960){
   await expect(meta.locator('[data-meta-field=words]')).toBeHidden();
   await meta.locator('details summary').click();
   await expect(meta.locator('details div')).toContainText('课程笔记');
   await expect(meta.locator('details div')).toContainText('字');
  }else{
   await expect(meta.locator('[data-meta-field=words]')).toBeVisible();
   await expect(meta.locator('[data-meta-field=type]')).toBeVisible();
  }
  await expect(subjects.getByRole('link',{name:'课程：日语学习',exact:true})).toHaveAttribute('href','/courses/japanese/');
  await expect(subjects.getByText('日语学习',{exact:true})).toHaveCount(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }
 await page.goto('/notes/rua-arena-reading/');
 await page.getByRole('region',{name:'分类与标签',exact:true}).getByRole('link',{name:'主题：机器人',exact:true}).click();
 await expect(page).toHaveURL('/topics/robotics/');
 await expect(page.locator('main .post-card-title').first()).toBeVisible();
});

test('mobile reading hides floating controls on descent and brings them back on upward scroll',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.addInitScript(()=>localStorage.setItem('firefly-effects','off'));
 await page.goto('/notes/rua-arena-reading/');
 const controls=page.locator('.floating-controls-container');
 await expect(controls).toBeHidden();
 const scroll=async(top:number)=>page.evaluate(async y=>{
  window.scrollTo({top:y,behavior:'instant'});
  await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
 },top);
 await scroll(1600);
 await expect(controls).toBeHidden();
 await scroll(1200);
 await expect(controls).toBeVisible();
 await expect(controls).toHaveCSS('flex-direction','row');
 await expect(page.locator('#back-to-top-btn')).toBeVisible();
 await page.locator('#floating-toc-btn').click();
 const panel=page.locator('#floating-toc-panel');
 await expect(panel).toBeVisible();
 // Updating the current entry to remember a scroll position isn't a page change.
 await page.evaluate(()=>history.replaceState({...history.state,scrollY:window.scrollY},""));
 await expect(page.locator('#floating-toc-btn button')).toHaveAttribute('aria-expanded','true');
 await expect(panel).toBeVisible();
 expect(await panel.evaluate(el=>el.getBoundingClientRect().left)).toBeGreaterThanOrEqual(0);
 await page.locator('#floating-toc-btn').click();
 await expect(panel).toBeHidden();
 await scroll(1500);
 await expect(controls).toBeHidden();
});

test('local typography needs no web font until Noto is selected, including after a soft visit',async({page})=>{
 const fonts:string[]=[];
 page.on('request',request=>{
  if (/home-font\.|noto-sans-sc-.*\.woff2/.test(request.url())) fonts.push(request.url());
 });
 await page.goto('/');
 await page.evaluate(()=>document.fonts.ready);
 await page.locator('#navbar .nav-links a[href="/papers/"]').click();
 await expect(page.locator('main h1')).toHaveText('论文阅读');
 await page.evaluate(()=>document.fonts.ready);
 await page.goto('/notes/rua-arena-reading/');
 const rail=page.locator('.reading-rail .reading-settings');
 await expect(rail.locator('.reading-current')).toContainText('系统黑体');
 await page.evaluate(()=>document.fonts.ready);
 expect(fonts).toEqual([]);
 await rail.locator('select').selectOption('sans');
 await page.evaluate(()=>document.fonts.ready);
 await expect.poll(()=>fonts.length).toBeGreaterThan(0);
 const notoLoaded=()=>page.evaluate(()=>Array.from(document.fonts).some(face=>face.family.includes('Noto Sans SC Variable')&&face.status==='loaded'));
 await expect.poll(notoLoaded).toBe(true);
 await rail.getByRole('link',{name:'代码'}).click();
 await expect(page.locator('main h1')).toHaveText('MCP');
 await expect(rail.locator('select')).toHaveValue('sans');
 await expect.poll(notoLoaded).toBe(true);
});

test('reading presets, explicit overrides and reset survive navigation and reload',async({page})=>{
 await page.goto('/notes/rua-arena-reading/');
 const rail=page.locator('.reading-rail .reading-settings');
 const body=page.locator('.note-body');
 await expect(rail).toBeVisible();
 await expect(body).toHaveCSS('font-size','17px');
 await rail.getByRole('button',{name:'纸本书页'}).click();
 await expect(body).toHaveCSS('font-size','18px');
 await expect(body).toHaveCSS('font-family',/Iowan Old Style/);
 await rail.locator('select').selectOption('sans');
 await rail.getByRole('button',{name:'增大字号'}).click();
 await rail.getByRole('button',{name:'技术手册'}).click();
 await expect(body).toHaveCSS('font-size','19px');
 await expect(body).toHaveCSS('font-family',/Noto Sans SC/);
 await rail.getByRole('link',{name:'公式'}).click();
 await expect(page).toHaveURL(/reinforcement-learning-lec2-bellman-equation\/#why-return-is-important/);
 await expect(page.locator('#why-return-is-important')).toBeInViewport();
 await page.reload();
 await expect(rail.getByRole('button',{name:'技术手册'})).toHaveAttribute('aria-pressed','true');
 await expect(body).toHaveCSS('font-size','19px');
 await expect(rail.locator('select')).toHaveValue('sans');
 for(let i=0;i<2;i++) await rail.getByRole('button',{name:'增大字号'}).click();
 await expect(rail.getByRole('button',{name:'增大字号'})).toBeDisabled();
 await rail.getByRole('button',{name:'重置'}).click();
 await expect(rail.getByRole('button',{name:'樱花手记'})).toHaveAttribute('aria-pressed','true');
 await expect(rail.locator('select')).toHaveValue('auto');
 await expect(body).toHaveCSS('font-size','17px');
});

test('mobile reading dialog supports keyboard, restores focus and keeps one selected preset',async({page})=>{
 await page.setViewportSize({width:320,height:720});
 await page.goto('/notes/rua-arena-reading/');
 await expect(page.locator('.reading-rail .reading-settings')).toBeHidden();
 const trigger=page.locator('[data-reading-open]');
 await trigger.focus();
 await page.keyboard.press('Enter');
 const dialog=page.getByRole('dialog',{name:'阅读设置'});
 await expect(dialog).toBeVisible();
 await dialog.getByRole('button',{name:'纸本书页'}).click();
 await expect(dialog.locator('[aria-pressed=true]')).toHaveCount(1);
 await expect(dialog.locator('output')).toHaveText('17 px');
 await page.keyboard.press('Escape');
 await expect(dialog).toBeHidden();
 await expect(trigger).toBeFocused();
 await expect(page.locator('.note-body')).toHaveCSS('font-size','17px');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
