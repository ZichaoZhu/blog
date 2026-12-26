import {readCurrentManifest} from '../../scripts/verify-site';import {isPublicNote} from '../../src/utils/note-model';import {readFile} from 'node:fs/promises';
import {test,expect} from '@playwright/test';import queries from '../fixtures/search-queries.json' with {type:'json'};
const current=await readCurrentManifest('src/content/posts');const publicNotes=current.records.filter(r=>isPublicNote({entryId:r.sourcePath,data:r,hasBody:r.hasBody}));
test('navbar search preserves the first query while Pagefind loads in either layout',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('firefly-effects','off'));
 for(const width of [1024,1440]){
  let release!:()=>void;const gate=new Promise<void>(r=>release=r);
  let intercepted!:()=>void;const held=new Promise<void>(r=>intercepted=r);
  const methods:string[]=[];
  await page.route('**/pagefind/pagefind.js',async route=>{methods.push(route.request().method());intercepted();await gate;await route.continue();});
  await page.setViewportSize({width,height:900});await page.goto('/');
  await page.waitForFunction(()=>!document.querySelector('#search-switch')?.closest('astro-island')?.hasAttribute('ssr'));
  expect(methods).toEqual([]);
  await page.locator('#search-switch[data-search-ready]').click();
  await held;
  const input=page.locator('#search-input');
  await input.fill('pandas');
  await expect(input).toHaveValue('pandas');
  release();
  await expect(page.locator('#search-panel a[href="/notes/machine-learning-lec2/"]')).toBeVisible();
  expect(methods).toEqual(['GET']);
  await input.fill('');await expect(page.locator('#search-panel a[href^="/notes/"]')).toHaveCount(0);
  await page.keyboard.press('Escape');await page.unroute('**/pagefind/pagefind.js');
  if(width===1440){
   await page.locator('#search-switch[data-search-ready]').click();await input.fill('pandas');await expect(page.locator('#search-panel a[href="/notes/machine-learning-lec2/"]')).toBeVisible();await page.keyboard.press('Escape');
   await page.setViewportSize({width:1024,height:900});await page.locator('#search-switch[data-search-ready]').click();
   await page.locator('#search-input').fill('Bellman');await expect(page.locator('#search-panel a[href*="reinforcement-learning"]').first()).toBeVisible();await page.keyboard.press('Escape');
   await page.setViewportSize({width:1440,height:900});await page.locator('#search-switch[data-search-ready]').click();await expect(input).toHaveValue('Bellman');await expect(page.locator('#search-panel a[href*="reinforcement-learning"]').first()).toBeVisible();await page.keyboard.press('Escape');
  }
 }
});
test('twenty real multilingual queries find unique public articles',async({page})=>{
 await page.goto('/search/');await expect(page.getByLabel('关键词')).toBeVisible();
 for(const q of queries){await page.getByLabel('关键词').fill(q.query);await page.getByRole('button',{name:'搜索',exact:true}).click();await expect(page.getByRole('status')).toContainText(/找到|没有匹配/);if(!q.target||publicNotes.some(n=>n.slug===q.target))await expect(page.locator('[data-search-result]')).not.toHaveCount(0);}

 const all=await page.request.get('/api/allPostMeta.json');const notes=await all.json();expect(notes.length).toBe(publicNotes.length);expect(notes.every((n:{body?:string;content?:string})=>!n.body&&!n.content)).toBe(true);
 const scope=await page.evaluate(async()=>{await window.__loadPagefind?.();const r=await window.pagefind.search(null);return Promise.all(r.results.map(n=>n.data()));});expect(scope.map(n=>n.url).sort()).toEqual(publicNotes.map(n=>n.canonicalPath).sort());
 const absent=await page.evaluate(async()=>{const r=await window.pagefind.search('ピッチ');return r.results.length;});const pitchAuthored=(await Promise.all(publicNotes.map(n=>readFile('src/content/posts/'+n.targetPath,'utf8')))).some(raw=>raw.includes('ピッチ'));if(pitchAuthored)expect(absent).toBeGreaterThan(0);else expect(absent).toBe(0);
 for(const path of ['/rss.xml','/atom.xml']){const xml=await (await page.request.get(path)).text();for(const n of current.records.filter(n=>!publicNotes.includes(n)||!n.date))if(n.contentKind==='note')expect(xml).not.toContain(n.canonicalPath);expect(xml).not.toContain('<content:encoded>');expect(xml.match(path.includes('rss')?/<item>/g:/<entry>/g)?.length??0).toBe(publicNotes.filter(n=>n.date).length);}
});
test('filters, refresh, back, empty and missing queries retain usable state',async({page})=>{
 await page.goto('/search/?q=Bellman&type=course&topic=reinforcement-learning&course=reinforcement-learning');
 await expect(page.locator('[data-search-result]')).not.toHaveCount(0);await expect(page.getByLabel('课程',{exact:true})).toHaveValue('reinforcement-learning');
 await page.reload();await expect(page.getByLabel('关键词')).toHaveValue('Bellman');
 await page.getByLabel('关键词').fill('zzzzunfindable');await page.getByRole('button',{name:'搜索',exact:true}).click();await expect(page.getByText('没有匹配的公开记录。')).toBeVisible();
 await page.goBack();await expect(page.getByLabel('关键词')).toHaveValue('Bellman');await expect(page.locator('[data-search-result]')).not.toHaveCount(0);
 await page.getByLabel('关键词').fill('');await page.getByLabel('类型',{exact:true}).selectOption('');await page.getByLabel('主题',{exact:true}).selectOption('');await page.getByLabel('课程',{exact:true}).selectOption('');await page.getByRole('button',{name:'搜索',exact:true}).click();await expect(page.getByText('输入关键词，或选择筛选条件。')).toBeVisible();
 await page.getByLabel('关键词').fill('"Typora 语法兼容性测试"');await page.getByRole('button',{name:'搜索',exact:true}).click();if(!publicNotes.some(n=>n.slug==='typora-test'))await expect(page.getByText('没有匹配的公开记录。')).toBeVisible();
});
test('a delayed old Pagefind fragment cannot overwrite a newer query',async({page})=>{
 let release!:()=>void;const gate=new Promise<void>(r=>release=r);let intercepted!:()=>void;const held=new Promise<void>(r=>intercepted=r);let first=true;let heldUrl='';
 await page.route('**/pagefind/fragment/*',async route=>{if(first){first=false;heldUrl=route.request().url();intercepted();await gate;}await route.continue();});
 await page.goto('/search/');await page.getByLabel('关键词').fill('InfiniDepth');await page.getByRole('button',{name:'搜索',exact:true}).click();await held;
 await page.getByLabel('关键词').fill('Bellman');await page.getByRole('button',{name:'搜索',exact:true}).click();await expect(page.locator('[data-search-result] a[href*="reinforcement-learning"]')).not.toHaveCount(0);
 const finished=page.waitForResponse(r=>r.url()===heldUrl);release();await (await finished).finished();await page.waitForTimeout(300);
 await expect(page.locator('[data-search-result] a[href="/notes/infinidepth-reading/"]')).toHaveCount(0);await expect(page.locator('[data-search-result] a[href*="reinforcement-learning"]')).not.toHaveCount(0);expect(new URL(page.url()).searchParams.get('q')).toBe('Bellman');
});

