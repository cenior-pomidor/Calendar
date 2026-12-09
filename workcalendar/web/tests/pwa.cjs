// Run against a local test server: npm run test:browser. Uses disposable browser profiles.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const {createServer,request}=require('node:http');
const {request:httpsRequest}=require('node:https');
(async () => {
  const backend=new URL(process.env.CALENDAR_URL||'http://localhost:3211');let disconnected=false;
  const proxy=createServer((req,res)=>{if(disconnected&&req.url.startsWith('/api/')){res.writeHead(503,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Test connection unavailable'}));return;}const target=new URL(req.url,backend);const headers={...req.headers,host:backend.host,...(req.headers.origin?{origin:backend.origin}:{})};const upstream=(target.protocol==='https:'?httpsRequest:request)(target,{method:req.method,headers},r=>{res.writeHead(r.statusCode,r.headers);r.pipe(res);});upstream.on('error',()=>{res.writeHead(503);res.end();});req.pipe(upstream);});await new Promise(r=>proxy.listen(0,'127.0.0.1',r));
  const browser = await chromium.launch({headless:true,args:['--no-sandbox']});
  try {
    const a=await browser.newContext({viewport:{width:360,height:800}}),page=await a.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    const base='http://localhost:'+proxy.address().port;
    await page.goto(base); await page.waitForSelector('.calendar-grid');
    await page.getByRole('button',{name:'Настроить',exact:true}).click();
    await page.getByLabel('Ставка за час').fill('300');
    await page.getByRole('button',{name:'Применить график',exact:true}).click();
    await page.getByRole('button',{name:'Отметить',exact:true}).click();
    await page.getByLabel('Фактически отработано, часов').fill('10.5');
    await page.getByRole('button',{name:'Отметить часы',exact:true}).click();
    await page.waitForSelector('.worked-detail');
    assert.match(await page.locator('.worked-detail').innerText(),/3\s*150/);
    async function note(p,text){await p.locator('.note-box').click();await p.getByLabel('Текст заметки').fill(text);await p.getByRole('button',{name:'Сохранить',exact:true}).click();}
    await note(page,'Первая заметка');await note(page,'Заметка изменена');
    const bottom=page.getByRole('navigation',{name:'Мобильная навигация'});
    await bottom.getByRole('button',{name:'Настройки',exact:true}).click();
    await page.getByRole('button',{name:'Светлая',exact:true}).click();
    assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
    await page.getByRole('button',{name:'Управление шрифтами',exact:true}).click();
    await page.getByRole('button',{name:/Inner City/}).click();
    await page.getByRole('button',{name:'Закрыть',exact:true}).click();
    await bottom.getByRole('button',{name:'Календарь',exact:true}).click();
    const englishMonth=new Intl.DateTimeFormat('en-GB',{month:'long'}).format(new Date());
    assert.ok((await page.locator('h1').innerText()).includes(englishMonth));
    for(const width of [360,390,768,1280]){await page.setViewportSize({width,height:900});assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));}
    await page.setViewportSize({width:360,height:800});
    await bottom.getByRole('button',{name:'Настройки',exact:true}).click();
    await page.getByRole('button',{name:'Тёмная',exact:true}).click();
    await page.getByRole('combobox',{name:'Шрифт календаря',exact:true}).selectOption('STANDARD');
    const offset=page.getByRole('spinbutton',{name:'Смещение от конца смены, минут',exact:true});await offset.fill('');await offset.pressSequentially('-720');await offset.blur();assert.equal(await offset.inputValue(),'-720');
    await page.getByRole('button',{name:/Подключить синхронизацию/}).click();
    await page.getByRole('button',{name:'Создать аккаунт',exact:true}).click();
    const name='e2e-'+Date.now(),password='strong-test-pass-2026';
    await page.getByLabel('Логин',{exact:true}).fill(name);await page.getByLabel('Пароль',{exact:true}).fill(password);
    await page.getByRole('dialog').locator('button[type=submit]').click();await page.waitForSelector('dialog',{state:'hidden'});
    const synced=p=>p.waitForFunction(()=>document.querySelector('.sync-status')?.textContent.includes('Синхронизировано'));
    await synced(page);
    const b=await browser.newContext({viewport:{width:390,height:844}}),p2=await b.newPage();
    await p2.goto(backend.href);await p2.waitForSelector('.calendar-grid');await p2.locator('.sync-status').click();
    await p2.getByLabel('Логин',{exact:true}).fill(name);await p2.getByLabel('Пароль',{exact:true}).fill(password);
    await p2.getByRole('dialog').getByRole('button',{name:'Войти',exact:true}).click();await p2.waitForSelector('.worked-detail');
    assert.match(await p2.locator('.note-box').innerText(),/Заметка изменена/);
    console.log('PASS: schedule, hours, pay, note editing, fonts, themes, 360–1280px, account sync');
    // A real local proxy disconnects API traffic, including worker requests that CDP offline emulation may leave online.
    disconnected=true;await a.setOffline(true);
    await bottom.getByRole('button',{name:'Календарь',exact:true}).click();await note(page,'Офлайн версия');
    await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
    await page.reload();await page.waitForSelector('.calendar-grid');assert.match(await page.locator('.note-box').innerText(),/Офлайн версия/);
    await note(p2,'Версия другого устройства');await synced(p2);
    disconnected=false;await a.setOffline(false);await page.locator('.sync-status').click();
    await page.getByRole('dialog').waitFor();await page.getByRole('button',{name:/Взять с сервера/}).click();await page.waitForSelector('dialog',{state:'hidden'});
    assert.match(await page.locator('.note-box').innerText(),/Версия другого устройства/);
    await bottom.getByRole('button',{name:'Финансы',exact:true}).click();await page.getByRole('button',{name:/Внести сумму/}).first().click();
    await page.getByLabel('Получено,').fill('1000');await page.getByRole('button',{name:'Сохранить',exact:true}).click();await synced(page);
    console.log('PASS: offline reload, conflict resolution, received payout');
    // Expired / revoked sessions must allow reauthentication without deleting local data.
    await page.request.post(base+'/api/logout',{data:{}});await page.locator('.sync-status').click();
    await page.waitForFunction(()=>document.querySelector('.sync-status')?.textContent.includes('Войдите снова'));
    await page.locator('.sync-status').click();await page.getByLabel('Логин',{exact:true}).fill(name);await page.getByLabel('Пароль',{exact:true}).fill(password);
    await page.getByRole('dialog').getByRole('button',{name:'Войти',exact:true}).click();await page.waitForSelector('dialog',{state:'hidden'});await synced(page);
    assert.equal(errors.length,0,errors.join('\n'));console.log('PASS: reauthentication; no browser errors. Test account:',name);
  }finally{await browser.close();proxy.closeAllConnections();await new Promise(r=>proxy.close(r));}
})().catch(e=>{console.error(e);process.exit(1)});
