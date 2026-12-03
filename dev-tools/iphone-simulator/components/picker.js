// Alt+клик по элементу в телефоне: элемент подсвечивается, его описание уходит на сервер (POST /__sim/pick),
// а тот пишет файл, который читает Claude. Работает в любом браузере, в том числе во встроенном в VS Code.
// Приложение не меняется: обработчик ставится только в открытую копию страницы.
const STYLES = ['display', 'position', 'width', 'height', 'margin', 'padding', 'font-family', 'font-size', 'font-weight',
  'line-height', 'letter-spacing', 'text-transform', 'color', 'background-color', 'border', 'border-radius', 'gap',
  'align-items', 'justify-content', 'grid-template-columns', 'overflow', 'white-space', 'text-overflow', 'opacity', 'z-index'];

const short = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + [...el.classList].map(c => '.' + c).join('');

function describe(el) {
  const win = el.ownerDocument.defaultView, css = win.getComputedStyle(el), box = el.getBoundingClientRect();
  const path = [];
  for (let node = el; node && node.nodeType === 1 && node.tagName !== 'HTML'; node = node.parentElement) path.unshift(short(node));
  const html = el.outerHTML;
  return {
    url: win.location.href,
    selector: path.join(' > '),
    element: short(el),
    text: (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 300),
    box: { x: Math.round(box.x), y: Math.round(box.y), width: Math.round(box.width), height: Math.round(box.height) },
    viewport: { width: win.innerWidth, height: win.innerHeight },
    theme: el.ownerDocument.documentElement.getAttribute('data-theme') || '',
    styles: Object.fromEntries(STYLES.map(name => [name, css.getPropertyValue(name)])),
    html: html.length > 4000 ? html.slice(0, 4000) + ' …(обрезано)' : html,
  };
}

function flash(el, ok) {
  const doc = el.ownerDocument, box = el.getBoundingClientRect(), mark = doc.createElement('div');
  mark.dataset.iphoneSimulator = 'pick';
  mark.style.cssText = `position:fixed;left:${box.x}px;top:${box.y}px;width:${box.width}px;height:${box.height}px;`
    + `outline:2px solid ${ok ? '#3ddc84' : '#ff453a'};outline-offset:1px;background:${ok ? '#3ddc8433' : '#ff453a33'};`
    + 'pointer-events:none;z-index:2147483647;border-radius:4px;transition:opacity .4s';
  doc.body.append(mark);
  setTimeout(() => { mark.style.opacity = '0'; setTimeout(() => mark.remove(), 450); }, 1200);
}

// вызывать после каждой загрузки страницы в рамке
export function attachPicker(doc) {
  if (!doc || doc.__iphoneSimulatorPicker) return;
  doc.__iphoneSimulatorPicker = true;
  // нажатие с Alt не должно запускать отклик кнопок приложения
  const swallow = event => { if (event.altKey) { event.preventDefault(); event.stopImmediatePropagation(); } };
  for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup']) doc.addEventListener(type, swallow, true);
  doc.addEventListener('click', event => {
    if (!event.altKey || !(event.target instanceof doc.defaultView.Element)) return;
    // клик выбирает, а не нажимает: приложение его не получает
    event.preventDefault();
    event.stopImmediatePropagation();
    const el = event.target;
    fetch('/__sim/pick', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(describe(el)) })
      .then(response => flash(el, response.ok), () => flash(el, false));
  }, true);
}
