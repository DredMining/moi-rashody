// Проверка расчёта денег: лимит, итоги месяца, долг себе на брокер, командировка, остатки счетов, долг;
// затем закят и долги — 8 случаев, счета с переводами — 7, отчёт командировки через кнопку «Закончилась» — 3,
// оплата и «Пересчитать» закята с кнопками провала ниже нисаба — 10, «+ Получено» командировочные — 2,
// выключатели разделов и сумма командировочных — 18, первый запуск (шаги нового человека) — 3, лимит по месяцам — 8, копия перед обновлением — 3,
// файл со старого адреса — 2,
// срок закята заранее и «Не знаю дату» — 12, срок возврата долга — 9, итоги за год и таблицы за месяц, год и всё время — 8, свой лимит у категории — 14, с каких доходов откладывать — 12, код на вход и пароль на копию — 8,
// один счёт уже выбран и своя плитка из «Другого» — 13, каждый на своём наборе записей;
// в конце свои клавиатуры — нажатия в режиме телефона (12 проверок) — и двойное нажатие на новой записи (6 проверок).
// Chrome без окна, временный пустой профиль, свой сервер на случайном порту, свои небольшие наборы записей,
// часы остановлены на 20.11.2026 12:00 по Москве. Реальные данные не затрагиваются.
// Ожидаемые суммы посчитаны руками в копейках (расчёт — в комментарии у каждой). Тест упал — приложение стало считать иначе.
// Запуск:  node audit/tools/money-test.js [путь к index.html]
const { spawn } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os'), http = require('http');
const CHROME = process.env.CHROME || (process.platform === 'darwin'
  ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  : 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe');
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
  inLimit: 5151.25,      // без «Отдельно» (Семья, Садака): 3 450,75 + 1 200 + 500,50
  left: 24848.75,        // 30 000 − 5 151,25
  outside: 10500,        // «Отдельно»: Семья 10 000 + садака 500
  perDay: 2258,          // 24 848,75 / 11 дней (20–30 ноября), вниз до рубля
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

// Закят и долги: серебро 100 ₽/г — нисаб 59 500 ₽, на Сбере 100 000 ₽ с начала года закята. [что проверяем, набор, что ждём, новое имя должника]
const ZS = (items, debts, start, zx) => ({ items, debts, settings: { budget: 30000, limitSet: true, lastBackup: NOW, wallets: { sber: { amount: 100000, at: at(start, 8) } },
  zakat: { metal: 'silver', price: 100, priceAt: at('2026-11-01'), start, paidFrom: start, ...zx } } });
const loan = o => ({ id: 'd1', name: 'Тест', amount: 20000, returned: 0, date: '2025-07-01', note: '', created: at('2025-07-01'), ...o });
const lent = () => rec('2025-07-01', { type: 'debt', dir: 'out', amount: 20000, acc: 'sber', label: 'Дал в долг: Тест', debt: 'd1' });
const back = () => ({ ...rec('2026-11-10', { type: 'debt', dir: 'back', amount: 10000, acc: 'sber', label: 'Возврат долга: Тест', debt: 'd1' }), id: 'RET' });
const ZAKAT = [
  ['100 000 весь год: 2,5 %', ZS([], [], '2025-06-01'), { years: [2500], owed: 2500 }],
  ['дал в долг 20 000, надёжный: 80 000 на счёте + 20 000 долг', ZS([lent()], [loan()], '2025-06-01'), { years: [2500], owed: 2500 }],
  ['тот же долг сомнительный: в нисаб входит, в базу нет; с возврата 10 000 за 1 год — 250', ZS([lent()], [loan({ doubtful: true })], '2025-06-01'), { years: [2000], owed: 2000, ids: ['d1'], ret10k: 250 }],
  ['взял в долг 50 000: свои долги не вычитаются', ZS([rec('2025-07-01', { type: 'debt', dir: 'in', amount: 50000, acc: 'sber', label: 'Взял в долг: Тест', debt: 'm1' })],
    [{ id: 'm1', name: 'Тест', amount: 50000, returned: 0, date: '2025-07-01', note: '', mine: true, created: at('2025-07-01') }], '2025-06-01'), { years: [3750], owed: 3750 }],
  // 15.06.2024 — день Арафа 1445 г., 05.06.2025 — 1446 г.
  ['два года, первый не оплачен: (100 000 − 2 500) × 2,5 %', ZS([], [], '2024-06-15'), { years: [2500, 2437.5], due: ['2025-06-05', '2026-05-26'], owed: 4937.5 }],
  ['оплачено 2 500 после срока', ZS([rec('2026-06-10', { type: 'out', cat: 'zakat', amount: 2500, acc: 'sber' })], [], '2025-06-01'), { years: [2500], owed: 0 }],
  ['ниже нисаба с 1 октября по 1 декабря: год не засчитан, приложение спрашивает', ZS([rec('2025-10-01', { type: 'out', cat: 'other', label: 'Покупка', amount: 60000, acc: 'sber' }),
    rec('2025-12-01', { type: 'in', cat: 'salary', amount: 60000, acc: 'sber' })], [], '2025-06-01'), { years: [], dip: ['2025-10-01', '2025-12-01'] }],
  ['должника переименовали в «Изменить долг»: строка закята с новым именем', ZS([lent(), back()], [loan({ doubtful: true, returned: 10000 })], '2025-06-01',
    { years: [{ due: '2026-05-22', start: '2025-06-01', amount: 2000, ids: ['d1'], at: at('2026-05-22') }], start: '2026-05-22',
      extra: [{ date: '2026-11-10', amount: 250, label: 'Закят с долга: Тест — за 1 год', debt: 'd1', rec: 'RET', n: 1 }] }),
    { label: 'Закят с долга: Иван Петров — за 1 год', retLabel: 'Возврат долга: Иван Петров' }, 'Иван Петров']
];
const ZGOT = `const z=zset(), y=z.years||[], dp=zDip(z,zModel()), d1=state.debts.find(d=>d.id==='d1');
  return {years:y.map(x=>x.amount),due:y.map(x=>x.due),owed:zLedger(z).owed,ids:y.flatMap(x=>x.ids||[]),dip:dp?[dp.d,dp.back]:null,
    ret10k:d1?zDebtX(d1,10000)?.amount??0:null,label:(z.extra||[])[0]?.label,retLabel:state.items.find(i=>i.id==='RET')?.label}`;

// Счета и переводы: Сбер 50 000, Т-Банк 10 000, брокерский 100 000, копильник 0 вписаны 1 октября. [что проверяем, набор, что ждём, 'recon' — сверка Сбера]
const AS = (items, x) => ({ items, debts: [], settings: { budget: 30000, limitSet: true, lastBackup: NOW, ...x,
  wallets: Object.fromEntries(Object.entries({ sber: 50000, tbank: 10000, broker: 100000, piggy: 0 }).map(([k, v]) => [k, { amount: v, at: OCT1 }])) } });
const ACCOUNTS = [
  ['перевод 5 000,50 со Сбера на Т-Банк: не доход и не трата', AS([tr('2026-11-05', 5000.5, 'sber', 'tbank')]), { sber: 44999.5, tbank: 15000.5, income: 0, spent: 0, total: 160000 }],
  ['на брокерский 10 000 и обратно 3 000: долг себе 20 000 − 10 000 + 3 000', AS([tr('2026-11-05', 10000, 'sber', 'broker'), tr('2026-11-10', 3000, 'broker', 'sber')],
    { brokerOwed: { amount: 20000, at: at('2026-11-01') } }), { sber: 43000, broker: 107000, owed: 13000, spent: 0 }],
  ['старая запись «Брокер» расходом со Сбера: деньги ушли на брокерский, в лимит не идут', AS([rec('2026-11-05', { type: 'out', cat: 'broker', amount: 2000, acc: 'sber' })]), { sber: 48000, broker: 102000, inLimit: 0 }],
  ['1 000 в копильник: не трата', AS([tr('2026-11-05', 1000, 'sber', 'piggy')]), { sber: 49000, piggy: 1000, spent: 0 }],
  ['трата за 20 сентября, внесённая после того, как вписан остаток: уже в нём', AS([{ ...rec('2026-09-20', { type: 'out', cat: 'taxi', amount: 700, acc: 'sber' }), created: at('2026-11-02') }]), { sber: 50000 }],
  ['перевод 60 000 при 50 000 на Сбере: предупреждение «будет −10 000»', AS([]), { overAfter: -10000 }],
  ['сверка: на Сбере на самом деле 48 765,43 → «Записать как неучтённую трату» 1 234,57', AS([]), { sberAfter: 48765.43, recon: ['out', 1234.57, 'other'] }, 'recon']
];
const AGOT = `const num=s=>+String(s).replace(/[^\\d,−-]/g,'').replace('−','-').replace(',','.'), n=state.items.find(i=>i.label==='Неучтённое'),
    o=overdraw({type:'transfer',from:'sber',to:'tbank',amount:60000,date:'2026-11-20',created:Date.now()});
  return {sber:walletValue('sber'),tbank:walletValue('tbank'),broker:walletValue('broker'),piggy:walletValue('piggy'),income:num($('incomeTotal')._full),spent:num($('allOut')._full),
    inLimit:num($('limitSpent').textContent),owed:brokerOwed(),total:num($('moneyTotal').textContent),overAfter:o?o.after:null,sberAfter:walletValue('sber'),recon:n?[n.type,n.amount,n.cat]:null}`;

// Отчёт командировки: отмечено «Началась» 1 ноября, командировочные на Т-Банк; «Закончилась» нажимается дважды, как пальцем. [что проверяем, набор, что ждём]
const TS = (items, debts) => ({ items, debts, settings: { budget: 30000, limitSet: true, lastBackup: NOW, tripBegun: at('2026-11-01', 8) } });
const tp = (date, cat, amount, type = 'out') => rec(date, { type, cat, amount, acc: 'tbank', scope: 'trip' });
const TRIPS = [
  ['28 500 − 13 000 − 4 321,50: остаток 11 178,50 в доходы', TS([tp('2026-11-01', 't_allow', 28500, 'in'), tp('2026-11-03', 't_flat', 13000), tp('2026-11-05', 't_grocery', 4321.5)], []),
    { lines: [['Выдано', 28500], ['Потрачено', 17321.5], ['Квартира', 13000], ['Продукты', 4321.5], ['Остаток — в доходы', 11178.5]], rec: ['trip_left', 11178.5],
      window: true, title: 'Командировка: 1 нояб. — 20 нояб. 2026' }],
  ['28 500 − 30 000: перерасход 1 500 — ваш расход, в лимите месяца', TS([tp('2026-11-01', 't_allow', 28500, 'in'), tp('2026-11-03', 't_flat', 30000)], []),
    { lines: [['Выдано', 28500], ['Потрачено', 30000], ['Квартира', 30000], ['Перерасход — из своих денег', 1500]], rec: ['trip_extra', 1500], inLimit: 1500, window: true }],
  ['15 000 за двоих, напарник вернул 3 000: своя часть 7 500, «осталось 4 500»', TS([tp('2026-11-01', 't_allow', 28500, 'in'), { ...tp('2026-11-03', 't_flat', 7500), created: at('2026-11-03', 10) },
      rec('2026-11-03', { type: 'debt', dir: 'out', amount: 7500, acc: 'tbank', label: 'Дал в долг: Ислам', debt: 'p1', created: at('2026-11-03', 10) })],
    [{ id: 'p1', name: 'Ислам', amount: 7500, returned: 3000, date: '2026-11-03', note: 'командировка: Квартира', trip: 1, created: at('2026-11-03', 10) }]),
    { lines: [['Выдано', 28500], ['Потрачено', 7500], ['Квартира', 7500], ['Напарник должен', 7500, 'Ислам · вернул 3 000 ₽, осталось 4 500 ₽'], ['Остаток — в доходы', 21000]],
      rec: ['trip_left', 21000], window: true }]
];
// «+ Получено» на Итогах (03.12.2026): сумма (28 500 — можно поменять) → «Далее» → «Куда пришли?», счёт не выбран, комментария нет.
// [что проверяем, набор, что ждём, [сумма в поле или null — не трогать, плитка]]
const GETS = [
  ['28 500 как есть → ВТБ: запись командировочных на ВТБ, без комментария', TS([], []),
    { picked: 0, note: false, button: 'Записать +28 500 ₽ · ВТБ', rec: ['in', 't_allow', 'trip', 28500, 'vtb', ''], amount: '' }, [null, 'vtb']],
  ['сумма изменена на 30 000,50 → Сбер', TS([], []), { picked: 0, note: false, button: 'Записать +30 000,50 ₽ · Сбербанк', rec: ['in', 't_allow', 'trip', 30000.5, 'sber', ''], amount: '' }, ['30000,5', 'sber']]
];
const GACT = ([v, acc]) => `const w=t=>new Promise(f=>setTimeout(f,t)), nb=s=>String(s).replace(/[\u00a0\u202f]/g,' '), r=window.__r={};
  state.editing='allow';render();await w(200);if(${JSON.stringify(v)}!==null)$('aInput').value=${JSON.stringify(v)};$('aForm').requestSubmit();await w(300);
  r.picked=document.querySelectorAll('#sheetBody [data-acc][aria-pressed="true"]').length;r.note=!!$('accNote');
  document.querySelector('#sheetBody [data-acc="'+${JSON.stringify(acc)}+'"]').click();r.button=nb($('accGo').textContent);$('accGo').click();return 1`;
// «Настройки счетов» на «Деньгах» (03.12.2026): свои счета, имя и цвет, скрыть, удалить. Своя карта «Альфа» (aalfa01):
// остаток 1 000 вписан 1 ноября, потом трата 250. [что проверяем, набор, что ждём, что нажать или null]
const ACCSET = (items, accounts, w) => ({ items, debts: [], settings: { budget: 30000, limitSet: true, lastBackup: NOW, accounts,
  wallets: { aalfa01: { amount: 1000, at: at('2026-11-01', 8) }, vtb: { amount: 500, at: at('2026-11-01', 8) }, ...w } } });
const ALFA = { custom: [{ id: 'aalfa01', name: 'Альфа', g: 'card', color: '#FF8A5B' }] };
// свои плитки (04.12): «Кофе» в «Повседневных», «Подарки маме» в «Отдельно» — обе в лимите, как «Семья»
const OWNCAT = s => (s.settings.cats = { added: [{ id: 'ucoffee1', name: 'Кофе', g: 'daily', ic: '☕' }, { id: 'umama01', name: 'Подарки маме', g: 'sep' }] }, s);
const SPENT = [rec('2026-11-10', { type: 'out', cat: 'taxi', amount: 250, acc: 'aalfa01' })];
const ED = (id, a) => `document.querySelector('[data-acced="${id}"]').click();await w(300);${a}await w(500);r.err=$('aeErr')?.textContent||'';`;
const NAME = v => `const i=$('aeName');i.value=${JSON.stringify(v)};i.dispatchEvent(new Event('input',{bubbles:true}));$('aeForm').requestSubmit();`;
// режим дрожания на «Деньгах», «−» у счёта id, в вопросе — первая кнопка («Удалить» или «Понятно»)
const JIG = id => `jigW.on=true;jigW.redo();document.querySelector('#wallets [data-w="${id}"] .jx').click();await w(300);r.alert=document.querySelector('.ialert b')?.textContent.replace(/[  ]/g,' ');
  document.querySelector('.ialert [data-n="0"]').click();await w(600);`;
const SETS = [
  ['«+ Добавить карту» «Альфа»: появляется среди карт и в «Откуда?»', ACCSET([], {}), { custom: ['Альфа:card'], accs: ['Сбербанк', 'Т-Банк', 'ВТБ', 'Альфа', 'Наличка', 'Подушка'] },
    `document.querySelector('[data-accnew="card"]').click();await w(300);${NAME('Альфа')}await w(500);`],
  ['своя карта считается как все: 1 000 − 250 = 750, и она в «Всего денег»', ACCSET(SPENT, ALFA), { alfa: 750, inTotal: true }, null],
  ['ВТБ переименован в «Озон»: новое имя в списках, записи те же', ACCSET([], {}), { vtbName: 'Озон', names: { vtb: 'Озон' }, err: '' }, ED('vtb', NAME('Озон'))],
  ['ВТБ с 500 ₽ не скрывается', ACCSET([], {}), { hidden: [], err: 'На счёте 500 ₽. Сначала переведите деньги на другой счёт.' }, ED('vtb', `$('aeHide').click();`)],
  ['пустой Т-Банк скрывается: пропал из «Откуда?»', ACCSET([], {}), { hidden: ['tbank'], inPick: false }, ED('tbank', `$('aeHide').click();`)],
  ['«Альфа» с записью не удаляется', ACCSET(SPENT, ALFA), { custom: ['Альфа:card'], err: 'По этому счёту есть записи — удалить нельзя, только скрыть.' }, ED('aalfa01', `$('aeDel').click();`)],
  // аудит 03.12: скрыт пустым, потом его трату удалили — на нём снова 500, «Всего денег» их видит (ВТБ 500 + Т-Банк 500)
  ['скрытый Т-Банк, на котором снова 500 ₽: в списке и в «Всего денег»', ACCSET([], { hidden: ['tbank'] }, { tbank: { amount: 500, at: at('2026-11-01', 8) } }), { total: 1000, tbankRow: true }, null],
  // «−» на «Деньгах» (режим как на iPhone, аудит 03.12): с деньгами — не удаляет; с записями — прячет; пустой свой без записей — удаляет совсем
  ['«−» у ВТБ с 500 ₽: не удаляет', ACCSET([], {}), { hidden: [], alert: 'На счёте «ВТБ» 500 ₽' }, JIG('vtb')],
  ['«−» у «Альфы» с записью (остаток 0): прячет, записи на месте', ACCSET(SPENT, ALFA, { aalfa01: { amount: 250, at: at('2026-11-01', 8) } }), { custom: ['Альфа:card'], hidden: ['aalfa01'], alfaW: true }, JIG('aalfa01')],
  ['«−» у пустой «Альфы» без записей: удаляет со счётом и остатком', ACCSET([], ALFA, { aalfa01: { amount: 0, at: at('2026-11-01', 8) } }), { custom: [], hidden: [], alfaW: false }, JIG('aalfa01')],
  ['«Удалить» пустую «Альфу» в её окне (дважды): удалена со счётом и остатком', ACCSET([], ALFA, { aalfa01: { amount: 0, at: at('2026-11-01', 8) } }), { custom: [], alfaW: false },
    ED('aalfa01', `$('aeDel').click();await w(700);$('aeDel').click();`)],
  // «На что?» в режиме дрожания: «−» у «Бензина» прячет плитку, «Отменить» возвращает
  ['«−» у плитки «Бензин»: пропала, «Отменить» — вернулась', ACCSET([], {}), { tileGone: true, catHid: [] },
    `state.pend={type:'out',scope:'own',amount:100,word:'',date:today()};stepCat();await w(300);jigT.on=true;jigT.redo();
    document.querySelector('#sheetBody [data-pick="fuel"] .jx').click();await w(300);document.querySelector('.ialert [data-n="0"]').click();await w(700);
    r.tileGone=!document.querySelector('#sheetBody [data-pick="fuel"]');document.querySelector('#toast [data-u]').click();await w(500);`],
  ['«Категории» → «Бензин» → «Удалить»: плитка спрятана', ACCSET([], {}), { catHid: ['fuel'] },
    `$('catSetOpen').click();await w(300);document.querySelector('[data-cated="fuel"]').click();await w(300);$('ceHide').click();await w(500);`],
  // «Категории»: два одинаковых названия не различить в «Итогах»
  ['категорию «Бензин» не назвать «Такси»: такая уже есть', ACCSET([], {}), { err: 'Категория с таким названием уже есть.', catNames: {} },
    `$('catSetOpen').click();await w(300);document.querySelector('[data-cated="fuel"]').click();await w(300);const i=$('ceName');i.value='такси';i.dispatchEvent(new Event('input',{bubbles:true}));$('ceForm').requestSubmit();await w(500);const e=$('ceErr');r.err=e&&!e.hidden?e.textContent:'';`],
  ['«+ Добавить категорию» «Кофе» в «Повседневных»: есть плитка на «На что?»', ACCSET([], {}), { added: ['Кофе:daily'], tile: true },
    `$('catSetOpen').click();await w(300);document.querySelector('[data-cated="n:daily"]').click();await w(300);const i=$('ceName');i.value='Кофе';i.dispatchEvent(new Event('input',{bubbles:true}));$('ceForm').requestSubmit();await w(500);
    state.pend={type:'out',scope:'own',amount:100,word:'',date:today()};stepCat();await w(300);r.tile=[...document.querySelectorAll('#sheetBody [data-pick]')].some(b=>b.textContent.includes('Кофе'));`],
  // 300 (Кофе) + 1 000 (Подарки маме) = 1 300 в лимите; записи показывают свои названия
  ['своя плитка «Кофе» в лимите, «Подарки маме» из «Отдельно» — нет: 300', OWNCAT(ACCSET([rec('2026-11-10', { type: 'out', cat: 'ucoffee1', amount: 300, acc: 'vtb' }), rec('2026-11-11', { type: 'out', cat: 'umama01', amount: 1000, acc: 'vtb' })], {})),
    { lim: 300, recNames: ['Кофе', 'Подарки маме'] },
    `render();await w(200);r.lim=+$('limitSpent').textContent.replace(/[^\\d,−-]/g,'').replace(',','.');r.recNames=state.items.map(nameOf).sort();`]
];
const SETACT = a => `const w=t=>new Promise(f=>setTimeout(f,t)), r=window.__r={};setTab('money');await w(200);$('accSetOpen').click();await w(300);${a}r.err=(r.err||'').replace(/[\u00a0\u202f]/g,' ');return 1`;
const SETGOT = `const r=window.__r||{}, a=state.settings.accounts||{};return {...r,custom:(a.custom||[]).map(c=>c.name+':'+c.g),accs:ACCS.map(x=>x[1]),hidden:a.hidden||[],names:a.names||{},
  alfa:walletValue('aalfa01'),inTotal:WALLETS.some(x=>x.id==='aalfa01'),vtbName:WNAME.vtb,inPick:ACCS.some(x=>x[0]==='tbank'),
  total:+$('moneyTotal').textContent.replace(/[^\\d,−-]/g,'').replace('−','-').replace(',','.'),tbankRow:!!document.querySelector('#wallets [data-w="tbank"]'),
  alfaW:!!state.settings.wallets?.aalfa01,catNames:state.settings.cats?.names||{},catHid:state.settings.cats?.hidden||[],added:(state.settings.cats?.added||[]).map(c=>c.name+':'+c.g)}`;
const GGOT = `const r=window.__r||{}, x=state.items.find(i=>i.cat==='t_allow');return {...r,rec:x?[x.type,x.cat,x.scope,x.amount,x.acc,x.note]:null,amount:$('amount').value}`;
// sums on screen keep their no-break spaces: read as plain ones
const TGOT = `const r=repList().pop(), x=state.items.find(i=>['trip_left','trip_extra'].includes(i.cat)), nb=s=>String(s).replace(/[\\u00a0\\u202f]/g,' '),
    num=s=>+String(s).replace(/[^\\d,−-]/g,'').replace('−','-').replace(',','.');
  return {lines:r?repLines(r).map(([n,v,s])=>n.startsWith('Напарник')?[n,v,nb(s)]:[n,v]):null,rec:x?[x.cat,x.amount]:null,inLimit:num($('limitSpent').textContent),
    window:!!r&&!$('sheet').hidden&&$('sheetTitle').textContent===repTitle(r),title:r?nb(repTitle(r)):null}`;
const END = `setTab('stats');state.statView='trip';render();document.getElementById('tEnd').click();await new Promise(f=>setTimeout(f,700));document.getElementById('tEnd').click();return 1`;

// Оплата закята, «Пересчитать» и кнопки провала ниже нисаба — через настоящие кнопки. Серебро 100 ₽/г — нисаб 59 500;
// Сбер 100 000 вписан 1 июня 2025, год закята с того же дня, срок 22 мая 2026. [что проверяем, набор, что ждём, что нажать]
const ZP = (items, zx, w) => ({ items, debts: [], settings: { budget: 30000, limitSet: true, lastBackup: NOW,
  wallets: { sber: { amount: 100000, at: at('2025-06-01', 8) }, ...w }, zakat: { metal: 'silver', price: 100, priceAt: at('2026-11-01'), start: '2025-06-01', paidFrom: '2025-06-01', ...zx } } });
const LATE = at('2026-06-01');  // внесены после срока: про них забыли
const dip = (a, b) => [rec(a, { type: 'out', cat: 'other', label: 'Покупка', amount: 60000, acc: 'sber', created: LATE }), ...(b ? [rec(b, { type: 'in', cat: 'salary', amount: 60000, acc: 'sber', created: LATE })] : [])];
const Y0 = { years: [{ due: '2026-05-22', start: '2025-06-01', amount: 2500, base: 100000, price: 100, metal: 'silver', nisab: 59500, ids: [], at: at('2026-05-22') }], start: '2026-05-22' };
const PAY = (amount, acc) => `openZakat();await w(300);$('zPay2').click();await w(400);${amount ? `$('zAmt').value=${JSON.stringify(amount)};$('zAmt').dispatchEvent(new Event('input',{bubbles:true}));` : ''}
  $('sheetBody').querySelector('[data-acc="${acc}"]').click();await w(100);$('zPayGo').click();await w(700);const x=$('sheetBody').querySelector('.accwarn');r.warn=x&&!x.hidden?nb(x.textContent):null;
  if(r.warn){$('zPayGo').click();await w(700)}`;
const RECOUNT = `openZakat();await w(300);zGo('hist');await w(300);let b=document.querySelector('[data-zre]');b.click();await w(700);r.asked=nb(b.textContent);document.querySelector('[data-zre]').click();await w(900);`;
const TAP = id => `openZakat();await w(400);const b=$('${id}');r.button=b?nb(b.textContent):null;b?.click();await w(1200);`;
const ZPAY = [
  ['оплатил всю сумму 2 500 со Сбера', ZP([], {}), { rec: ['zakat', 2500, 'sber'], owed: 0, sber: 97500 }, PAY(null, 'sber')],
  ['оплатил частью 1 000: 1 500 остаётся к оплате', ZP([], {}), { rec: ['zakat', 1000, 'sber'], owed: 1500 }, PAY('1000', 'sber')],
  ['отдал 3 000: долга нет, 500 отдано досрочно', ZP([], {}), { owed: 0, adv: 500 }, PAY('3000', 'sber')],
  ['с Т-Банка, где 1 000 (он тоже в закяте: 101 000 × 2,5 % = 2 525): сначала «будет −1 525», второе нажатие платит', ZP([], {}, { tbank: { amount: 1000, at: at('2025-06-01', 8) } }),
    { warn: 'Т-Банк: сейчас 1 000 ₽, после записи будет −1 525 ₽. Проверьте сумму и счёт.', rec: ['zakat', 2525, 'tbank'], owed: 0 }, PAY(null, 'tbank')],
  ['«Пересчитать» после забытого дохода 20 000 в январе: 2 500 → 3 000', ZP([rec('2026-01-10', { type: 'in', cat: 'side', amount: 20000, acc: 'sber', created: LATE })], Y0),
    { asked: 'Было 2 500 ₽ → станет 3 000 ₽. Нажмите ещё раз', years: [3000], owed: 3000 }, RECOUNT],
  ['«Пересчитать» после забытого провала окт.–дек.: год прерван, новый с 1 дек. 2025, его срок сегодня — 2 500', ZP(dip('2025-10-01', '2025-12-01'), Y0),
    { dues: ['2026-05-22 ниже', '2026-11-20'], years: [0, 2500], owed: 2500 }, RECOUNT],
  ['провал окт.–дек. → «Ошибка в записях, оставить»: год засчитан, 2 500', ZP(dip('2025-10-01', '2025-12-01'), {}), { button: 'Ошибка в записях, оставить', years: [2500], owed: 2500 }, TAP('zDipOk')],
  ['провал окт.–дек. → «Начать год с 1 декабря 2025»', ZP(dip('2025-10-01', '2025-12-01'), {}), { button: 'Начать год с 1 декабря 2025', yearStart: '2025-12-01' }, TAP('zRestart')],
  ['упал 1 октября и не вернулся → «Ждать нисаба»: года нет, ждём', ZP(dip('2025-10-01'), {}), { button: 'Ждать нисаба', years: [], wait: '2025-10-01', start: null }, TAP('zWait')],
  ['провал апр.–июль через срок → «Начислить всё равно»: 40 000 × 2,5 % = 1 000', ZP(dip('2026-04-01', '2026-07-01'), {}), { years: [1000], forced: [1], owed: 1000 }, TAP('zForce')]
];
// what the buttons said is kept on the page (window.__r) between the press and the reading
const ZPACT = a => `const w=t=>new Promise(f=>setTimeout(f,t)), nb=s=>String(s).replace(/[\\u00a0\\u202f]/g,' ').replace(/\\s+/g,' ').trim(), r=window.__r={};${a}return 1`;
const ZPGOT = `const r=window.__r||{}, z=zset(), y=z.years||[], L=zLedger(z), x=state.items.find(i=>i.cat==='zakat');
  return {...r,rec:x?[x.cat,x.amount,x.acc]:null,owed:L.owed,adv:L.adv,sber:walletValue('sber'),years:y.map(q=>q.amount),forced:y.map(q=>q.forced||0),
    dues:y.map(q=>q.due+(q.below?' ниже':'')),yearStart:y[0]?.start??z.start??null,start:z.start??null,wait:z.wait??null}`;

// «Разделы» в «Настройки и копия» (09.12.2026): выключатели только прячут — суммы те же; «Откладывать %», включённый снова,
// считает долг себе с сегодняшнего дня; выключенный закят не считается и не пишет годы; своя сумма командировочных;
// «Командировки» (10.12.2026): без страницы на «Итогах» и фильтра в «Записях», не выключаются, пока командировка идёт.
// [что проверяем, набор, что ждём, что нажать или null]
const SECT = x => ({ ...SEED, settings: { ...SEED.settings, ...x } });
const BK = `$('bkOpen').click();await w(300);`, SW = id => `$('${id}').click();await w(500);`;
const ALLOW = v => `${BK}$('taInput').value=${JSON.stringify(v)};$('taInput').dispatchEvent(new Event('input',{bubbles:true}));$('taForm').requestSubmit();await w(500);r.err=$('taErr').hidden?'':$('taErr').textContent;`;
const OPENA = `state.editing='allow';render();await w(200);r.a=$('aInput').value;`;
const EMPTYB = { items: [], debts: [], settings: { budget: 30000, limitSet: true, lastBackup: NOW, wallets: { sber: { amount: 50000, at: NOW - 9 * 864e5 } } } };
const SECTS = [
  ['оба выключены: лимит и долг себе те же, плашки «Не отложено на брокерский счёт» нет, кнопка «Лимит»', SECT({ showBroker: false, showZakat: false }),
    { inLimit: 5151.25, left: 24848.75, brokerOwed: 6685.18, plate: false, box: false, seg: 'Лимит' }, null],
  ['ключей нет — всё включено, как раньше', SEED, { inLimit: 5151.25, brokerOwed: 6685.18, plate: true, box: true, seg: 'Брокер', show: [null, null] }, null],
  // 500 по сверке + 6 185,18 — до выключения; включили 20.11: с этой минуты новых доходов нет — 0
  ['«Откладывать %» выключить и включить кнопкой: долг себе с сегодняшнего дня — 0', SEED,
    { show: [true, null], brokerOwed: 0, plate: false, box: true, toast: '«Откладывать %» включено — считается с сегодняшнего дня' }, BK + SW('swBroker') + SW('swBroker')],
  ['… и «Отменить»: долг себе снова 6 685,18, «Откладывать %» выключено', SEED,
    { show: [false, null], brokerOwed: 6685.18, plate: false, box: false }, BK + SW('swBroker') + SW('swBroker') + `$('toast').querySelector('[data-u]').click();await w(600);`],
  ['закят выключен: год не считается и не записывается', { ...ZS([], [], '2025-06-01'), settings: { ...ZS([], [], '2025-06-01').settings, showZakat: false } },
    { years: [], zline: false }, null],
  ['закят включили кнопкой: пропущенный год посчитан — 2 500', { ...ZS([], [], '2025-06-01'), settings: { ...ZS([], [], '2025-06-01').settings, showZakat: false } },
    { years: [2500], zline: true, show: [null, true] }, BK + SW('swZakat')],
  ['командировочные 30 000 → «+ Получено» подставляет 30000', TS([], []), { allow: 30000, err: '', a: '30000' }, ALLOW('30 000') + OPENA],
  ['командировочные 0 — ошибка, сумма прежняя', TS([], []), { allow: null, err: 'Введите сумму больше нуля.', a: '28500' }, ALLOW('0') + OPENA],
  ['испорченная сумма в данных — 28 500', { ...TS([], []), settings: { ...TS([], []).settings, tripAllow: 'abc' } }, { a: '28500' }, OPENA],
  ['«Очистить всё» оставляет выключатели и сумму', SECT({ showBroker: false, showZakat: false, tripAllow: 30000 }),
    { show: [false, false], allow: 30000, inLimit: 0 }, BK + `$('wipeBtn').click();await w(700);$('wipeBtn').click();await w(900);`],
  ['«Командировки» выключены: на «Итогах» без «Командировки», в «Записях» нет фильтра, суммы те же', SECT({ showTrips: false }),
    { segs: ['Расходы', 'Доходы', 'Брокер', 'Сравнение'], tpage: false, sfilter: false, inLimit: 5151.25, left: 24848.75 }, null],
  ['командировка идёт — «Командировки» не выключаются, об этом сообщение', TS([], []),
    { trips: null, segs: ['Расходы', 'Доходы', 'Командировка', 'Брокер', 'Сравнение'], toast: 'Командировка идёт — выключить можно после «Закончилась» на «Итогах»' }, BK + SW('swTrip')],
  ['без командировки — выключаются кнопкой', { items: [], debts: [], settings: { budget: 30000, limitSet: true, lastBackup: NOW } },
    { trips: false, segs: ['Расходы', 'Доходы', 'Брокер', 'Сравнение'], tpage: false, toast: 'Командировки выключены' }, BK + SW('swTrip')],
  // выключенный раздел исчезает целиком (Али, 23.12.2026): плитки, пустой «Брокерский счёт»; записи и суммы на месте
  ['«Откладывать %» выключили, на «Брокерском счёте» пусто: счёт и плитки «Брокер», «Дивиденды» пропали', EMPTYB,
    { show: [false, null], bhid: true, btiles: [], money: 50000, xto: 'sber' }, BK + SW('swBroker')],
  ['… включили снова: счёт и плитки вернулись', EMPTYB,
    { show: [true, null], bhid: false, btiles: ['broker', 'dividends'], money: 50000 }, BK + SW('swBroker') + SW('swBroker')],
  // 50 000 − 9 000 на картах и 9 000 на брокерском: всего 50 000
  ['… на счёте 9 000: счёт остаётся, «Всего денег» то же', { ...EMPTYB, items: [{ id: 'b1', type: 'transfer', from: 'sber', to: 'broker', amount: 9000, note: '', date: '2026-11-15', created: NOW - 5 * 864e5 }], settings: { ...EMPTYB.settings, wallets: { ...EMPTYB.settings.wallets, broker: { amount: 0, at: NOW - 9 * 864e5 } } } },
    { show: [false, null], bhid: false, btiles: [], money: 50000, toast: '«Откладывать %» выключено. «Брокерский счёт» остаётся: на нём 9 000 ₽' }, BK + SW('swBroker')],
  ['закят выключен: плитки «Закят» нет, прежняя запись «Закят» 1 000 в «Расходах» осталась', { ...EMPTYB, items: [{ id: 'z1', type: 'out', cat: 'zakat', amount: 1000, acc: 'sber', note: '', date: '2026-11-15', created: NOW - 5 * 864e5 }] },
    { show: [null, false], ztile: false, out: 1000, money: 49000 }, BK + SW('swZakat')],
  ['«Очистить всё» при выключенном «Откладывать %»: пустой «Брокерский счёт» не возвращается', { ...EMPTYB, settings: { ...EMPTYB.settings, showBroker: false, accounts: { hidden: ['broker'] } } },
    { show: [false, null], bhid: true, btiles: [] }, BK + `$('wipeBtn').click();await w(700);$('wipeBtn').click();await w(900);`]
];
const SECTACT = a => `const w=t=>new Promise(f=>setTimeout(f,t)), r=window.__r={};${a}r.toast=r.toast??($('toast').hidden?'':$('toast').querySelector('span')?.textContent);return 1`;
const SECTGOT = `const r=window.__r||{}, s=state.settings, v=id=>$(id)._full??$(id).textContent, num=s=>+String(s).replace(/[^\\d,−-]/g,'').replace('−','-').replace(',','.');
  return {...r,inLimit:num(v('limitSpent')),left:num(v('total')),brokerOwed:brokerOwed(),plate:$('alerts').textContent.includes('Не отложено на брокерский счёт'),
    box:!$('brokerBox').parentElement.hidden,seg:document.querySelector('[data-svb="broker"]').textContent,zline:!$('zakatLine').hidden,
    years:(zset().years||[]).map(x=>x.amount),show:[s.showBroker??null,s.showZakat??null],allow:s.tripAllow??null,trips:s.showTrips??null,
    segs:[...document.querySelectorAll('#statSeg [data-svb]')].filter(b=>!b.hidden).map(b=>b.textContent),tpage:!document.querySelector('[data-stat-page="trip"]').hidden,sfilter:!$('scopeFilter').hidden,
    bhid:accHidden('broker'),btiles:[...tilesOf('sep'),...tilesOf('in')].map(c=>c.id).filter(x=>x==='broker'||x==='dividends'),ztile:tilesOf('sep').some(c=>c.id==='zakat'),
    money:num(v('moneyTotal')),out:num(v('allOut')),xto:(()=>{const d=document.createElement('div');d.innerHTML=xferForm();return d.querySelector('#xTo').value})()}`;

// Чей остаток командировки (24.12.2026): новый человек (cats.set — прошёл первый запуск) отвечает «Оставить себе» или «Вернуть работодателю»,
// у прежнего владельца всё как было; его 28 500 новому не подставляются. На Т-Банке 10 000 до командировки. [что проверяем, набор, что ждём, что нажать]
const LSET = (x, items) => ({ items: items || [tp('2026-11-01', 't_allow', 28500, 'in'), tp('2026-11-03', 't_flat', 13000), tp('2026-11-05', 't_grocery', 4321.5)], debts: [],
  settings: { ...TS([], []).settings, brokerPct: 10, wallets: { tbank: { amount: 10000, at: at('2026-11-01', 8) } }, ...x } });
const NEWP = { cats: { set: 1 } }, QEND = `setTab('stats');state.statView='trip';render();$('tEnd').click();await w(700);r.ask=$('sheet').hidden?'':nb($('sheetTitle').textContent);`,
  QOWN = `document.querySelector('[data-left="own"]').click();await w(700);`, QACC = `document.querySelector('#sheetBody [data-acc="tbank"]').click();$('accGo').click();await w(700);`,
  QBACK = `document.querySelector('[data-left="back"]').click();await w(400);` + QACC, QUNDO = `$('toast').querySelector('[data-u]').click();await w(600);`,
  QEDIT = v => `closeSheet();await w(300);setTab('history');state.editItem=state.items.find(i=>i.cat==='t_back').id;render();await w(400);{const f=$('itemEditHost').querySelector('form[data-edit]');f.elements.amount.value='${v}';f.requestSubmit()}await w(700);`;
const LEFTS = [
  // 10 000 + 28 500 − 17 321,50 − 11 178,50 = 10 000: на счёте осталось своё
  ['новый человек вернул 11 178,50 с Т-Банка: не доход, не трата, 10 % нет, на счёте 10 000', LSET(NEWP),
    { ask: 'Осталось 11 178,50 ₽', recs: [['t_back', 11178.5, 'tbank'], ['trip_left', 0, '']], income: 0, spent: 0, inLimit: 0, owed: 0, tbank: 10000, mode: 'back', on: false,
      lines: [['Выдано', 28500], ['Потрачено', 17321.5], ['Квартира', 13000], ['Продукты', 4321.5], ['Остаток — возвращён работодателю', 11178.5]] }, QEND + QBACK],
  ['… и «Отменить»: командировка снова идёт, деньги на счёте, ответ забыт', LSET(NEWP),
    { recs: [], income: 0, owed: 0, tbank: 21178.5, left: 11178.5, mode: null, on: true, lines: null }, QEND + QBACK + QUNDO],
  ['новый человек оставил себе: доход 11 178,50, 10 % — 1 117,85, деньги на счёте', LSET(NEWP),
    { recs: [['trip_left', 11178.5, '']], income: 11178.5, owed: 1117.85, tbank: 21178.5, mode: 'own', on: false }, QEND + QOWN],
  ['ответ «Вернуть» уже есть: сразу счёт', LSET({ ...NEWP, tripLeft: 'back' }), { ask: 'Откуда вернули?', recs: [['t_back', 11178.5, 'tbank'], ['trip_left', 0, '']], income: 0, tbank: 10000, mode: 'back' }, QEND + QACC],
  // 11 178,50 − 11 000 = 178,50 — остаток, 10 % с него 17,85
  ['возврат поправлен на 11 000: 178,50 — доход, 10 % — 17,85', LSET(NEWP),
    { recs: [['t_back', 11000, 'tbank'], ['trip_left', 178.5, '']], income: 178.5, owed: 17.85, tbank: 10178.5 }, QEND + QBACK + QEDIT('11000')],
  ['возврат удалён: 11 178,50 — доход, на счёте снова 21 178,50', LSET(NEWP),
    { recs: [['trip_left', 11178.5, '']], income: 11178.5, owed: 1117.85, tbank: 21178.5 }, QEND + QBACK + `closeSheet();await delItem(state.items.find(i=>i.cat==='t_back').id);await w(300);`],
  ['перерасход 1 500 при «Вернуть»: возвращать нечего, как раньше — ваш расход', LSET({ ...NEWP, tripLeft: 'back' }, [tp('2026-11-01', 't_allow', 28500, 'in'), tp('2026-11-03', 't_flat', 30000)]),
    { ask: '', recs: [['trip_extra', 1500, '']], inLimit: 1500, tbank: 8500 }, QEND + `$('tEnd').click();await w(700);`],
  ['прежний владелец (нет метки первого запуска): вопроса нет, остаток — доход, 10 % — 1 117,85', LSET({}),
    { ask: '', recs: [['trip_left', 11178.5, '']], income: 11178.5, owed: 1117.85, tbank: 21178.5, mode: null, sum: '28500' }, QEND + `$('tEnd').click();await w(700);`],
  ['новый человек: 28 500 не подставляются, поле пустое', LSET(NEWP, []), { a: '', sum: '' }, `state.editing='allow';render();await w(200);r.a=$('aInput').value;`],
  ['новый человек вписал 35 000 в настройках: «+ Получено» подставляет 35000', LSET(NEWP, []), { a: '35000', sum: '35000' }, ALLOW('35 000') + `closeBk();await w(300);` + OPENA],
  ['«Очистить всё» у прежнего владельца оставляет выбор «Вернуть»', LSET({ tripLeft: 'back' }, []), { mode: 'back', recs: [] }, BK + `$('wipeBtn').click();await w(700);$('wipeBtn').click();await w(900);`],
  ['копия с возвратом загружается: возврат, итог и отчёт на месте', LSET(NEWP), { copy: [1, 'back', 11178.5] },
    QEND + QBACK + `{const d=normBackup(JSON.parse(JSON.stringify({app:'moi-rashody',version:1,items:state.items,debts:state.debts,settings:state.settings})));r.copy=[d.items.filter(i=>i.cat==='t_back').length,d.settings.tripLeft,d.settings.tripReports[0].back]}`]
];
const LEFTACT = a => `const w=t=>new Promise(f=>setTimeout(f,t)), nb=s=>String(s).replace(/[\u00a0\u202f]/g,' '), r=window.__r={};${a}return 1`;
const LEFTGOT = `const num=s=>+String(s).replace(/[^\\d,−-]/g,'').replace('−','-').replace(',','.'), v=id=>$(id)._full??$(id).textContent, p=repList().pop();
  return {...(window.__r||{}),recs:state.items.filter(i=>['t_back','trip_left','trip_extra'].includes(i.cat)).map(i=>[i.cat,i.amount,i.acc]).sort(),income:num(v('incomeTotal')),spent:num(v('allOut')),inLimit:num(v('limitSpent')),
    owed:brokerOwed(),tbank:walletValue('tbank'),left:tripBalance(),mode:state.settings.tripLeft??null,on:!!tripOn(),sum:$('taInput').value,lines:p?repLines(p).map(x=>x.slice(0,2)):null}`;

// Первый запуск (23.12.2026): шаги видит только тот, у кого ничего нет и лимит — по умолчанию. [что проверяем, набор, что ждём, что нажать или null]
const FSET = (q, v) => `{const e=document.querySelector('#fr ${q}');e.value='${v}';e.dispatchEvent(new Event('input',{bubbles:true}))}`, FTAP = q => `document.querySelector('#fr ${q}').click();await w(80);`, FNEXT = FTAP('.submit');
const FIRST = [
  // Сбер 8 200 − 500 = 7 700; лимит 20 000 − 500 = 19 500; разовая покупка 15 000 наличными — вне лимита; доход 10 000 на Сбер: 17 700, «откладывать» выключено — долга нет
  ['новый человек прошёл шаги: лимит, счёт, плитки, разделы', { items: [], debts: [], settings: { budget: 30000, limitSet: true, limitDefault: true } },
    { was: true, steps: false, left: 19500, inLimit: 500, outside: 15000, card: 17700, daily: 'Продукты,Другое', sep: 'Разовая покупка', plate: false, show: [false, false, false] },
    `r.was=!!document.querySelector('#fr');${FNEXT}${FSET('[data-n="1"]', 'Сбер')}${FSET('[data-s="1"]', '8 200')}${FNEXT}${FSET('#frLim', '20 000')}${FNEXT}${FTAP('[data-c=grocery]')}${FNEXT}${FTAP('[data-c=uonce]')}${FNEXT}${FNEXT}await w(700);
     const c=WALLETS[0].id, d=iso(new Date()), a=(type,cat,acc,amount)=>store.add({type,cat,acc,amount,date:d,created:Date.now(),note:''});await a('out','grocery',c,500);await a('out','uonce','pocket',15000);await a('in','salary',c,10000);await w(300);`],
  ['есть записи — шагов нет, суммы те же', SEED, { was: false, steps: false, left: 24848.75, inLimit: 5151.25, outside: 10500, plate: true, show: [null, null, null] }, `r.was=!!document.querySelector('#fr');`],
  ['пусто, но лимит свой (после «Очистить всё») — шагов нет', { items: [], debts: [], settings: { budget: 35000, limitSet: true, limitDefault: false } }, { was: false, steps: false, left: 35000 }, `r.was=!!document.querySelector('#fr');`]
];
const FIRSTGOT = `const r=window.__r||{}, s=state.settings, num=id=>+String($(id)._full??$(id).textContent).replace(/[^\\d,−-]/g,'').replace('−','-').replace(',','.'), t=g=>tilesOf(g).map(c=>c.name).join();
  return {...r,steps:!!document.querySelector('#fr')||document.querySelector('.app').inert,left:num('total'),inLimit:num('limitSpent'),outside:num('limitLine'),card:walletValue(WALLETS[0].id),daily:t('daily'),sep:t('sep'),
    plate:$('alerts').textContent.includes('Не отложено на брокерский счёт'),show:[s.showBroker??null,s.showZakat??null,s.showTrips??null]}`;

// Лимит по месяцам (23.12.2026): каждый месяц помнит свой. На «Учёте» (окно «Лимит») меняют лимит текущего месяца, на «Итогах» — того, что на экране.
// Траты в лимит: сентябрь 1 000, октябрь 2 345,67, ноябрь 5 151,25. [что проверяем, набор, что ждём, что нажать или null]
const LIM = x => ({ ...SEED, items: [...SEED.items, out('2026-09-15', 'taxi', 1000, 'pocket')], settings: { ...SEED.settings, ...x } });
const LGO = k => `state.y=${k.slice(0, 4)};state.m=${+k.slice(5) - 1};render();`, LTYPE = (p, v) => `{r.what=nb($('${p}For')?.textContent||'');const i=$('${p}Input');i.value='${v}';i.dispatchEvent(new Event('input',{bubbles:true}));$('${p}Form').requestSubmit();await w(300);}`;
const LWIN = v => `setTab('ledger');$('limitOf').click();await w(500);$('limSet')?.click();await w(200);${LTYPE('lim', v)}`, LEND = `closeSheet();await w(400);`, LSTAT = v => `setTab('stats');$('bSet').click();await w(200);${LTYPE('b', v)}`;
// наступил другой день: часы страницы переведены вперёд, приложение само переходит на новый месяц
const LDAY = ms => `{const D=Date,d=${ms}-D.now();window.Date=class extends D{constructor(...a){a.length?super(...a):super(D.now()+d)}static now(){return D.now()+d}};refreshToday();await w(200);}`;
const LIMITS = [
  ['лимит один на все месяцы, списка прежних нет — как раньше', LIM(), { limits: { '2026-09': 30000, '2026-10': 30000, '2026-11': 30000 }, leftBy: { '2026-09': 29000, '2026-10': 27654.33, '2026-11': 24848.75 }, budget: 30000, hist: null,
    rows: { '2026-10': 'Потрачено в лимит 2345.67, Осталось 27654.33', '2026-11': 'Потрачено в лимит 5151.25, Осталось 24848.75' } }],
  ['новый лимит 35 000 в ноябре — октябрь и сентябрь остались с 30 000', LIM(), { what: 'С 1 ноября и дальше', limits: { '2026-09': 30000, '2026-10': 30000, '2026-11': 35000 }, leftBy: { '2026-09': 29000, '2026-10': 27654.33, '2026-11': 29848.75 }, budget: 35000 }, LWIN('35 000') + LEND],
  ['в ноябре 35 000, наступил декабрь, вернул 30 000 — ноябрь остался с 35 000', LIM(), { what: 'С 1 декабря и дальше', start: 35000, limits: { '2026-10': 30000, '2026-11': 35000, '2026-12': 30000 }, leftBy: { '2026-10': 27654.33, '2026-11': 29848.75, '2026-12': 30000 }, budget: 30000 },
    LWIN('35 000') + LEND + LDAY(at('2026-12-01', 1)) + `r.start=limitAt();` + LWIN('30 000') + LEND],
  ['за октябрь 28 000 на «Итогах»: прежних лимитов приложение не знает — вместе с ним и сентябрь, ноябрь не тронут', LIM({ budget: 35000 }), { what: 'За октябрь 2026 и раньше', limits: { '2026-09': 28000, '2026-10': 28000, '2026-11': 35000 }, budget: 35000 }, LGO('2026-10') + LSTAT('28 000')],
  ['за октябрь 2 000, когда прежние лимиты известны, — меняется только октябрь, на «Итогах» он превышен', LIM({ budget: 35000, budgetHist: [{ upTo: '2026-08', v: 25000 }] }), { what: 'Только за октябрь 2026', limits: { '2026-08': 25000, '2026-09': 35000, '2026-10': 2000, '2026-11': 35000 }, budget: 35000,
    rows: { '2026-10': 'Потрачено в лимит 2345.67, Превышен на 345.67' } }, LGO('2026-10') + LSTAT('2 000')],
  ['убрал лимит в ноябре (пусто, «Сохранить» дважды) — октябрь остался с 30 000', LIM(), { limits: { '2026-10': 30000, '2026-11': 0 }, leftBy: { '2026-10': 27654.33, '2026-11': 5151.25 }, budget: 0, rows: { '2026-11': 'Потрачено в лимит 5151.25' } }, LWIN('') + `await w(700);$('limForm').requestSubmit();await w(300);` + LEND],
  ['копия хранит лимиты месяцев, с неверным месяцем не загружается', LIM({ budget: 35000, budgetHist: [{ upTo: '2026-10', v: 30000 }] }), { copy: '[{"upTo":"2026-10","v":30000}]', bad: 'у настроек неверный месяц лимита «2026-13»', limits: { '2026-10': 30000, '2026-11': 35000 } },
    `const c=h=>normBackup({app:'moi-rashody',version:1,items:[],debts:[],settings:{...state.settings,budgetHist:h}});r.copy=JSON.stringify(c(state.settings.budgetHist).settings.budgetHist);try{c([{upTo:'2026-13',v:1}])}catch(e){r.bad=String(e)}`],
  ['повреждённый список лимитов — как без него', LIM({ budgetHist: [null, 5, { upTo: 'март', v: 1 }, { upTo: '2026-10', v: '7' }] }), { limits: { '2026-09': 30000, '2026-10': 30000, '2026-11': 30000 }, budget: 30000 }]
];
const LIMACT = a => `const w=t=>new Promise(f=>setTimeout(f,t)), nb=s=>String(s).replace(/[\\u00a0\\u202f]/g,' '), r=window.__r={};${a}return 1`;
// what the month card shows with each month on screen: «из 30 000 ₽» (0 — no limit) and the big sum; rows: what stands under the limit on «Итоги»
const LIMGOT = `const num=s=>+String(s).replace(/[^\\d,−-]/g,'').replace('−','-').replace(',','.'), limits={}, leftBy={}, rows={};
  for(const k of ['2026-08','2026-09','2026-10','2026-11','2026-12']){state.y=+k.slice(0,4);state.m=+k.slice(5)-1;render();limits[k]=num($('limitOf').textContent);leftBy[k]=num($('total')._full??$('total').textContent);
    rows[k]=[...$('budgetBox').querySelectorAll('.zrow')].slice(1).map(r=>r.querySelector('span').textContent+' '+num(r.querySelector('b').textContent)).join(', ')}
  return {...(window.__r||{}),limits,leftBy,rows,budget:state.settings.budget,hist:state.settings.budgetHist??null}`;

// Копия перед обновлением (23.12.2026): первый запуск новой версии откладывает данные, какими их оставила прежняя. Для чистого браузера любая версия новая.
// Испортить: остаются 2 первые записи; вернуть — «Вернуть данные до обновления», копия, второе нажатие. [что проверяем, набор, что ждём, что нажать или null]
const UPN = SEED.items.length, UPBAD = `await store.batch(o=>state.items.slice(2).forEach(i=>o.remove(i.id)));r.bad=state.items.length;`,
  UPBACK = `$('bkOpen').onclick();$('updBtn').click();$('updList').querySelector('[data-upd]').click();r.wait=state.items.length;await w(650);$('updList').querySelector('[data-upd]').click();await w(300);`;
const UPDS = [
  ['копия отложена: тот же текст, что был до запуска; записи и лимит на месте', SEED, { copies: String(UPN), text: JSON.stringify(SEED), items: UPN, left: 24848.75, prev: false }],
  ['записи испорчены, вернул из копии — все на месте, остаток лимита прежний', SEED, { bad: 2, wait: 2, copies: String(UPN), items: UPN, left: 24848.75, prev: true }, UPBAD + UPBACK],
  ['после возврата «Вернуть прежние данные» — снова то, что было на экране', SEED, { items: 2, prev: true }, UPBAD + UPBACK + `$('prevBtn').click();await w(650);$('prevBtn').click();await w(300);`]
];
const UPDGOT = `const u=store.updInfo();return {...(window.__r||{}),copies:u.map(p=>p.items).join(),text:u[0]&&localStorage.getItem(u[0].k),items:state.items.length,prev:!$('prevBtn').hidden,
  left:+String($('total')._full??$('total').textContent).replace(/[^\\d,−-]/g,'').replace('−','-').replace(',','.')}`;

// Файл со старого адреса (24.12.2026): страница «переехали» отдаёт записи так, как они лежат в браузере, — без пометки, что это копия.
// Загрузка — как руками: файл в «Загрузить копию», второе нажатие. Номера у записей и долгов после загрузки новые, поэтому сверяется имя долга, к которому привязана запись. [что проверяем, набор, что ждём, что нажать]
const PICK = t => `{const f=new DataTransfer();f.items.add(new File([${t}],'moi-rashody-old.json',{type:'application/json'}));$('restoreFile').files=f.files;$('restoreFile').dispatchEvent(new Event('change'));await w(400)}`;
const MOVES = [
  ['файл со старого адреса загружается: все записи, долги и счета на месте, остаток лимита прежний', SEED, { bad: 2, wait: 2, items: UPN, left: 24848.75, same: true, prev: true },
    `const raw=localStorage.getItem('expenses-v1'), wal=JSON.stringify(state.settings.wallets), sum=()=>[...state.items.map(({id,...i})=>({...i,...(i.debt?{debt:state.debts.find(d=>d.id===i.debt)?.name}:{})})),...state.debts.map(({id,...d})=>d)].map(i=>JSON.stringify(i,Object.keys(i).sort())).sort().join(), was=sum();` + UPBAD + PICK('raw')
    + `r.wait=state.items.length;await w(650);$('restoreBtn').click();await w(500);r.same=sum()===was&&JSON.stringify(state.settings.wallets)===wal;`],
  ['чужой файл без пометки и файл другого приложения — отказ, записи те же', SEED, { toasts: 'Это не резервная копия|Это не резервная копия', items: UPN, left: 24848.75, prev: false },
    `const t=[];for(const x of [{items:[1],foo:2},{app:'x',items:[],debts:[],settings:{}}]){$('toast').hidden=true;` + PICK('JSON.stringify(x)') + `t.push($('toast').hidden?'':nb($('toast').textContent).slice(0,23).trim())}r.toasts=t.join('|');`]
];

// Срок возврата долга (24.12.2026): поле due у долга, только показ. На часах 20.11.2026. Со Сбера (50 000) дано в долг 5 000 — остаётся 45 000 при любом сроке.
// [что проверяем, набор, что ждём, что нажать или null]
const DS = (due, o) => ({ items: [rec('2026-11-02', { type: 'debt', dir: 'out', amount: 5000, acc: 'sber', label: 'Дал в долг: Тест', debt: 'd1' })],
  debts: [{ id: 'd1', name: 'Тест', amount: 5000, returned: 0, date: '2026-11-02', note: '', created: at('2026-11-02'), ...(due ? { due } : {}), ...o }],
  settings: { budget: 30000, limitSet: true, lastBackup: NOW, wallets: { sber: { amount: 50000, at: at('2026-11-01', 8) } } } });
const DUEGO = `const put=(x,v)=>{x.value=v;x.dispatchEvent(new Event('input',{bubbles:true}))}, d1=()=>state.debts.find(d=>d.id==='d1'), see=()=>nb([...document.querySelectorAll('#debtList .dgroup .due')].map(x=>x.textContent).join('|'));
  const edit=async f=>{state.editing='de-d1';render();const F=document.querySelector('form[data-deform]');f(F.elements,F);F.requestSubmit();await w(700)};setTab('debts');await w(700);`;
const DUES = [
  ['без срока: строки нет, поля нет и после правки', DS(), { lines: [], has: false, note: 'правка', sber: 45000, left: 5000, rel: 5000 }, DUEGO + `await edit(e=>put(e.note,'правка'));`],
  ['до 30 ноября — осталось 10 дней; остаток, долг и закят те же, что без срока', DS('2026-11-30'), { lines: ['ok вернуть до 30 ноября · осталось 10 дней'], sber: 45000, left: 5000, rel: 5000 }],
  ['срок 17 ноября — просрочен на 3 дня; остаток, долг и закят те же', DS('2026-11-17'), { lines: ['late просрочен на 3 дня · срок был 17 ноября'], sber: 45000, left: 5000, rel: 5000 }],
  ['полночь: 20 ноября 23:59:59 — последний день, 21 ноября 00:00:00 — просрочен', DS('2026-11-20'), { a: 'вернуть сегодня — последний день', b: 'просрочен на 1 день · срок был 20 ноября' },
    DUEGO + `const D=Date, clock=t=>{window.Date=class extends D{constructor(...a){a.length?super(...a):super(t)}static now(){return t}};refreshToday()};
    clock(+new D(2026,10,20,23,59,59));r.a=see();clock(+new D(2026,10,21,0,0,0));r.b=see();`],
  ['«+ Дать в долг»: срок раньше дня долга не принят, верный сохранён', DS(), { err: 'Срок возврата раньше, чем день долга.', n: 1, due2: '2026-11-25', sber: 44000 },
    DUEGO + `$('debtAddOpen').click();await w(400);put($('dName'),'Новый');put($('dAmount'),'1000');$('dAcc').value='sber';put($('dDue'),'2026-11-19');$('debtForm').requestSubmit();await w(100);
    r.err=$('debtErr').hidden?'':$('debtErr').textContent;r.n=state.debts.length;put($('dDue'),'2026-11-25');$('debtForm').requestSubmit();await w(700);r.due2=state.debts.find(d=>d.name==='Новый')?.due;`],
  ['«Изменить»: срок поставлен, потом убран крестиком', DS(), { set: '2026-12-01', see: 'вернуть до 1 декабря · осталось 11 дней', lines: [], sber: 45000 },
    DUEGO + `await edit(e=>put(e.due,'2026-12-01'));r.set=d1().due;r.see=see();await edit((e,F)=>F.querySelector('.duef-x').click());`],
  ['вернули часть — срок остался; вернули всё — строки нет; «Отменить» — снова есть', DS('2026-11-30'), { part: 'вернуть до 30 ноября · осталось 10 дней', full: '', lines: ['ok вернуть до 30 ноября · осталось 10 дней'], sber: 46000, left: 4000 },
    DUEGO + `const open=async()=>{document.querySelector('#debtList [data-dg="тест"]').click();await w(700)};await open();document.querySelector('[data-gpartbtn]').click();await w(700);
    const F=document.querySelector('form[data-gpart]');F.querySelector('input').value='1000';F.requestSubmit();await w(700);r.part=see();document.querySelector('[data-gfull]').click();await w(700);r.full=see();document.querySelector('#toast button').click();await w(300);`],
  ['у «Я должен» срок тоже виден', DS('2026-11-21', { mine: true }), { owe: 'вернуть до 21 ноября · остался 1 день' }, DUEGO + `r.owe=nb(document.querySelector('#oweList .due').textContent);`],
  ['копия: срок на месте; старая без срока — как была; с неверным сроком — отказ', DS('2026-11-30'), { copy: '2026-11-30', old: false, bad: 'у долга № 1 неверная дата «2026-13-40»' },
    `const c=due=>normBackup({app:'moi-rashody',version:1,items:JSON.parse(JSON.stringify(state.items)),settings:{},debts:state.debts.map(({due:_,...d})=>({...d,...(due?{due}:{})}))}).debts[0];
    r.copy=c(state.debts[0].due).due;r.old='due' in c();try{c('2026-13-40')}catch(e){r.bad=nb(e)}`]
];
const DUEGOT = `const nb=s=>String(s).replace(/[\\u00a0\\u202f]/g,' '), d=state.debts.find(d=>d.id==='d1');setTab('debts');
  return {...(window.__r||{}),lines:[...document.querySelectorAll('#debtList .dgroup .due')].map(x=>x.dataset.due+' '+nb(x.textContent)),has:'due' in d,note:d.note,sber:walletValue('sber'),left:debtLeft(d),rel:zModel().debtsAt('2026-11-20').rel}`;

// Повторяющиеся платежи (24.12.2026): settings.every — что повторяется, ev у записи — его номер. Само ничего не пишется: в день платежа на «Учёте» строка, записывает «Записать».
// На часах 20.11.2026, на Сбере 50 000 с 1 октября, лимит 30 000, на брокер 10 %. [что проверяем, набор, что ждём, что нажать или null]
const EV = (next, o) => ({ id: 'etest1', type: 'out', cat: 'subs', label: '', note: 'Интернет', amount: 700, acc: 'sber', day: +next.slice(8), next, ...o });
const EVS = (every, items = []) => ({ items, debts: [], settings: { budget: 30000, limitSet: true, lastBackup: NOW, brokerPct: 10, brokerPctHist: [{ pct: 10, from: 0 }], brokerOwed: { amount: 0, at: OCT1 }, wallets: { sber: { amount: 50000, at: OCT1 } }, every } });
const EVN = ev => ({ id: 'n1', note: 'Интернет', date: '2026-11-10', created: at('2026-11-10'), type: 'out', cat: 'subs', amount: 700, acc: 'sber', ...(ev ? { ev } : {}) });
const EVGO = `const go=async(s,t=700)=>{document.querySelector(s).click();await w(t)}, put=(x,v)=>{x.value=v;x.dispatchEvent(new Event('input',{bubbles:true}))};
  const edit=async f=>{state.editItem='n1';render();await w(500);const F=document.querySelector('form[data-edit]');f(F.elements);F.requestSubmit();await w(700)}, one=()=>state.settings.every.map(x=>x.next+' '+x.amount).join();`;
const EVERY = [
  ['день настал, «Записать» не нажато: остаток и лимит не тронуты', EVS([EV('2026-11-15')]), { card: '📱 Интернет · 15 ноября −700 ₽ Записать', recs: [], sber: 50000, left: 30000 }],
  // 50 000 − 700; 30 000 − 700; до следующего месяца строки нет
  ['«Записать»: запись за день платежа, 700 ₽ со счёта и из лимита; следующий — 15 декабря', EVS([EV('2026-11-15')]), { card: '', recs: ['2026-11-15 out 700 sber'], next: ['2026-12-15 700'], sber: 49300, left: 29300 }, EVGO + `await go('#evGo');`],
  ['«Отменить» после «Записать»: всё как было', EVS([EV('2026-11-15')]), { card: '📱 Интернет · 15 ноября −700 ₽ Записать', recs: [], next: ['2026-11-15 700'], sber: 50000, left: 30000 }, EVGO + `await go('#evGo');await go('#toast .undo');`],
  // 50 000 + 60 000; 10 % с 60 000 = 6 000; лимит ни при чём
  ['зарплата: +60 000 на счёт и 6 000 к откладыванию', EVS([EV('2026-11-20', { type: 'in', cat: 'salary', note: '', amount: 60000 })]), { recs: ['2026-11-20 in 60000 sber'], next: ['2026-12-20 60000'], sber: 110000, left: 30000, owed: 6000 }, EVGO + `await go('#evGo');`],
  // август и сентябрь — раньше дня, когда вписан остаток (1 октября): счёт двигает только октябрь, 50 000 − 700
  ['31-е число и три пропущенных месяца: по одному, в коротком месяце — последний день', EVS([EV('2026-08-31')]), { card: '', recs: ['2026-08-31 out 700 sber', '2026-09-30 out 700 sber', '2026-10-31 out 700 sber'], next: ['2026-11-30 700'], sber: 49300, left: 30000 }, EVGO + `for(let i=0;i<3;i++)await go('#evGo',900);`],
  // 50 000 − 812,35 = 49 187,65; 30 000 − 812,35 = 29 187,65
  ['другая сумма в окошке записана до копейки и запомнена', EVS([EV('2026-11-20')]), { recs: ['2026-11-20 out 812.35 sber'], next: ['2026-12-20 812.35'], sber: 49187.65, left: 29187.65 }, EVGO + `await go('#evOpen');put($('evAmt'),'812,35');$('evForm').requestSubmit();await w(800);`],
  ['«Пропустить» и «Больше не повторять»: записей нет, суммы те же', EVS([EV('2026-11-20'), EV('2026-11-20', { id: 'etest2', note: 'Музыка' })]), { card: '', recs: [], next: ['2026-12-20 700'], sber: 50000, left: 30000 }, EVGO + `await go('#evOpen');await go('#evSkip');await go('#evOpen');await go('#evStop');`],
  // 50 000 − 60 000 = −10 000; «Семья» — «Отдельно», вне лимита
  ['больше, чем на счёте: сначала спрашивает, второе нажатие записывает; «Отдельно» — вне лимита', EVS([EV('2026-11-20', { cat: 'family', note: '', amount: 60000 })]), { ask: 50000, btn: 'Всё равно записать', recs: ['2026-11-20 out 60000 sber'], sber: -10000, left: 30000 }, EVGO + `await go('#evGo');r.ask=walletValue('sber');r.btn=document.querySelector('#evForm .submit').textContent;await go('#evForm .submit',900);`],
  // запись 10 ноября 700 исправлена на 900: 50 000 − 900; 30 000 − 900
  ['переключатель в «Изменить»: включён — следующий 10 декабря, новая сумма — и в повторе; выключен — повтора нет', EVS([], [EVN()]), { on: '2026-12-10 700', sum: '2026-12-10 900', next: [], recs: ['2026-11-10 out 900 sber'], sber: 49100, left: 29100 },
    EVGO + `await edit(e=>e.ev.click());r.on=one();await edit(e=>put(e.amount,'900'));r.sum=one();await edit(e=>e.ev.click());`],
  ['удалена последняя запись — повтора нет; «Отменить» возвращает оба', EVS([EV('2026-12-10')], [EVN('etest1')]), { gone: 0, recs: ['2026-11-10 out 700 sber'], next: ['2026-12-10 700'], sber: 49300 }, EVGO + `const [back]=await delItem('n1');r.gone=state.settings.every.length+state.items.length;await back();render();`],
  ['копия: повтор на месте, испорченный отброшен', EVS([EV('2026-12-10')], [EVN('etest1')]), { copy: ['etest1 2026-12-10 700', 'etest1'] },
    `const n=normBackup({app:'moi-rashody',version:1,debts:[],items:JSON.parse(JSON.stringify(state.items)),settings:{...state.settings,every:[...state.settings.every,null,{id:'<b>'},{...state.settings.every[0],id:'etest3',day:77}]}});r.copy=[...n.settings.every.map(x=>x.id+' '+x.next+' '+x.amount),...n.items.map(i=>i.ev)];`]
];
const EVGOT = `const nb=s=>String(s).replace(/[\\u00a0\\u202f]/g,' ');return {card:nb(document.querySelector('.al-ev')?.innerText||'').replace(/\\s+/g,' ').trim(),recs:state.items.map(i=>[i.date,i.type,i.amount,i.acc].join(' ')).sort(),
  next:(state.settings.every||[]).map(x=>x.next+' '+x.amount),sber:walletValue('sber'),left:+nb($('total')._full??$('total').textContent).replace(/[^\\d,−-]/g,'').replace('−','-').replace(',','.'),owed:brokerOwed(),...(window.__r||{})}`;

// Закят: строка на «Учёте» за 30 дней до срока и «Не знаю дату» — 25.12.2026. Серебро 100 ₽/г — нисаб 59 500 ₽, Сбер 100 000, на часах 20.11.2026 (10 джумада-уль-ахира 1448).
// Сроки — по календарю Умм-аль-Кура: 10.12.2025 (19.06.1447) → 29.11.2026; 31.12.2025 (11.07.1447) → 20.12.2026; 01.01.2026 (12.07.1447) → 21.12.2026; 20.11.2026 (10.06.1448) → 09.11.2027.
// [что проверяем, набор, что ждём, что нажать или null]
const ZN = () => { const s = ZS([], [], '2025-06-01', {}); delete s.settings.zakat; return s; };
const zGave = amount => [rec('2026-10-10', { type: 'out', cat: 'zakat', amount, acc: 'sber' })];
const ZDUN = `openZakat();await w(300);$('zSet').click();await w(300);$('zPrice').value='100';$('zPrice').dispatchEvent(new Event('input',{bubbles:true}));`;
const ZASK = (yes, past) => ZDUN + `$('zDunno').click();await w(100);r.ask=nb($('zAskBox').textContent).includes('не меньше 59 500 ₽');document.querySelector('[data-zask="${yes}"]').click();await w(100);r.from=$('zStart').value;
  ${past ? `document.querySelector('[name="zPast"][value="${past}"]').click();` : `r.q=$('zPastBox').textContent;`}$('zForm').requestSubmit();await w(1000);`;
const ZCLOCK = d => `{const D=Date,off=new D('${d}').getTime()-D.now();window.Date=class extends D{constructor(...a){a.length?super(...a):super(D.now()+off)}static now(){return D.now()+off}}}refreshToday();await w(900);`;
const ZSOONS = [
  ['срок 29 ноября: строка за 9 дней, год не тронут', ZS([], [], '2025-12-10'), { soon: 'Закят через 9 дней · 29 ноября около 2 500 ₽', start: '2025-12-10', years: [], owed: 0 }],
  ['ровно 30 дней — строка уже есть', ZS([], [], '2025-12-31'), { soon: 'Закят через 30 дней · 20 декабря около 2 500 ₽' }],
  ['31 день — строки ещё нет', ZS([], [], '2026-01-01'), { soon: '' }],
  // 100 000 × 2,5 % = 2 500; 2 500 − 777,77 = 1 722,23
  ['отдано досрочно 777,77: в строке остаток', ZS(zGave(777.77), [], '2025-12-10'), { soon: 'Закят через 9 дней · 29 ноября около 1 722 ₽', owed: 0 }],
  ['всё отдано досрочно — строки нет', ZS(zGave(2500), [], '2025-12-10'), { soon: '', owed: 0 }],
  ['денег стало меньше нисаба: строки нет, приложение спрашивает про год', ZS([rec('2026-11-10', { type: 'out', cat: 'other', label: 'Покупка', amount: 60000, acc: 'sber' })], [], '2025-12-10'), { soon: '', dip: true }],
  ['28 ноября 23:59 — «завтра», срок ещё не наступил', ZS([], [], '2025-12-10'), { soon: 'Закят завтра · 29 ноября около 2 500 ₽', years: [], owed: 0 }, ZCLOCK('2026-11-28T23:59:00+03:00')],
  ['29 ноября 00:00 по местному времени — «к оплате» вместо строки', ZS([], [], '2025-12-10'), { soon: '', start: '2026-11-29', years: ['2026-11-29 2500'], owed: 2500 }, ZCLOCK('2026-11-29T00:00:05+03:00')],
  ['«Не знаю дату» → «Скорее да», закят за год отдан: год идёт с сегодня', ZN(), { ask: true, from: '2025-12-01', start: '2026-11-20', years: [], owed: 0, end: '2027-11-09' }, ZASK(1, 'paid')],
  ['«Скорее да», не отдан: 2 500 к оплате сегодня', ZN(), { ask: true, from: '2025-12-01', start: '2026-11-20', years: ['2026-11-20 2500'], owed: 2500 }, ZASK(1, 'charge')],
  ['«Скорее нет»: ничего не начислено, срок через лунный год', ZN(), { ask: true, from: '2026-11-20', q: '', start: '2026-11-20', years: [], owed: 0, end: '2027-11-09' }, ZASK(0)],
  ['дата уже стоит: ссылки «Не знаю дату» нет, «Сохранить» ничего не меняет, копия та же', ZS([], [], '2025-12-10'), { link: false, same: true, copy: true, start: '2025-12-10', years: [], owed: 0 },
    `const z0=JSON.stringify(zset());openZakat();await w(300);$('zSet').click();await w(300);r.link=!!$('zDunno');$('zForm').requestSubmit();await w(1000);r.same=JSON.stringify(zset())===z0;
    r.copy=JSON.stringify(normBackup({app:'moi-rashody',version:1,debts:[],items:[],settings:JSON.parse(JSON.stringify(state.settings))}).settings.zakat)===JSON.stringify({...JSON.parse(z0),years:[],extra:[]});`]
];
const ZSOONGOT = `const nb=s=>String(s).replace(/[\\u00a0\\u202f]/g,' '), z=zset(), b=$('zSoonGo');
  return {...(window.__r||{}),soon:b?nb(b.querySelector('.al-two').innerText).replace(/\\s+/g,' ').trim():'',dip:!!$('zDipGo'),start:z.start??null,end:z.start?hawlEnd(z.start):null,years:(z.years||[]).map(y=>y.due+' '+y.amount),owed:zLedger(z).owed}`;

// Скрытая сумма счёта (settings.accounts.veil) и категория в лимите или вне его (settings.cats.lim) — 24.12.2026. На часах 20.11.2026.
// Сбер 50 000 + 90 000 − 6 000 − 4 000 = 130 000, Т-Банк 18 400, Копильник 340 000 — всего 488 400. Лимит 30 000: в ноябре «Такси» 4 000 в лимите, «Семья» 6 000 — нет;
// в октябре «Такси» 1 000 и «Семья» 2 000 внесены раньше дня, когда вписан остаток, и счёт не двигают. [что проверяем, набор, что ждём, что нажать или null]
const VS = o => ({ items: [rec('2026-10-10', { type: 'out', cat: 'taxi', amount: 1000, acc: 'sber' }), rec('2026-10-12', { type: 'out', cat: 'family', amount: 2000, acc: 'sber' }),
  rec('2026-11-05', { type: 'in', cat: 'salary', amount: 90000, acc: 'sber' }), rec('2026-11-06', { type: 'out', cat: 'family', amount: 6000, acc: 'sber' }), rec('2026-11-07', { type: 'out', cat: 'taxi', amount: 4000, acc: 'sber' })], debts: [],
  settings: { budget: 30000, limitSet: true, lastBackup: NOW, wallets: { sber: { amount: 50000, at: at('2026-11-01', 8) }, tbank: { amount: 18400, at: at('2026-11-01', 8) }, piggy: { amount: 340000, at: at('2026-11-01', 8) } }, ...o } });
const VGO = `const eye=async(g,id)=>{setTab('money');$('accSetOpen').click();await w(300);const d=document.querySelector('[data-accg="'+g+'"]');if(d.getAttribute('aria-expanded')!=='true')d.click();await w(300);document.querySelector('[data-veil="'+id+'"]').click();await w(700);document.querySelector('.accset .row [data-wclose]').click();await w(500)};
  const cat=async(id,f)=>{setTab('money');$('catSetOpen').click();await w(300);document.querySelector('[data-cated="'+id+'"]').click();await w(300);f();await w(700);r.note=nb(document.querySelector('[data-cated="'+id+'"] small')?.textContent||'');document.querySelector('.accset .row [data-wclose]').click();await w(500)};
  const flip=()=>{$('ceLim').click();$('ceForm').requestSubmit()}, lim=()=>JSON.stringify(state.settings.cats?.lim||0);`;
const VREAL = { sber: 130000, tbank: 18400, piggy: 340000 }, VLEFT = { '2026-10': 29000, '2026-11': 26000 };
const VEILS = [
  ['глазок у Копильника: точки, в «Всего денег» и итоге группы его нет; остатки, лимит, 10 % и закят те же', VS(), { total: '148 400 ₽', groups: '148 400 ₽|••••', seen: '130 000 ₽|18 400 ₽|••••', real: VREAL, owed: 9000, zakat: 488400, leftBy: VLEFT }, VGO + `await eye('save','piggy');`],
  ['второй раз на глазок — всё как было, лишнего в настройках нет', VS(), { total: '488 400 ₽', groups: '148 400 ₽|340 000 ₽', seen: '130 000 ₽|18 400 ₽|340 000 ₽', veil: null }, VGO + `await eye('save','piggy');await eye('save','piggy');`],
  ['скрыты все: ни одной суммы на «Деньгах»', VS({ accounts: { veil: ['sber', 'tbank', 'piggy'] } }), { total: '••••', groups: '••••|••••', seen: '••••|••••|••••', real: VREAL, leftBy: VLEFT }],
  // 130 000 − 200 000 = −70 000
  ['трата больше, чем на скрытом счёте: предупреждение без суммы, второе нажатие записывает', VS({ accounts: { veil: ['sber'] } }), { warn: 'Сбербанк: денег не хватит, после записи счёт уйдёт в минус. Проверьте сумму и счёт.', asked: 130000, tile: '••••', real: { ...VREAL, sber: -70000 } },
    `state.pend={type:'out',scope:'own',amount:200000,word:'диван',cat:'other',note:'',date:iso(now)};stepAcc();await w(300);const b=$('sheetBody').querySelector('[data-acc="sber"]');r.tile=b.querySelector('small').textContent;b.click();const g=$('sheetBody').querySelector('.sheet-go .submit');g.click();await w(100);
    r.warn=nb($('sheetBody').querySelector('.accwarn').textContent);r.asked=walletValue('sber');await w(700);g.click();await w(700);`],
  // декабрь пустой: 30 000 при любом выборе
  ['«Семья» в лимите: ноябрь −6 000, октябрь прежний', VS(), { leftBy: { '2026-10': 29000, '2026-11': 20000, '2026-12': 30000 }, note: 'входит в лимит', lim: '{"family":[{"from":"2026-11","on":1}]}', real: VREAL, owed: 9000 }, VGO + `await cat('family',flip);r.lim=lim();`],
  ['«Такси» вне лимита: ноябрь +4 000, октябрь прежний; «вне лимита» 10 000', VS(), { leftBy: { '2026-10': 29000, '2026-11': 30000 }, note: 'не входит в лимит', outside: 'вне лимита 10 000 ₽' }, VGO + `await cat('taxi',flip);r.outside=nb($('limitLine').textContent);`],
  ['вернул в том же месяце — следа нет', VS(), { leftBy: VLEFT, note: '', lim: '0' }, VGO + `await cat('family',flip);await cat('family',flip);r.lim=lim();`],
  ['с октября в лимите, с ноября снова нет: октябрь помнит своё', VS({ cats: { lim: { family: [{ from: '2026-10', on: 1 }] } } }), { leftBy: { '2026-10': 27000, '2026-11': 26000 }, note: '', lim: '{"family":[{"from":"2026-10","on":1},{"from":"2026-11","on":0}]}' }, VGO + `await cat('family',flip);r.lim=lim();`],
  ['«Вернуть как было» возвращает и лимит, «Отменить» — снова выбранное', VS({ cats: { lim: { taxi: [{ from: '2026-11', on: 0 }] } } }), { reset: 26000, leftBy: { '2026-10': 29000, '2026-11': 30000 } }, VGO + `await cat('taxi',()=>$('ceReset').click());state.y=2026;state.m=10;render();r.reset=num($('total')._full);$('toast').querySelector('.undo').click();await w(500);`],
  ['«Сравнение» и таблица — по выбору своего месяца', VS({ cats: { lim: { family: [{ from: '2026-11', on: 1 }], taxi: [{ from: '2026-11', on: 0 }] } } }), { cmp: 'Траты в лимит 6 000 1 000|Вне лимита 4 000 2 000', csv: '2026-10-10 да|2026-10-12 нет|2026-11-06 да|2026-11-07 нет', leftBy: { '2026-10': 29000, '2026-11': 24000 } },
    `setTab('stats');state.statView='cmp';state.cmpA='2026-11';state.cmpB='2026-10';render();r.cmp=[...document.querySelectorAll('#cmp .cmp-row.t')].slice(0,2).map(x=>nb(x.querySelector('.cmp-name').textContent)+' '+[...x.querySelectorAll('.cmp-amount')].map(a=>nb(a.textContent)).join(' ')).join('|');
    let file='';saveFile=async(n,d)=>{file=d;return true};await $('exportAll').onclick();r.csv=file.split('\\n').slice(1).map(l=>l.split(';')).filter(c=>c[1]==='Расход').map(c=>c[0]+' '+c[6]).join('|');`],
  ['копия: скрытые суммы и выбор лимита на месте, испорченное отброшено', VS({ accounts: { veil: ['piggy'] } }), { copy: '["piggy"] {"family":[{"from":"2026-10","on":1},{"from":"2026-11","on":0}]}' },
    `const n=normBackup({app:'moi-rashody',version:1,debts:[],items:[],settings:{...JSON.parse(JSON.stringify(state.settings)),accounts:{veil:['piggy','nope',5,'piggy']},cats:{lim:{family:[{from:'2026-11',on:0},{from:'2026-10',on:1},{from:'x',on:1},null],nope:[{from:'2026-10',on:1}],taxi:'x'}}}});r.copy=JSON.stringify(n.settings.accounts.veil)+' '+JSON.stringify(n.settings.cats.lim);`]
];
const VEILACT = a => `const w=t=>new Promise(f=>setTimeout(f,t)), nb=s=>String(s).replace(/[\\u00a0\\u202f]/g,' ').trim(), num=s=>+nb(s).replace(/[^\\d,−-]/g,'').replace('−','-').replace(',','.'), r=window.__r={};${a}return 1`;
const VEILGOT = `const nb=s=>String(s).replace(/[\\u00a0\\u202f]/g,' ').trim(), num=s=>+nb(s).replace(/[^\\d,−-]/g,'').replace('−','-').replace(',','.'), leftBy={};renderWallets();
  for(const k of ['2026-10','2026-11','2026-12']){state.y=2026;state.m=+k.slice(5)-1;render();leftBy[k]=num($('total')._full??$('total').textContent)}
  const txt=q=>[...document.querySelectorAll(q)].map(x=>nb(x.textContent)).join('|');
  return {total:nb($('moneyTotal').textContent),groups:txt('#wallets .whead b'),seen:txt('#wallets .wrow b:not(.none)'),real:{sber:walletValue('sber'),tbank:walletValue('tbank'),piggy:walletValue('piggy')},owed:brokerOwed(),
    zakat:zModel()?.at('2026-11-20')??null,leftBy,veil:state.settings.accounts?.veil??null,...(window.__r||{})}`;

// Свой лимит у категории (settings.cats.max) — 25.12.2026. На часах 20.11.2026. «Питание вне дома»: октябрь 3 000, ноябрь 2 345,67 + 1 000,33 = 3 346;
// ноябрь: «Такси» 1 200 (и 700 из командировочных — мимо), «Семья» 500 вне лимита. Общий лимит 30 000: октябрь 27 000, ноябрь 30 000 − 3 346 − 1 200 = 25 454 — при любом лимите категории.
// lines — строки остатка на «Итогах» по месяцам, dec — что действует в декабре. [что проверяем, набор, что ждём, что нажать или null]
const CM = (max, cats, items) => ({ items: items || [out('2026-10-10', 'lunch', 3000, 'sber'), out('2026-11-05', 'lunch', 2345.67, 'sber'), out('2026-11-06', 'lunch', 1000.33, 'sber'), out('2026-11-07', 'taxi', 1200, 'sber'), out('2026-11-08', 'family', 500, 'sber'),
  inc('2026-11-01', 't_allow', 28500, 'tbank', trip), out('2026-11-09', 't_taxi', 700, 'tbank', trip)], debts: [], settings: { budget: 30000, limitSet: true, lastBackup: NOW, ...(max || cats ? { cats: { ...cats, ...(max ? { max } : {}) } } : {}) } });
const CGO = `const open=async id=>{setTab('money');$('catSetOpen').click();await w(300);document.querySelector('[data-cated="'+id+'"]').click();await w(300)}, hint=()=>nb($('ceMaxH').textContent), put=v=>{const x=$('ceMax');x.value=v;x.dispatchEvent(new Event('input',{bubbles:true}))},
  shut=async()=>{document.querySelector('[data-accback]')?.click();await w(500);document.querySelector('.accset .row [data-wclose]').click();await w(500)}, set=async(id,v)=>{await open(id);put(v);$('ceForm').requestSubmit();await w(700);r.said=nb($('toast').firstChild.textContent);await shut()};`;
const CLEFT = { '2026-10': 27000, '2026-11': 25454 }, cl = (o, n) => ({ '2026-10': o, '2026-11': n });
const CATMAX = [
  ['лимитов нет: строк остатка нет нигде, поле пустое', CM(), { lines: cl('', ''), win: 0, field: '|Не задан|Можно не заполнять', max: null, leftBy: CLEFT }, CGO + `setTab('stats');document.querySelector('#barsDaily .bar[data-cat="lunch"]').click();await w(300);r.win=document.querySelectorAll('#sheetBody .cmax').length;closeSheet();await w(700);await open('lunch');r.field=$('ceMax').value+'|'+$('ceMax').placeholder+'|'+hint();await shut();`],
  // 8 000 − 3 346 = 4 654
  ['8 000 на «Питание вне дома» с ноября: осталось 4 654, в октябре лимита не было, общий лимит прежний', CM(), { lines: cl('', 'Питание вне дома осталось 4 654 ₽'), max: '{"lunch":[{"from":"2026-11","v":8000}]}', dec: 8000, typed: 'С 1 ноября и дальше, прошлые месяцы не изменятся', said: '«Питание вне дома»: лимит 8 000 ₽ в месяц', leftBy: CLEFT }, CGO + `await open('lunch');put('8 000');r.typed=hint();await shut();await set('lunch','8 000');`],
  // 3 345,99 − 3 346 = −0,01
  ['вышел на копейку: на «Итогах», в окне категории и в окне её записей', CM({ lunch: [{ from: '2026-11', v: 3345.99 }] }), { lines: cl('', 'Питание вне дома сверх лимита 0,01 ₽'), win: 'Лимит 3 345,99 ₽ · сверх лимита 0,01 ₽', field: '3345,99 В этом месяце сверх лимита 0,01 ₽', leftBy: CLEFT }, CGO + `setTab('stats');document.querySelector('#barsDaily .bar[data-cat="lunch"]').click();await w(300);r.win=nb(document.querySelector('#sheetBody .cmax').textContent);closeSheet();await w(700);await open('lunch');r.field=$('ceMax').value+' '+hint();await shut();`],
  ['0,1 + 0,2 при лимите 0,3: осталось ровно 0', CM({ lunch: [{ from: '2026-11', v: 0.3 }] }, null, [out('2026-11-05', 'lunch', 0.1, 'sber'), out('2026-11-06', 'lunch', 0.2, 'sber')]), { lines: cl('', 'Питание вне дома осталось 0 ₽') }],
  // октябрь 7 000 − 3 000 = 4 000
  ['было 7 000 с октября, поменял на 8 000: октябрь помнит свои 7 000', CM({ lunch: [{ from: '2026-10', v: 7000 }] }), { lines: cl('Питание вне дома осталось 4 000 ₽', 'Питание вне дома осталось 4 654 ₽'), max: '{"lunch":[{"from":"2026-10","v":7000},{"from":"2026-11","v":8000}]}', dec: 8000, leftBy: CLEFT }, CGO + `await set('lunch','8000');`],
  // 7 000 − 3 346 = 3 654
  ['менял дважды и вернул прежний — следа нет', CM({ lunch: [{ from: '2026-10', v: 7000 }] }), { lines: cl('Питание вне дома осталось 4 000 ₽', 'Питание вне дома осталось 3 654 ₽'), max: '{"lunch":[{"from":"2026-10","v":7000}]}' }, CGO + `await set('lunch','8000');await set('lunch','9000,5');await set('lunch','7000');`],
  ['стёр сумму: лимита нет с ноября, октябрь прежний', CM({ lunch: [{ from: '2026-10', v: 7000 }] }), { lines: cl('Питание вне дома осталось 4 000 ₽', ''), dec: 0, said: '«Питание вне дома»: свой лимит убран', max: '{"lunch":[{"from":"2026-10","v":7000},{"from":"2026-11","v":0}]}' }, CGO + `await set('lunch','');`],
  ['стёр и нажал «Отменить» — лимит снова на месте', CM({ lunch: [{ from: '2026-10', v: 7000 }] }), { lines: cl('Питание вне дома осталось 4 000 ₽', 'Питание вне дома осталось 3 654 ₽'), max: '{"lunch":[{"from":"2026-10","v":7000}]}' }, CGO + `await set('lunch','');$('toast').querySelector('.undo').click();await w(500);`],
  ['буквы, три знака после запятой, минус и лишняя цифра: сказано под полем, ничего не сохранено', CM(), { errs: 'Введите сумму|Введите сумму|Введите сумму|Слишком большая', max: null }, CGO + `await open('lunch');const e=[];for(const v of ['abc','12,345','-5','10000000,01']){put(v);$('ceForm').requestSubmit();await w(200);e.push($('ceErr').hidden?'—':nb($('ceErr').textContent).split(' ').slice(0,2).join(' '))}r.errs=e.join('|');await w(500);await shut();`],
  // «Такси» 1 200 − 1 200 = 0 (700 из командировочных мимо); «Семья» 400 − 500 = −100
  ['командировочные траты мимо; «Семья» вне общего лимита, а свой у неё есть', CM({ taxi: [{ from: '2026-11', v: 1200 }], family: [{ from: '2026-11', v: 400 }] }), { lines: cl('', 'Такси осталось 0 ₽|Семья сверх лимита 100 ₽'), leftBy: CLEFT }],
  // общий: 30 000 − 3 346 = 26 654
  ['«Такси» вынесено из общего лимита: свой 2 000 считает по-прежнему', CM({ taxi: [{ from: '2026-11', v: 2000 }] }, { lim: { taxi: [{ from: '2026-11', on: 0 }] } }), { lines: cl('', 'Такси осталось 800 ₽'), leftBy: { '2026-10': 27000, '2026-11': 26654 } }],
  ['«Вернуть как было» убирает и лимит, октябрь прежний', CM({ lunch: [{ from: '2026-10', v: 7000 }] }), { lines: cl('Питание вне дома осталось 4 000 ₽', ''), dec: 0 }, CGO + `await open('lunch');$('ceReset').click();await w(700);await shut();`],
  ['поле есть только у расходов: не у закята, брокера, копильника, доходов и командировки', CM(), { has: 'lunch family sadaqa' }, CGO + `const h=[];for(const c of ['lunch','family','sadaqa','zakat','broker','invest','salary','t_taxi','t_allow']){state.accSet={open:[],cats:1};state.accEd={cat:c};render();if($('ceMax'))h.push(c)}r.has=h.join(' ');await shut();`],
  ['копия: лимиты на месте, испорченное отброшено; старая копия без них загружается', CM({ lunch: [{ from: '2026-10', v: 7000 }, { from: '2026-11', v: 8000.5 }] }), { copy: '{"lunch":[{"from":"2026-10","v":7000},{"from":"2026-11","v":8000.5}]}', broken: '{"lunch":[{"from":"2026-10","v":7000},{"from":"2026-11","v":0.3}]}', old: '7 undefined' },
    `const mk=s=>({app:'moi-rashody',version:1,debts:[],items:JSON.parse(JSON.stringify(state.items)),settings:s}), cp=o=>JSON.parse(JSON.stringify(o));r.copy=JSON.stringify(normBackup(mk(cp(state.settings))).settings.cats.max);
    r.broken=JSON.stringify(normBackup(mk({cats:{max:{lunch:[{from:'2026-11',v:0.30000001},{from:'2026-10',v:7000},{from:'x',v:1},{from:'2026-09',v:-5},{from:'2026-09',v:'много'},null],nope:[{from:'2026-10',v:1}],taxi:'x'}}})).settings.cats.max);
    const o=normBackup(mk({budget:30000,cats:{names:{taxi:'Машина'}}}));r.old=o.items.length+' '+o.settings.cats.max;`]
];
const CMGOT = `const nb=s=>String(s).replace(/[\\u00a0\\u202f]/g,' ').trim(), num=s=>+nb(s).replace(/[^\\d,−-]/g,'').replace('−','-').replace(',','.'), lines={}, leftBy={};
  for(const k of ['2026-10','2026-11']){state.y=2026;state.m=+k.slice(5)-1;render();leftBy[k]=num($('total')._full??$('total').textContent);
    lines[k]=[...document.querySelectorAll('#breakdown .bmax')].map(x=>nb(x.closest('.bar').querySelector('.name').textContent)+' '+nb(x.textContent)).join('|')}
  const m=state.settings.cats?.max;return {lines,leftBy,dec:maxAt('lunch','2026-12'),max:m?JSON.stringify(m):null,...(window.__r||{})}`;

// Итоги за год и таблицы (24.12.2026): год — сумма своих месяцев до копейки, по правилам месяца. [что проверяем, набор, что ждём, что нажать или null]
// Из окна «Весь год»: y — год, sums — доходы, расходы, разница; top — три самые большие траты; months — разница месяцев с записями; add — сложенные 12 месяцев.
// Таблицы: [имя файла, строк без заголовка] за месяц, за год и за всё время; cols — столбцы у всех трёх одни
const YS = (items, debts = []) => ({ items, debts, settings: { budget: 30000, limitSet: true, lastBackup: NOW } });
const Y12 = Array.from({ length: 12 }, (_, m) => `2026-${String(m + 1).padStart(2, '0')}`), COLS = 'Дата;Тип;Раздел;Категория;Счёт;Сумма;В лимит;Комментарий';
const YTABLES = `for(const [k,b] of [['tm','exportBtn'],['ty','exportYear'],['ta','exportAll']]){file=null;await $(b).onclick();r[k]=file&&[file[0],file[1].split('\\n').length-1];if(file)heads.add(file[1].split('\\n')[0].replace(/^\\ufeff/,''));else r[k]=nb($('toast').textContent)}r.cols=[...heads].join(' / ');`;
const YEARS = [
  // октябрь: 100 000 − 2 345,67 = 97 654,33; ноябрь 86 083,30 (из EXPECT); год: доходы 201 734,55, расходы 2 345,67 + 15 651,25 = 17 996,92.
  // Командировочные 28 500 и траты с них — мимо, перерасход 500,50 — трата ноября. Строк: 16 записей + перерасход = 17, в октябре из них 3
  ['неполный год: переводы, долг и командировочные не в счёт, перерасход — трата', SEED, { line: 'Весь 2026 год ›', y: '2026', sums: [201734.55, 17996.92, 183737.63], top: 'Семья 10000, Продукты 3450.75, Питание вне дома 2345.67', months: '10: 97654.33, 11: 86083.3', add: 183737.63, prev: false, next: false,
    tm: ['moi-rashody-2026-11.csv', 14], ty: ['moi-rashody-2026.csv', 17], ta: ['moi-rashody-vse.csv', 17], cols: COLS }, YTABLES],
  // каждый месяц 1 000,10 − 333,37 = 666,73; год 12 001,20 − 4 000,44 = 8 000,76. 31 декабря 2025 и 1 января 2026 — в разных годах: 777,77 только в 2025
  ['двенадцать месяцев с копейками, рядом 31 декабря прошлого года', YS([inc('2025-12-31', 'salary', 777.77, 'sber'), ...Y12.flatMap(k => [inc(k + '-01', 'salary', 1000.1, 'sber'), out(k + '-28', 'taxi', 333.37, 'sber'), tr(k + '-10', 500, 'sber', 'tbank')])]),
    { sums: [12001.2, 4000.44, 8000.76], top: 'Такси 4000.44', months: Y12.map(k => +k.slice(5) + ': 666.73').join(', '), add: 8000.76, prev: true, tm: ['moi-rashody-2026-11.csv', 3], ty: ['moi-rashody-2026.csv', 36], ta: ['moi-rashody-vse.csv', 37] }, YTABLES],
  ['год без записей между двумя годами с записями', YS([inc('2024-03-05', 'salary', 500, 'sber'), out('2026-11-05', 'taxi', 100, 'sber')]),
    { line: 'Весь 2025 год ›', y: '2025', sums: [], months: '', text: 'За 2025 год записей нет.', prev: true, next: true, tm: 'За ноябрь 2025 записей нет', ty: 'За 2025 год записей нет', ta: ['moi-rashody-vse.csv', 2] }, `state.y=2025;render();` + YTABLES],
  ['записей нет совсем: строки «Весь год» нет, таблицы пустыми не сохраняются', YS([]), { line: '', tm: 'За ноябрь 2026 записей нет', ty: 'За 2026 год записей нет', ta: 'Записей пока нет' }, YTABLES],
  // выдано 28 500, потрачено 13 000, 11 178,50 возвращены работодателю — ни доход, ни трата; своё: +1 000 в октябре, −200 в ноябре
  ['возврат остатка командировки работодателю в году не считается', YS([inc('2026-10-05', 'salary', 1000, 'sber'), out('2026-11-04', 'taxi', 200, 'sber'), inc('2026-11-01', 't_allow', 28500, 'tbank', trip), out('2026-11-03', 't_flat', 13000, 'tbank', trip), out('2026-11-05', 't_back', 11178.5, 'tbank', trip)]),
    { sums: [1000, 200, 800], top: 'Такси 200', months: '10: 1000, 11: -200', add: 800, tm: ['moi-rashody-2026-11.csv', 4], ty: ['moi-rashody-2026.csv', 5], ta: ['moi-rashody-vse.csv', 5] }, YTABLES],
  // 100 − 250 = −150: месяц и год в минусе
  ['год в минусе', YS([inc('2026-02-05', 'salary', 100, 'sber'), out('2026-02-06', 'taxi', 250, 'sber')]), { sums: [100, 250, -150], months: '2: -150', add: -150 }],
  // 12 000 записей по 0,07 ₽, по 1 000 в месяц: 70 ₽ в месяц, 840 ₽ за год
  ['двенадцать тысяч записей', YS(Array.from({ length: 12000 }, (_, i) => out(Y12[i % 12] + '-15', 'taxi', 0.07, 'sber'))), { sums: [0, 840, -840], months: Y12.map(k => +k.slice(5) + ': -70').join(', '), add: -840, ty: ['moi-rashody-2026.csv', 12000], ta: ['moi-rashody-vse.csv', 12000] }, YTABLES],
  ['нажал на октябрь в окне года — октябрь открыт на «Итогах» с теми же суммами', SEED, { shut: true, title: 'октябрь 2026', income: 100000, bal: 97654.33 }, `setTab('stats');openYear();await w(400);document.querySelector('[data-ym="2026-10"]').click();await w(500);r.shut=$('yearSheet').hidden;`]
];
const YEARACT = a => `const w=t=>new Promise(f=>setTimeout(f,t)), nb=s=>String(s).replace(/[\\u00a0\\u202f]/g,' '), r=window.__r={}, heads=new Set();let file=null;saveFile=async(n,d)=>{file=[n,d];return true};${a}return 1`;
const YEARGOT = `const nb=s=>String(s).replace(/[\\u00a0\\u202f]/g,' '), num=s=>+nb(s).replace(/[^\\d,−-]/g,'').replace('−','-').replace(',','.'), val=id=>num($(id)._full??$(id).textContent), q=s=>[...$('yearBox').querySelectorAll(s)];
  const o={title:nb($('sTitle').textContent),income:val('incomeTotal'),bal:val('balance'),line:$('yearOpen').hidden?'':nb($('yearOpen').textContent)};openYear();
  const ms=q('[data-ym]').map(b=>[+b.dataset.ym.slice(5),num(b.querySelector('b').textContent)]);
  return {...o,...(window.__r||{}),y:$('yTitle').textContent,sums:q(':scope>.ycard b').map(b=>num(b.textContent)),top:q('section .ycard>div').map(d=>nb(d.firstChild.textContent)+' '+num(d.lastChild.textContent)).join(', '),
    months:ms.map(m=>m.join(': ')).join(', '),add:Math.round(ms.reduce((s,m)=>s+Math.round(m[1]*100),0))/100,text:nb($('yearBox').textContent),prev:!$('yPrev').disabled,next:!$('yNext').disabled}`;

// «С каких доходов» откладывать (settings.brokerSkip [{off:[категории], from}], 25.12.2026): доход считается по выбору той минуты, когда внесён. На часах 20.11.2026, на брокер 10 %.
// Зарплата 100 000 (5 ноября) и подарок 20 000 (10 ноября) внесены до выбора: 10 000 + 2 000 = 12 000. [что проверяем, набор, что ждём, что нажать или null]
const FOLD = [{ ...inc('2026-11-05', 'salary', 100000, 'sber'), id: 's1' }, { ...inc('2026-11-10', 'gift', 20000, 'sber'), id: 'g1' }];
const FNEW = [{ ...inc('2026-11-15', 'gift', 5000, 'sber'), id: 'g2' }, { ...inc('2026-11-16', 'salary', 1000.55, 'sber'), id: 's2' }];
const FSKIP = [{ off: ['gift'], from: at('2026-11-12') }];
const FS = (items, o) => ({ items, debts: [], settings: { budget: 30000, limitSet: true, lastBackup: NOW, brokerPct: 10, brokerPctHist: [{ pct: 10, from: 0 }], brokerOwed: { amount: 0, at: OCT1 }, wallets: { sber: { amount: 50000, at: OCT1 } }, ...o } });
const FGO = `const tap=async(...a)=>{for(const k of a){document.querySelector('[data-bf="'+k+'"]').click();await w(150)}}, list=async()=>{setTab('money');$('bkOpen').click();await w(300);$('bfBtn').click();await w(200)},
  add=async p=>{await store.add({note:'',date:iso(new Date()),created:Date.now(),type:'in',acc:'sber',...p});await w(200)}, put=(x,v)=>{x.value=v;x.dispatchEvent(new Event('input',{bubbles:true}))},
  edit=async(id,f)=>{state.editItem=id;render();await w(400);const F=document.querySelector('form[data-edit]');f(F.elements);F.requestSubmit();await w(700)}, r2b=()=>brokerOwed();`;
const FROMS = [
  ['ничего не выбирали: 10 % со всех, как раньше', FS([...FOLD, FNEW[0]]), { owed: 12500, due: 12500, now: 'Со всех', skip: null, note: '' }],
  // 10 000 + 2 000 + 0 + 100,055 = 12 100,055 → 12 100,06
  ['подарок не отмечен с 12 ноября: старый подарок считается, новый нет', FS([...FOLD, ...FNEW], { brokerSkip: FSKIP }), { owed: 12100.06, due: 12100.06, now: '6 из 7', note: 'не считается: Подарок' }],
  // после выбора: подарок 5 000 — 0, зарплата 1 000 — 100
  ['сняли галочку в настройках: прежнее то же, новый подарок мимо, новая зарплата +100; одна запись о выборе', FS(FOLD), { was: 12000, gift: 12000, owed: 12100, now: '6 из 7', skip: ['gift'] },
    FGO + `await list();await tap('gift','side','side');r.was=r2b();await add({cat:'gift',amount:5000});r.gift=r2b();await add({cat:'salary',amount:1000});`],
  ['сняли и вернули: снова все, лишнего в настройках нет', FS(FOLD), { owed: 12500, now: 'Со всех', skip: [] }, FGO + `await list();await tap('gift','gift');await add({cat:'gift',amount:5000});`],
  // старый подарок 20 000 → 30 000: +1 000; новый 5 000 → 9 000: 0
  ['правка суммы: старый подарок +1 000 к откладыванию, новый — ничего', FS([...FOLD, FNEW[0]], { brokerSkip: FSKIP }), { old: 13000, owed: 13000 }, FGO + `await edit('g1',e=>put(e.amount,'30000'));r.old=r2b();await edit('g2',e=>put(e.amount,'9000'));`],
  // 12 000 + 10 % от 5 000
  ['новый подарок исправлен на «Зарплата»: 500 посчитаны; обратно — нет', FS([...FOLD, FNEW[0]], { brokerSkip: FSKIP }), { sal: 12500, owed: 12000 }, FGO + `await edit('g2',e=>{e.cat.value='salary';e.cat.dispatchEvent(new Event('change',{bubbles:true}))});r.sal=r2b();await edit('g2',e=>{e.cat.value='gift';e.cat.dispatchEvent(new Event('change',{bubbles:true}))});`],
  ['удаление: новый подарок — 0, старый — минус 2 000; «Отменить» возвращает', FS([...FOLD, FNEW[0]], { brokerSkip: FSKIP }), { del2: 12000, del1: 10000, owed: 12000 }, FGO + `await delItem('g2');r.del2=r2b();const [back]=await delItem('g1');r.del1=r2b();await back();render();`],
  // «Сверить» 18 ноября: 1 000. Старый подарок 20 000 → 15 000: −500; новый (внесён до сверки, не считается) удалён: 0
  ['после «Сверить»: правка старого подарка −500, удаление нового — ничего', FS([...FOLD, FNEW[0]], { brokerSkip: FSKIP, brokerOwed: { amount: 1000, at: at('2026-11-18') } }), { ed: 500, owed: 500 }, FGO + `await edit('g1',e=>put(e.amount,'15000'));r.ed=r2b();await delItem('g2');`],
  // остаток командировки 1 000 — 100; дивиденды на брокерский и командировочные — 0
  ['сняты все галочки: с остатка командировки 10 % берутся, с дивидендов на брокерский и командировочных — нет', FS([]), { now: 'Ни с каких', owed: 100 },
    FGO + `await list();await tap(...[...document.querySelectorAll('[data-bf]')].map(b=>b.dataset.bf));await add({cat:'salary',amount:7000});await add({cat:'trip_left',amount:1000});await add({cat:'dividends',amount:3000,acc:'broker'});await add({cat:'t_allow',amount:28500,scope:'trip'});`],
  ['копия: выбор на месте; старая копия без него — все доходы; испорченный выбор — отказ', FS([...FOLD, FNEW[0]], { brokerSkip: FSKIP }), { copy: [['gift'], 12000], bad: true, old: 'Со всех', owed: 12500, skip: null },
    `const mk=f=>{const d=JSON.parse(JSON.stringify({app:'moi-rashody',version:1,items:state.items,debts:[],settings:state.settings}));f(d.settings);return d};const o=normBackup(mk(s=>{delete s.brokerSkip}));await applyRestore(normBackup(mk(()=>{})));await w(400);r.copy=[state.settings.brokerSkip[0].off,brokerOwed()];
    try{normBackup(mk(s=>{s.brokerSkip=[{off:5}]}));r.bad=false}catch(e){r.bad=typeof e==='string'}await applyRestore(o);await w(400);r.old=$('bfNow').textContent;`],
  ['«Откладывать %» выключен: строки «С каких доходов» нет; включён — выбор тот же', FS(FOLD, { brokerSkip: FSKIP }), { hid: true, now: '6 из 7', skip: ['gift'] }, BK + SW('swBroker') + `r.hid=$('bfBtn').hidden&&$('bfList').hidden;` + SW('swBroker')],
  ['«Очистить всё» оставляет выбор, как и процент', FS(FOLD, { brokerSkip: FSKIP }), { owed: 0, now: '6 из 7', skip: ['gift'] }, BK + `$('wipeBtn').click();await w(700);$('wipeBtn').click();await w(900);`]
];
const FROMGOT = `const nb=s=>String(s).replace(/[\\u00a0\\u202f]/g,' '), row=[...$('brokerBox').querySelectorAll('.zrow')].find(x=>x.querySelector('span')?.textContent==='Нужно отложить за месяц');const k=state.settings.brokerSkip;
  return {owed:brokerOwed(),due:row?+nb(row.querySelector('b').textContent).replace(/[^\\d,]/g,'').replace(',','.'):null,now:$('bfNow').textContent,note:nb($('brokerBox').querySelector('.zhd small')?.textContent||''),skip:k?(k.length>1?k:k.flatMap(x=>x.off)):null,...(window.__r||{})}`;

// Новая запись быстрее (25.12.2026): один счёт уже выбран; название, трижды вписанное в «Другое», предлагается сделать своей плиткой.
// Наличка 3 000 на 1 октября, «Стрижка» 400 (октябрь) и 450 (ноябрь) уже записаны
const hair = (date, amount, label = 'Стрижка') => out(date, 'other', amount, 'pocket', { label });
const Q1 = (items = [hair('2026-10-05', 400), hair('2026-11-02', 450)], x = {}) => ({ items, debts: [], settings: { budget: 30000, limitSet: true, lastBackup: NOW, brokerPct: 10,
  wallets: { pocket: { amount: 3000, at: OCT1 } }, accounts: { hidden: ['sber', 'tbank', 'vtb', 'cash'] }, ...x } });
const QADD = v => `$('amount').value='${v}';$('form').requestSubmit();await w(300);`;
const QNAME = (id, name) => `document.querySelector('#sheetBody [data-pick="${id}"]').click();await w(200);$('lblInput').value='${name}';$('lblInput').dispatchEvent(new Event('input',{bubbles:true}));$('lblForm').requestSubmit();await w(300);`;
const QSEE = `r.picked=[...document.querySelectorAll('#sheetBody [data-acc][aria-pressed="true"]')].map(b=>b.dataset.acc).join();r.go=$('accGo').disabled?'ждёт':nb($('accGo').textContent);`;
const QGO = `$('accGo').click();await w(700);`, QWIN = `$('tileYes').click();await w(400);`, QSAVE = `$('tileForm').requestSubmit();await w(900);`;
const QTHIRD = QADD('500 стрижка') + QNAME('other', 'Стрижка') + QGO;
const QUICK = [
  // 3 000 − 400 − 450 − 300 = 1 850
  ['один счёт уже выбран: «Записать» готова сразу, до нажатия ничего не записано', Q1(), { picked: 'pocket', go: 'Записать −300 ₽ · Наличка', before: 2, n: 3, pocket: 1850 }, QADD('300 такси') + QSEE + `r.before=state.items.length;` + QGO],
  ['несколько счетов: ничего не выбрано, «Записать» ждёт, как раньше', Q1(undefined, { accounts: {} }), { picked: '', go: 'ждёт', n: 2 }, QADD('300 такси') + QSEE],
  // 2 150 − 5 000 = −2 850
  ['один счёт, денег меньше: первое нажатие предупреждает, записи нет; второе записывает', Q1(), { warned: true, mid: 2, n: 3, pocket: -2850 },
    QADD('5000 такси') + QGO + `r.warned=!$('sheetBody').querySelector('.accwarn').hidden&&nb($('accGo').textContent).startsWith('Всё равно');r.mid=state.items.length;` + QGO],
  ['один счёт, доход: на «Куда пришли?» он тоже выбран', Q1(), { picked: 'pocket', go: 'Записать +1 000 ₽ · Наличка' }, `$('tIn').click();await w(200);` + QADD('1000 зарплата') + QSEE],
  // лимит ноября: 450 + 500 + 600 = 1 550
  ['третья «Стрижка» — карточка; «Сделать», «Добавить»: плитка в «Повседневных», новая трата в лимите, прежние остались в «Другом»', Q1(),
    { asked: '«Стрижка»', win: 'Новая категория', direct: 'Откуда?', n: 4, tile: ['Стрижка', 'daily', '🏷️', 'p1'], cats: 'other,other,other,своя', spent: 1550, card: '' },
    QTHIRD + `r.asked=document.querySelector('.al-tile b')?.textContent;` + QWIN + `r.win=$('sheetTitle').textContent;` + QSAVE + QADD('600 стрижка') + `r.direct=$('sheetTitle').textContent;` + QGO],
  // в «Отдельно» мимо лимита: 450 + 500 = 950
  ['в «Отдельно» со своим значком и цветом: новая трата мимо лимита', Q1(), { hint: 'Не входит в лимит', tile: ['Стрижка', 'sep', '💄', 'p3'], spent: 950, n: 4 },
    QTHIRD + QWIN + `for(const q of ['[data-tng="sep"]','[data-tnc="p3"]','[data-ic="💄"]'])$('tileForm').querySelector(q).click();r.hint=$('tnHint').textContent;` + QSAVE + QADD('600 стрижка') + QGO],
  ['«Не надо»: про это название больше не спрашивает', Q1(), { no: ['стрижка'], card: '', tile: null, n: 4 },
    QTHIRD + `$('tileNo').click();await w(600);` + QADD('600 стрижка') + QNAME('other', 'Стрижка') + QGO],
  ['со второго раза не предлагает', Q1([hair('2026-11-02', 450)]), { card: '', n: 2 }, QTHIRD],
  ['«Отменить» третьей записи убирает карточку', Q1(), { card: '', n: 2 }, QTHIRD + `$('toast').querySelector('[data-u]').click();await w(700);`],
  ['«Ё» и «е», большие буквы — одно название', Q1([hair('2026-10-05', 400, 'Ёлка'), hair('2026-11-02', 450, 'ЕЛКА')]), { card: '«Елка»' }, QADD('500') + QNAME('other', 'елка') + QGO],
  ['название как у готовой категории («Такси») не предлагается', Q1([hair('2026-10-05', 400, 'Такси'), hair('2026-11-02', 450, 'такси')]), { card: '', n: 3 }, QADD('500') + QNAME('other', 'Такси') + QGO],
  ['«Другой доход» снят с процента: в окне плитки сказано, что с новой категории дохода 10 % будет', Q1([inc('2026-10-05', 'in_other', 700, 'pocket', { label: 'Аренда' }), inc('2026-11-02', 'in_other', 700, 'pocket', { label: 'Аренда' })], { brokerSkip: [{ off: ['in_other'], from: 0 }] }),
    { note: true, tile: ['Аренда', 'in', '🏷️', 'p1'] }, `$('tIn').click();await w(200);` + QADD('700 аренда') + QNAME('in_other', 'Аренда') + QGO + QWIN + `r.note=nb($('tileForm').textContent).includes('С неё будет откладываться 10 %');` + QSAVE],
  ['копия хранит отказы и цвет плитки, неверное отбрасывает; копия без них загружается как раньше', Q1(), { kept: '[["стрижка"],["p3",""]]', old: '[true,{"id":"uabcd1","name":"Стрижка","g":"sep"}]' },
    `const c=s=>normBackup({app:'moi-rashody',version:1,items:[],debts:[],settings:s}).settings, a=c({noTile:['стрижка',5,''],cats:{added:[{id:'uabcd1',name:'Стрижка',g:'sep',c:'p3'},{id:'uabcd2',name:'Кот',g:'daily',c:'red'}]}});r.kept=JSON.stringify([a.noTile,a.cats.added.map(x=>x.c||'')]);const o=c({cats:{added:[{id:'uabcd1',name:'Стрижка',g:'sep'}]}});r.old=JSON.stringify([o.noTile===undefined,o.cats.added[0]]);`]
];
const QGOT = `const num=s=>+String(s).replace(/[^\\d,−-]/g,'').replace('−','-').replace(',','.'), a=(state.settings.cats?.added||[])[0];
  return {...(window.__r||{}),n:state.items.length,pocket:walletValue('pocket'),spent:num($('limitSpent').textContent),card:document.querySelector('.al-tile b')?.textContent||'',tile:a?[a.name,a.g,a.ic||'',a.c||'']:null,no:state.settings.noTile||null,
    cats:[...state.items].sort((x,y)=>(x.created||0)-(y.created||0)).map(i=>a&&i.cat===a.id?'своя':i.cat).join()}`;

// Свои клавиатуры (на телефоне вместо системной): [что проверяем, поле, клавиши — буква или [клавиша, сколько держать мс], что должно стать в поле]
const KEYS = [
  ['сумма: 0, потом 5 → 5', '#amount', ['0', '5'], '5'],
  ['сумма: третья цифра после запятой не ставится', '#amount', ['1', '2', ',', '3', '4', '5'], '12,34'],
  ['сумма, начатая с запятой → 0,5', '#amount', [',', '5'], '0,5'],
  ['сумма: вторая запятая не ставится', '#amount', ['1', ',', ',', '2'], '1,2'],
  ['сумма: ⌫ стирает одну цифру', '#amount', ['1', '2', '3', 'del'], '12'],
  ['имя «Дал в долг»: каждое слово с заглавной', '#dName', [...'али ахмедов'], 'Али Ахмедов'],
  ['комментарий: заглавная только в начале', '#dNote', [...'за обед'], 'За обед'],
  ['долгое «е» → «Ё»', '#dNote', [['е', 600], 'ж'], 'Ёж'],
  ['стёр всё ⌫ — заглавная снова', '#dNote', ['ж', 'del', 'у'], 'У'],
  ['имя не длиннее 60 знаков', '#dName', [...'я'.repeat(65)], 'Я' + 'я'.repeat(59)]
];
// a key pressed as a finger does (pointerdown on it, pointerup on the page); held: ms
const PRESS = keys => `const pad=document.getElementById('numpad'), pw=t=>new Promise(f=>setTimeout(f,t));
  for(const q of ${JSON.stringify(keys)}){const [k,hold]=Array.isArray(q)?q:[q,30], b=[...pad.querySelectorAll('[data-k]')].find(b=>b.dataset.k===k&&b.getClientRects().length&&!b.closest('[hidden]'));
    if(!b)throw new Error('нет клавиши «'+k+'»');const r=b.getBoundingClientRect(), o={bubbles:true,cancelable:true,pointerType:'touch',isPrimary:true,clientX:r.left+r.width/2,clientY:r.top+r.height/2};
    b.dispatchEvent(new PointerEvent('pointerdown',o));await pw(hold);window.dispatchEvent(new PointerEvent('pointerup',o));await pw(30)}`;

// Код на вход и пароль на копию (25.12.2026): ни код, ни пароль не меняют записи и суммы. Код набирается кнопками, свёрнутое приложение и часы — подменой.
// [что проверяем, набор, что ждём, что нажать]
const CODE = c => `for(const c of '${c}'){const b=document.querySelector('#lkPad [data-d="'+c+'"]');b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'touch'}));await w(20)}for(let i=0;i<60&&$('lkDots').querySelectorAll('.on').length===4;i++)await w(50);await w(100);`;
const LOCKED = `(document.documentElement.classList.contains('locked')&&[...document.querySelectorAll('body>*:not(#lk),body>*:not(#lk) *')].every(x=>getComputedStyle(x).visibility==='hidden'))`;
const CODEON = `$('swCode').click();await w(100);` + CODE('2580') + CODE('2580') + `r.on=Guard.on;`;
// away for ms: put away, the clock goes on, back
const AWAY = ms => `{const set=h=>{Object.defineProperty(document,'hidden',{get:()=>h,configurable:true});document.dispatchEvent(new Event('visibilitychange'))};set(true);const d=Date.now;Date.now=()=>d()+${ms};set(false)}`;
const PASSON = `await Guard.setPass('Проба 2026 мир');const F=[];URL.createObjectURL=b=>{b.text().then(x=>F.push(x));return 'blob:x'};HTMLAnchorElement.prototype.click=function(){};`, SAVE = `await $('backupBtn').onclick();await w(200);`;
const PWIN = t => `$('pwIn').value='${t}';$('pwForm').requestSubmit();for(let i=0;i<60&&$('pwGo').disabled;i++)await w(50);await w(400);`;
const SAFE = { items: UPN, left: 24848.75 };
const GUARD = [
  ['код включён: открытым он не хранится, записи и остаток лимита те же', SEED, { ...SAFE, on: true, plain: false }, CODEON + `r.plain=JSON.stringify({...localStorage}).includes('2580"');`],
  ['полминуты паузы — не спрашивает, минута — спрашивает, сумм не видно; неверный код не пускает, верный открывает', SEED, { ...SAFE, on: true, half: false, min: true, wrong: true, right: false },
    CODEON + AWAY(30000) + `r.half=${LOCKED};` + AWAY(61000) + `r.min=${LOCKED};` + CODE('1111') + `r.wrong=${LOCKED};` + CODE('2580') + `r.right=${LOCKED};`],
  ['пять промахов — и верный код минуту не принимается', SEED, { ...SAFE, on: true, wait: true, after: false },
    CODEON + AWAY(61000) + [1, 2, 3, 4, 5].map(() => CODE('1111')).join('') + CODE('2580') + `r.wait=${LOCKED};{const d=Date.now;Date.now=()=>d()+61000}await w(700);` + CODE('2580') + `r.after=${LOCKED};`],
  ['забытый код: через сутки снят, записи целы', SEED, { ...SAFE, on: true, day: true, gone: false, off: true },
    CODEON + AWAY(61000) + `$('lkAlt').click();$('lkGo').click();{const d=Date.now;Date.now=()=>d()+864e5-6e4}await w(700);r.day=${LOCKED};{const d=Date.now;Date.now=()=>d()+7e4}await w(700);r.gone=${LOCKED};r.off=!Guard.on;`],
  ['копия с паролем: в файле нет записей и сумм; испорченное загрузкой с паролем возвращается целиком', SEED, { ...SAFE, open: false, bad: 2, ask: true, same: true },
    `const wal=JSON.stringify(state.settings.wallets);` + PASSON + SAVE + `r.open=/grocery|salary|3450|wallets|Проба/.test(F[0])||JSON.parse(F[0]).items.length>0;` + UPBAD + PICK('F[0]') + `r.ask=!$('pwModal').hidden;` + PWIN('Проба 2026 мир') + `await w(900);$('restoreBtn').click();await w(500);r.same=JSON.stringify(state.settings.wallets)===wal;`],
  ['неверный пароль: окно остаётся, данные не тронуты', SEED, { ...SAFE, win: true, err: 'Пароль не подошёл' }, PASSON + SAVE + PICK('F[0]') + PWIN('Проба 2026 мор') + `r.win=!$('pwModal').hidden;r.err=$('pwErr').textContent.slice(0,17);`],
  ['пароль выключен: копия обычная и загружается без вопроса', SEED, { ...SAFE, ver: 1, n: UPN, ask: false }, PASSON + `$('swPass').click();` + SAVE + `{const d=JSON.parse(F[0]);r.ver=d.version;r.n=d.items.length}` + PICK('F[0]') + `r.ask=!$('pwModal').hidden;`],
  ['«Очистить всё» убирает код и пароль, об этом сказано в вопросе', SEED, { items: 0, on: true, said: true, off: true },
    CODEON + `await Guard.setPass('Проба 2026 мир');$('wipeBtn').click();r.said=/код на вход, пароль на копию/.test($('wipeBtn').textContent);await w(650);$('wipeBtn').click();await w(500);r.off=!Guard.on&&!Guard.pass&&!Object.keys(localStorage).some(k=>/-(lock|pass)$/.test(k));`]
];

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
  const ev = async expr => { const r = await send('Runtime.evaluate', { expression: `(async()=>{${expr}})()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  const errs = []; ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description);
    // render() catches a part that fails to draw and only logs it: that counts as an error too
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errs.push(m.params.args.map(a => a.description ?? a.value).join(' ')); });
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setTimezoneOverride', { timezoneId: 'Europe/Moscow' });
  // a page without a window gets no focus by itself: the keyboards open only on a focused field
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await send('Emulation.setDeviceMetricsOverride', { width: 440, height: 956, deviceScaleFactor: 1, mobile: false });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: BOOT });
  const url = `http://127.0.0.1:${srv.address().port}/`;
  // the page is open on its records and has saved what it saves on start (the zakat year rolled over)
  const open = async () => { await send('Page.navigate', { url }); for (let i = 0; i < 50 && !(await ev('return typeof state==="object"&&state.ready').catch(() => false)); i++) await sleep(200); await sleep(700); };
  await open();
  const got = await ev(GOT);
  const bad = Object.keys(EXPECT).filter(k => got[k] !== EXPECT[k]);
  for (const k of Object.keys(EXPECT)) console.log(`${bad.includes(k) ? 'НЕ ТАК' : 'верно '}  ${k}: ${got[k]}${bad.includes(k) ? `, ждали ${EXPECT[k]}` : ''}`);
  // each case: its own records, the page opened on them, an action through the real screen if it has one, then the figures
  // Optional parallel runs in CI. Each case opens a fresh fixture. Standalone runs still cover all cases.
  const parts=Number(process.env.TEST_PARTS||1),part=Number(process.env.TEST_PART||0);
  if(!Number.isInteger(parts)||!Number.isInteger(part)||part<0||part>=parts)throw Error('Invalid test partition');
  let atCase=0,ran=0;
  const block = async (title, cases, got, act) => { console.log(`\n${title}:`);
    for (const [what, seed, exp, a] of cases) {
      if(atCase++%parts!==part)continue;
      ran++;
      await ev(`localStorage.clear();localStorage.setItem('expenses-v1',${JSON.stringify(JSON.stringify(seed))});return 1`);
      await open();
      if (a) { await ev(act(a)); await sleep(800); }
      const g = await ev(got); for (const k of ['limits', 'leftBy', 'rows']) if (exp[k] && g[k]) g[k] = Object.fromEntries(Object.keys(exp[k]).map(m => [m, g[k][m]]));
      const miss = Object.keys(exp).filter(k => JSON.stringify(g[k]) !== JSON.stringify(exp[k]));
      say(!miss.length, what, Object.fromEntries(miss.map(k => [k, g[k]])), Object.fromEntries(miss.map(k => [k, exp[k]])));
    } };
  const say = (ok, what, got, want) => { if (!ok) bad.push(what); console.log(`${ok ? 'верно ' : 'НЕ ТАК'}  ${what}${ok ? '' : `\n         получили ${JSON.stringify(got)}, ждали ${JSON.stringify(want)}`}`); };
  await block('Закят и долги', ZAKAT, ZGOT, name => `state.tab='debts';state.editing='de-d1';render();const f=document.querySelector('form[data-deform]');f.elements.who.value=${JSON.stringify(name)};f.requestSubmit();return 1`);
  await block('Счета и переводы', ACCOUNTS, AGOT, () => `state.recon={id:'sber',from:walletValue('sber'),to:48765.43};render();document.getElementById('rcAdd').click();return 1`);
  await block('Отчёт командировки', TRIPS.map(c => [...c, 'end']), TGOT, () => END);
  await block('Оплата и «Пересчитать» закята', ZPAY, ZPGOT, ZPACT);
  await block('Командировочные «+ Получено»', GETS, GGOT, GACT);
  await block('Чей остаток командировки', LEFTS, LEFTGOT, LEFTACT);
  await block('Настройки счетов', SETS, SETGOT, SETACT);
  await block('Разделы и сумма командировочных', SECTS, SECTGOT, SECTACT);
  await block('Первый запуск', FIRST, FIRSTGOT, SECTACT);
  await block('Лимит по месяцам', LIMITS, LIMGOT, LIMACT);
  await block('Копия перед обновлением', UPDS, UPDGOT, LIMACT);
  await block('Файл со старого адреса', MOVES, UPDGOT, LIMACT);
  await block('Срок возврата долга', DUES, DUEGOT, LIMACT);
  await block('Повторяющиеся платежи', EVERY, EVGOT, LIMACT);
  await block('Итоги за год и таблицы', YEARS, YEARGOT, YEARACT);
  await block('Закят: строка заранее и «Не знаю дату»', ZSOONS, ZSOONGOT, LIMACT);
  await block('Скрытая сумма и что входит в лимит', VEILS, VEILGOT, VEILACT);
  await block('Свой лимит у категории', CATMAX, CMGOT, LIMACT);
  await block('С каких доходов откладывать', FROMS, FROMGOT, LIMACT);
  await block('Код на вход и пароль на копию', GUARD, UPDGOT, LIMACT);
  await block('Один счёт и своя плитка', QUICK, QGOT, LIMACT);
  // the keyboards come only under a finger: the page opens again as on a phone
  console.log('\nКлавиатуры:');
  await send('Emulation.setDeviceMetricsOverride', { width: 440, height: 956, deviceScaleFactor: 3, mobile: true });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await ev(`localStorage.setItem('expenses-v1',${JSON.stringify(JSON.stringify(TS([], [])))});return 1`); await open();
  const on = await ev(`return PAD&&!!document.getElementById('numpad')&&document.getElementById('amount').getAttribute('inputmode')==='none'`);
  say(on, 'на телефоне поле суммы открывает свою клавиатуру, а не системную', on, true);
  for (const [what, sel, keys, want] of KEYS) {
    // a name or a comment is in «Дал в долг» on «Долги»; the field is let go and taken again — a fresh start, as a tap on it
    const g = await ev(`const w=t=>new Promise(f=>setTimeout(f,t));
      if(${JSON.stringify(sel)}!=='#amount'&&$('debtAddModal').hidden){setTab('debts');await w(200);$('debtAddOpen').click();await w(300)}
      const x=document.querySelector(${JSON.stringify(sel)});x.blur();await w(100);x.value='';x.focus();await w(300);${PRESS(keys)}
      return {value:x.value,open:$('numpad').classList.contains('on')}`);
    say(g.value === want && g.open, what, g, { value: want, open: true });
  }
  const done = await ev(`const p=$('numpad'), b=p.querySelector('[data-k="go"]');b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,pointerType:'touch'}));
    window.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerType:'touch'}));await new Promise(f=>setTimeout(f,300));return !p.classList.contains('on')`);
  say(done, '«Готово» убирает клавиатуру', done, true);
  // двойное нажатие настоящими касаниями в одно место: второе не записывает и не подтверждает; и название плитки набирается своей клавиатурой
  console.log('\nДвойное нажатие на шагах новой записи:');
  await ev(`localStorage.clear();localStorage.setItem('expenses-v1',${JSON.stringify(JSON.stringify(Q1()))});return 1`); await open();
  const touch = async (x, y) => { await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await sleep(30); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  const twice = async sel => { const [x, y] = await ev(`const e=document.querySelector(${JSON.stringify(sel)});e.scrollIntoView({block:'nearest'});await new Promise(f=>setTimeout(f,500));const r=e.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]`); await touch(x, y); await sleep(120); await touch(x, y); await sleep(900); };
  const look = () => ev(`return [$('sheet').hidden?'':$('sheetTitle').textContent,state.items.length,(state.settings.cats?.added||[]).length]`);
  const tap = async (what, sel, want) => { await twice(sel); const g = await look(); say(JSON.stringify(g) === JSON.stringify(want), what, g, want); };
  await ev(`$('amount').value='500';$('form').requestSubmit();await new Promise(f=>setTimeout(f,500));return 1`);
  await tap('плитка дважды: открылся «Откуда?», записи нет', '#sheetBody [data-pick="other"]', ['На что потратили?', 2, 0]);
  await ev(`$('lblInput').value='Стрижка';$('lblInput').dispatchEvent(new Event('input',{bubbles:true}));$('lblInput').blur();await new Promise(f=>setTimeout(f,600));return 1`);
  await tap('«Дальше» дважды: счёт уже выбран, а записи нет', '#lblForm .submit', ['Откуда?', 2, 0]);
  await tap('«Записать» дважды: запись одна', '#accGo', ['', 3, 0]);
  await ev(`toastOff();await new Promise(f=>setTimeout(f,500));return 1`);
  await tap('«Сделать» дважды: открылось окно плитки, ничего не добавлено', '#tileYes', ['Новая категория', 3, 0]);
  // палец по правому краю поля: курсор в конце вписанного названия
  const [fx, fy] = await ev(`const r=$('tnName').getBoundingClientRect();return [r.right-24,r.top+r.height/2]`);
  await touch(fx, fy); await sleep(600);
  const typed = await ev(`const x=$('tnName'), p=$('numpad');for(let n=0;n<12;n++){const b=[...p.querySelectorAll('[data-k="del"]')].find(b=>b.getClientRects().length);b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,pointerType:'touch'}));window.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerType:'touch'}));await new Promise(f=>setTimeout(f,30))}
    ${PRESS(['к', 'о', 'т'])};const v=x.value, on=p.classList.contains('on');x.blur();await new Promise(f=>setTimeout(f,600));return {value:v,open:on}`);
  say(typed.value === 'Кот' && typed.open, 'название плитки набирается своей клавиатурой', typed, { value: 'Кот', open: true });
  await tap('«Добавить» дважды: плитка одна', '#tileForm .submit', ['', 3, 1]);
  const cases = ZAKAT.length + ACCOUNTS.length + TRIPS.length + ZPAY.length + GETS.length + LEFTS.length + SETS.length + SECTS.length + FIRST.length + LIMITS.length + UPDS.length + MOVES.length + DUES.length + EVERY.length + YEARS.length + ZSOONS.length + VEILS.length + CATMAX.length + FROMS.length + GUARD.length + QUICK.length, total = Object.keys(EXPECT).length + cases + KEYS.length + 2 + 6;
  if(parts>1){
    console.log("Partition",part+1,"/",parts,"cases",ran,"of",atCase,"plus base and touch checks");
    if(!ran||atCase!==cases)throw Error('Case count mismatch');
    if(errs.length)console.error(errs);
    if(bad.length||errs.length)process.exitCode=1;
    ws.close();return;
  }
  if (errs.length) console.log('Ошибки на странице:\n' + errs.join('\n'));
  console.log(bad.length ? `\nНе сошлось: ${bad.length} из ${total}` : errs.length ? '\nСуммы сошлись, но на странице ошибки'
    : `\nВсё сошлось (сумм: ${Object.keys(EXPECT).length}, случаев закята и долгов: ${ZAKAT.length}, счетов и переводов: ${ACCOUNTS.length}, отчётов командировки: ${TRIPS.length}, оплаты и пересчёта закята: ${ZPAY.length}, «+ Получено»: ${GETS.length}, остатка командировки: ${LEFTS.length}, настроек счетов: ${SETS.length}, разделов: ${SECTS.length}, первого запуска: ${FIRST.length}, лимита по месяцам: ${LIMITS.length}, копии перед обновлением: ${UPDS.length}, файла со старого адреса: ${MOVES.length}, срока возврата долга: ${DUES.length}, повторяющихся платежей: ${EVERY.length}, года и таблиц: ${YEARS.length}, срока закята заранее и «Не знаю дату»: ${ZSOONS.length}, скрытых сумм и выбора лимита: ${VEILS.length}, кода и пароля: ${GUARD.length}, своего лимита у категории: ${CATMAX.length}, с каких доходов откладывать: ${FROMS.length}, проверок клавиатур: ${KEYS.length + 2}, одного счёта и своей плитки: ${QUICK.length}, двойных нажатий на новой записи: 6)`);
  if (bad.length || errs.length) process.exitCode = 1;
  ws.close();
})().catch(e => { console.error('ОШИБКА: ' + e.message); process.exitCode = 1; }).finally(async () => {
  try { chrome.kill(); } catch { }
  srv.close(); await sleep(500); try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch { }
});