test('mobile search preserves filter URLs and allows removing one condition at a time',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('/search/?type=paper&topic=robotics&direction=vla');
 await expect(page.locator('[data-search-result]').first()).toBeVisible();
 await expect(page.locator('#search-filters')).toBeHidden();
 await page.getByRole('button',{name:/移除研究方向/}).click();
 await expect(page).toHaveURL('/search/?type=paper&topic=robotics');
 await page.getByRole('button',{name:'筛选',exact:true}).click();
 await page.getByLabel('论文年份',{exact:true}).selectOption('2025');
 await page.getByRole('button',{name:'搜索',exact:true}).click();
 await expect(page).toHaveURL('/search/?type=paper&topic=robotics&year=2025');
 await page.getByRole('button',{name:'移除类型 论文'}).click();
 await expect(page).toHaveURL('/search/?topic=robotics');
});

test('quick search waits for the input method to commit text', async ({page})=>{
 await page.goto('/papers/');
 await page.locator('#search-switch[data-search-ready]').click();
 const input=page.locator('#search-input');
 const links=page.locator('#search-panel a[href^="/notes/"]');
 await page.evaluate(()=>window.__pagefindLoading);
 await input.evaluate((el:HTMLInputElement)=>{
  el.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
  el.value='强化学习';
  el.dispatchEvent(new InputEvent('input',{bubbles:true,isComposing:true}));
 });
 await page.waitForTimeout(350);
 await expect(links).toHaveCount(0);
 await input.dispatchEvent('compositionend',{data:'强化学习'});
 await expect(links.first()).toBeVisible();
});

test('the first five results appear while later fragments are still being fetched', async ({page})=>{
 let release!:()=>void;
 const gate=new Promise<void>(resolve=>release=resolve);
 let requests=0;
 await page.route('**/pagefind/fragment/*',async route=>{
  if(++requests>5)await gate;
  await route.continue();
 });
 const links=page.locator('[data-search-result] a');
 try{
  await page.goto('/search/?type=paper',{waitUntil:'domcontentloaded'});
  await expect(links).toHaveCount(5);
  await expect.poll(()=>requests).toBeGreaterThan(5);
  await links.first().focus();
 }finally{release();}
 await expect(links).toHaveCount(20);
 await expect(links.first()).toBeFocused();
 expect(new Set(await links.evaluateAll(nodes=>nodes.map(a=>a.getAttribute('href')))).size).toBe(20);
});

test('retry after an unavailable second search batch recreates the first 20 results',async({page})=>{
 let requests=0;
 await page.route('**/pagefind/fragment/*',route=>{
  if(++requests===6)return route.fulfill({status:503,body:'unavailable'});
  return route.continue();
 });
 await page.goto('/search/?type=paper');
 const retry=page.getByRole('button',{name:'重试'});
 await expect(retry).toBeVisible();
 await expect(page.locator('[data-search-result]')).toHaveCount(5);
 await retry.click();
 await expect(page.locator('[data-search-result]')).toHaveCount(20);
 await expect(page.getByRole('button',{name:'加载更多'})).toBeEnabled();
});
