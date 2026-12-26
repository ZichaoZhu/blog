import {test,expect} from '@playwright/test';
import {readCurrentManifest} from '../../scripts/verify-site';
import {compareNoteDates,isPublicNote} from '../../src/utils/note-model';

const archiveRecords=(await readCurrentManifest('src/content/posts')).records
 .map(data=>({entryId:data.sourcePath,hasBody:data.hasBody,data}))
 .filter(isPublicNote)
 .sort(compareNoteDates)
 .map(record=>record.data);

test('archive entry, pagination, year selection and article links survive soft navigation',async({page})=>{
 await page.goto('/archive/');
 await expect(page).toHaveURL('/archive/');
 await expect(page.locator('main h1')).toHaveText('归档');
 await expect(page.locator('main .archive-post')).toHaveCount(25);
 await expect(page.locator('main .archive-post').first()).toHaveAttribute('href',archiveRecords[0].canonicalPath);
 await expect(page.locator('#topic-nav-sidebar a[aria-current="page"]')).toContainText('全部文章');
 await page.getByRole('navigation',{name:'分页',exact:true}).getByRole('link',{name:'下一页'}).click();
 await expect(page).toHaveURL('/archive/page/2/');
 await expect(page.locator('main .archive-post')).toHaveCount(25);
 const secondPage=archiveRecords.slice(25,50);
 await expect(page.locator('main .archive-year h2')).toHaveText([...new Set(secondPage.map(r=>r.date?.slice(0,4)??'日期未记录'))]);
 await expect.poll(()=>page.locator('main .archive-post').evaluateAll(rows=>rows.map(row=>row.getAttribute('href')))).toEqual(secondPage.map(r=>r.canonicalPath));
 await page.locator('#topic-nav-sidebar a[href="/archive/2025/"]').click();
 await expect(page).toHaveURL('/archive/2025/');
 await expect(page.locator('main .archive-post')).toHaveCount(12);
 await expect(page.locator('#topic-nav-sidebar [aria-current="page"]')).toContainText('2025');
 await expect(page.locator('html')).not.toHaveClass(/is-page-transitioning/);
 await page.waitForFunction(()=>window.swup?.navigating!==true);
 const destination=await page.locator('main .archive-post').first().getAttribute('href');
 await page.locator('main .archive-post').first().focus();await page.keyboard.press('Enter');
 await expect(page).toHaveURL(destination!);
 await page.goBack();await expect(page).toHaveURL('/archive/2025/');
 await page.reload();await expect(page.locator('main .archive-post')).toHaveCount(12);
 await page.locator('#navbar a[href="/courses/"]').first().click();
 await page.locator('#navbar a[href="/archive/"]').first().click();
 await expect(page.locator('main .archive-post')).toHaveCount(25);
 await expect(page.locator('[data-site-stats]')).toHaveCount(1);
});

test('archive fits narrow screens and timeline rows reuse pointer and keyboard feedback',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('firefly-effects','off'));
 for(const width of [320,390,768,1024,1280,1440]){
  await page.setViewportSize({width,height:1000});await page.goto('/archive/undated/');
  await expect(page.locator('main .archive-post')).toHaveCount(25);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),String(width)).toBe(true);
  expect(await page.locator('main .archive-post').evaluateAll(rows=>rows.every(row=>row.scrollWidth<=row.clientWidth+1))).toBe(true);
  if(width<1024){await page.locator('.knowledge-context-inline>summary').click();await expect(page.locator('#topic-nav-inline a[href="/archive/2025/"]')).toBeVisible();}
 }
 const row=page.locator('main .archive-post').first();
 await page.mouse.move(0,0);const rest=await row.evaluate(el=>getComputedStyle(el).backgroundColor);
 await row.hover();await expect.poll(()=>row.evaluate(el=>getComputedStyle(el).backgroundColor)).not.toBe(rest);
 const hover=await row.evaluate(el=>getComputedStyle(el).backgroundColor);
 await page.mouse.down();await expect.poll(()=>row.evaluate(el=>getComputedStyle(el).backgroundColor)).not.toBe(hover);
 await page.mouse.move(0,0);await page.mouse.up();await row.focus();
 expect(await row.evaluate(el=>parseFloat(getComputedStyle(el).outlineWidth))).toBeGreaterThan(0);
});

