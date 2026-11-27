// Проверка расчёта денег: лимит, итоги месяца, долг себе на брокер, командировка, остатки счетов, долг.
// Chrome без окна, временный пустой профиль, свой сервер на случайном порту, свой небольшой набор записей,
// часы остановлены на 20.11.2026 12:00 по Москве. Реальные данные не затрагиваются.
// Ожидаемые суммы посчитаны руками в копейках (расчёт — в комментарии у каждой). Тест упал — приложение стало считать иначе.
// Запуск:  node audit/tools/money-test.js [путь к index.html]
const { spawn } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os'), http = require('http');
const CHROME = process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PAGE = fs.readFileSync(path.resolve(process.argv[2] || path.join(__dirname, '..', '..', 'index.html')));
const at = (d, h = 9) => Date.parse(`${d}T${String(h).padStart(2, '0')}:00:00+03:00`);
const NOW = at('2026-11-20', 12), OCT1 = at('2026-10-01', 0);
let n = 0;
const rec = (date, o) => ({ id: 't' + ++n, note: '', date, created: at(date), ...o });
const inc = (date, cat, amount, acc, o) => rec(date, { type: 'in', cat, amount, acc, ...o });
const out = (date, cat, amount, acc, o) => rec(date, { type: 'out', cat, amount, acc, ...o });
const tr = (date, amount, from, to) => rec(date, { type: 'transfer', amount, from, to });
const trip = { scope: 'trip' };
const SEED = {
  items: [
    inc('2026-10-20', 'salary', 100000, 'sber'), out('2026-10-21', 'lunch', 2345.67, 'sber'), tr('2026-10-25', 10000, 'sber', 'broker'),
    inc('2026-11-05', 'salary', 100000, 'sber'), inc('2026-11-12', 'side', 1234.55, 'tbank'), inc('2026-11-14', 'dividends', 500, 'broker'),
    out('2026-11-06', 'grocery', 3450.75, 'pocket'), out('2026-11-07', 'family', 10000, 'sber'), out('2026-11-08', 'sadaqa', 500, 'pocket'),
    tr('2026-11-09', 4000, 'sber', 'broker'), out('2026-11-15', 'taxi', 1200, 'tbank'),
    inc('2026-11-01', 't_allow', 28500, 'tbank', trip), out('2026-11-03', 't_flat', 20000, 'tbank', trip), out('2026-11-16', 't_grocery', 9000.5, 'tbank', trip),
    rec('2026-11-02', { type: 'debt', dir: 'out', amount: 5000, acc: 'pocket', label: 'Дал в долг: Тест', debt: 'd1' }),
    rec('2026-11-18', { type: 'debt', dir: 'back', amount: 1500.25, acc: 'pocket', label: 'Возврат долга: Тест', debt: 'd1' })],
  debts: [{ id: 'd1', name: 'Тест', amount: 5000, returned: 1500.25, date: '2026-11-02', note: '', created: at('2026-11-02') }],
  settings: {
    budget: 30000, limitSet: true, lastBackup: NOW, brokerPct: 15,
    // 10 % до 10 ноября, 15 % с него; «Сверить» 31 октября: долг себе 500 ₽
    brokerPctHist: [{ pct: 10, from: 0 }, { pct: 15, from: at('2026-11-10', 10) }], brokerOwed: { amount: 500, at: at('2026-10-31', 20) },
    wallets: { sber: { amount: 50000, at: OCT1 }, tbank: { amount: 10000, at: OCT1 }, pocket: { amount: 20000, at: OCT1 }, broker: { amount: 100000, at: OCT1 } } }
};
const EXPECT = {
  income: 101734.55,     // 100 000 + 1 234,55 + 500 (дивиденды тоже доход месяца)
  spent: 15651.25,       // 3 450,75 + 10 000 + 500 + 1 200 + перерасход командировки 500,50
  balance: 86083.3,      // 101 734,55 − 15 651,25
  inLimit: 15151.25,     // без садаки: 3 450,75 + 10 000 + 1 200 + 500,50
  left: 14848.75,        // 30 000 − 15 151,25
  outside: 500,          // садака
  perDay: 1349,          // 14 848,75 / 11 дней (20–30 ноября), вниз до рубля
  dueMonth: 10185.18,    // 10 % от 100 000 + 15 % от 1 234,55 = 10 185,1825; дивиденды на брокерский — без %
  sentMonth: 4000,
  restMonth: 6185.18,    // 10 185,18 − 4 000
  brokerOwed: 6685.18,   // 500 по сверке + 6 185,18
  tripAvail: 28500, tripSpent: 29000.5, tripLeft: -500.5, tripOver: '{"2026-11":[500.5,"2026-11-16"]}',
  sber: 223654.33,       // 50 000 + 100 000 − 10 000 − 2 345,67 + 100 000 − 10 000 − 4 000
  tbank: 9534.05,        // 10 000 + 28 500 − 20 000 − 9 000,50 − 1 200 + 1 234,55
  pocket: 12549.5,       // 20 000 − 3 450,75 − 500 − 5 000 + 1 500,25
  brokerAcc: 114500,     // 100 000 + 10 000 + 4 000 + 500
  debtLeft: 3499.75,     // 5 000 − 1 500,25
  octIncome: 100000, octInLimit: 2345.67, octBroker: 10000
};
// before the app: the clock stands at NOW (and goes on from there), the test records are in this empty profile
const BOOT = `(()=>{const D=Date,off=${NOW}-D.now();class F extends D{constructor(...a){a.length?super(...a):super(D.now()+off)}static now(){return D.now()+off}}window.Date=F;
  if(!localStorage.getItem('expenses-v1'))localStorage.setItem('expenses-v1',${JSON.stringify(JSON.stringify(SEED))})})()`;