test('static archive exposes real links without JavaScript and excludes nonexistent years and pages',async({browser,request})=>{
 const context=await browser.newContext({javaScriptEnabled:false});const page=await context.newPage();
 try{
  await page.goto('/archive/2026/');
  await expect(page.locator('main .archive-post')).toHaveCount(25);
  await page.getByRole('navigation',{name:'分页',exact:true}).getByRole('link',{name:'下一页'}).click();
  await expect(page.locator('main .archive-post')).toHaveCount(Math.min(25,archiveRecords.filter(r=>r.date?.startsWith('2026-')).length-25));
  const canonical=await page.locator('link[rel="canonical"]').getAttribute('href');expect(canonical).toMatch(/\/archive\/2026\/page\/2\/$/);
 }finally{await context.close();}
 for(const path of ['/archive/1900/','/archive/page/0/','/archive/page/1/',`/archive/page/${Math.ceil(archiveRecords.length/25)+1}/`,'/archive/2025/page/2/','/archive/undated/page/3/'])expect((await request.get(path)).status(),path).toBe(404);
});

test('desktop navigation stays visible without collisions, including while searching',async({page})=>{
 const checkLayout=async(width:number)=>{
  const result=await page.locator('#navbar').evaluate(nav=>{
   const brand=nav.querySelector('a[href="/"]')!.getBoundingClientRect();
   const controls=nav.querySelector('.nav-tools')!.getBoundingClientRect();
   const links=[...nav.querySelectorAll('.nav-links a')].filter(a=>a.getBoundingClientRect().width>0);
   const measured=links.map(a=>{
    const bounds=a.getBoundingClientRect();
    const label=[...a.childNodes].find(node=>node.nodeType===Node.TEXT_NODE&&node.textContent!.trim());
    const range=document.createRange();range.selectNodeContents(label!);
    const rects=[...range.getClientRects()].filter(rect=>rect.width>0&&rect.height>0);
    const height=Math.max(...rects.map(rect=>rect.bottom))-Math.min(...rects.map(rect=>rect.top));
    const lineHeight=parseFloat(getComputedStyle(a).lineHeight);
    return {label:label!.textContent!.trim(),height,lineHeight,left:bounds.left,right:bounds.right,brandRight:brand.right,controlsLeft:controls.left,safe:height<=lineHeight+1&&bounds.left>=brand.right&&bounds.right<=controls.left};
   });
   return {visible:links.length,safe:measured.every(link=>link.safe),measured};
  });
  expect(result.visible,`Desktop links must be visible at ${width}px`).toBe(6);
  const icons=page.locator('#navbar .navbar-links a .navbar-icon');
  await expect(icons).toHaveCount(6);
  for(const icon of await icons.all())await expect(icon,`Navigation icons must be visible at ${width}px`).toBeVisible();
  expect(result.safe,`${width} ${JSON.stringify(result.measured)}`).toBe(true);
  await expect(page.locator('#nav-menu-switch')).toBeHidden();
 };
 for(const width of [1024,1100,1279,1280,1360,1399,1400,1440,1920]){
  await page.setViewportSize({width,height:900});await page.goto('/archive/');
  await checkLayout(width);
  await page.locator('#search-switch[data-search-ready]').click();
  await expect(page.locator('#search-input')).toBeFocused();
  await checkLayout(width);
  await page.keyboard.press('Escape');
  await expect(page.locator('#search-switch')).toBeFocused();
 }
});

test('legacy archive filters still reach their subjects and generated archives appear in sitemap',async({page})=>{
 for(const [query,destination] of [['category=编译原理','/courses/compiler-principles/'],['tag=机器人','/search/?tag='+encodeURIComponent('机器人')],['page=2','/archive/page/2/']]){
  await page.goto('/archive/?'+query);await expect(page).toHaveURL(destination);
 }
 const sitemap=await (await page.request.get('/sitemap.xml')).text();
 for(const path of ['/archive/','/archive/page/2/','/archive/2026/','/archive/2026/page/2/','/archive/2025/','/archive/undated/'])expect(sitemap).toContain(path+'</loc>');
});

test('archives display actual hashtags and collection page numbers work without JavaScript',async({browser})=>{
 const context=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:844}});
 try{
  const page=await context.newPage();
  for(const [path,target] of [['/archive/',3],['/papers/topics/robotics/',2]] as const){
   const root=path;
   await page.goto(root);
   if(path==='/archive/'){
    const rows=await page.locator('main .archive-post').evaluateAll(items=>items.map(item=>({
     href:item.getAttribute('href'),
     tags:item.querySelector('.archive-subject')?.textContent??'',
    })));
    expect(rows).toEqual(archiveRecords.slice(0,25).map(record=>({
     href:record.canonicalPath,
     tags:[...new Set(record.tags?.map(tag=>tag.trim()).filter(Boolean))].map(tag=>'#'+tag).join(' '),
    })));
   }
   const nav=page.getByRole('navigation',{name:'分页',exact:true});
   await nav.getByRole('link',{name:'第 '+target+' 页'}).click();
   await expect(page).toHaveURL(root+'page/'+target+'/');
   await expect(nav.locator('[aria-current="page"]')).toHaveText(String(target));
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
   await nav.getByRole('link',{name:'第 1 页'}).click();
   await expect(page).toHaveURL(root);
  }
 }finally{await context.close();}
});