const GOT = `const v=id=>$(id)._full??$(id).textContent, num=s=>+String(s).replace(/[^\\d,−-]/g,'').replace('−','-').replace(',','.');
  const row=l=>{const r=[...$('brokerBox').querySelectorAll('.zrow')].find(r=>r.querySelector('span')?.textContent===l);return r?num(r.querySelector('b').textContent):null};
  const t=tripNow(), o=monthStats('2026-10');
  return {income:num(v('incomeTotal')),spent:num(v('allOut')),balance:num(v('balance')),inLimit:num(v('limitSpent')),left:num(v('total')),outside:num(v('limitLine')),
    perDay:num(v('limitMsg').split('до')[0]),dueMonth:row('Нужно отложить за месяц'),sentMonth:row('Уже переведено'),restMonth:row('Осталось перевести'),brokerOwed:brokerOwed(),
    tripAvail:t.avail,tripSpent:t.spent,tripLeft:t.left,tripOver:JSON.stringify(tripOverBy()),
    sber:walletValue('sber'),tbank:walletValue('tbank'),pocket:walletValue('pocket'),brokerAcc:walletValue('broker'),debtLeft:debtLeft(state.debts[0]),
    octIncome:r2(o.inc),octInLimit:r2(o.lim),octBroker:o.broker}`;

const sleep = ms => new Promise(r => setTimeout(r, ms));
const PROFILE = fs.mkdtempSync(path.join(os.tmpdir(), 'moi-rashody-money-test-'));
const srv = http.createServer((q, s) => { if (q.url === '/') { s.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); s.end(PAGE); } else { s.writeHead(404); s.end(); } }).listen(0, '127.0.0.1');
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${PROFILE}`, '--no-first-run', '--no-default-browser-check', '--disable-extensions', 'about:blank'], { stdio: 'ignore' });
(async () => {
  let ws;
  for (let i = 0; i < 100 && !ws; i++) {
    try { const port = fs.readFileSync(path.join(PROFILE, 'DevToolsActivePort'), 'utf8').split('\n')[0]; const p = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page'); if (p) ws = new WebSocket(p.webSocketDebuggerUrl); } catch { }
    if (!ws) await sleep(200);
  }
  if (!ws) throw new Error('Chrome не ответил');
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let id = 0; const pend = new Map();
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { const { ok, no } = pend.get(m.id); pend.delete(m.id); m.error ? no(new Error(m.error.message)) : ok(m.result); } };
  const send = (method, params = {}) => new Promise((ok, no) => { const i = ++id; pend.set(i, { ok, no }); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async expr => { const r = await send('Runtime.evaluate', { expression: `(()=>{${expr}})()`, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  const errs = []; ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description);
    // render() catches a part that fails to draw and only logs it: that counts as an error too
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errs.push(m.params.args.map(a => a.description ?? a.value).join(' ')); });
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setTimezoneOverride', { timezoneId: 'Europe/Moscow' });
  await send('Emulation.setDeviceMetricsOverride', { width: 440, height: 956, deviceScaleFactor: 1, mobile: false });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: BOOT });
  await send('Page.navigate', { url: `http://127.0.0.1:${srv.address().port}/` });
  for (let i = 0; i < 50 && !(await ev('return typeof state==="object"&&state.ready').catch(() => false)); i++) await sleep(200);
  const got = await ev(GOT);
  const bad = Object.keys(EXPECT).filter(k => got[k] !== EXPECT[k]);
  for (const k of Object.keys(EXPECT)) console.log(`${bad.includes(k) ? 'НЕ ТАК' : 'верно '}  ${k}: ${got[k]}${bad.includes(k) ? `, ждали ${EXPECT[k]}` : ''}`);
  if (errs.length) console.log('Ошибки на странице:\n' + errs.join('\n'));
  console.log(bad.length ? `\nНе сошлось: ${bad.length} из ${Object.keys(EXPECT).length}` : errs.length ? '\nСуммы сошлись, но на странице ошибки' : `\nВсё сошлось (проверено сумм: ${Object.keys(EXPECT).length})`);
  if (bad.length || errs.length) process.exitCode = 1;
  ws.close();
})().catch(e => { console.error('ОШИБКА: ' + e.message); process.exitCode = 1; }).finally(async () => {
  try { chrome.kill(); } catch { }
  srv.close(); await sleep(500); try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch { }
});
