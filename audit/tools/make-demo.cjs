// From the repository root: node audit/tools/make-demo.cjs
const fs=require('fs'),sample=require('./review.js')();
sample.settings.savingsGoal={acc:'piggy',name:'Поездка',target:35000,due:'2027-05-01'};
let html=fs.readFileSync('index.html','utf8').replace(/<link [^>]+>/g,'').replace("font-src 'self'","font-src 'self' data:").replace(/url\(fonts\/([\w.-]+)\)/g,(_,p)=>'url(data:font/woff2;base64,'+fs.readFileSync('fonts/'+p).toString('base64')+')');
// Omit the PWA installer, never read the live ledger and never persist a demo.
const start=html.lastIndexOf('<script>');
if(start<0||!html.slice(start).includes("navigator.serviceWorker.register"))throw Error('Check installer boundary');
html=html.slice(0,start)+'</body></html>';
html=html.replaceAll('localStorage','previewLocal').replaceAll('sessionStorage','previewSession').replace("navigator.storage?.persist?.()?.catch?.(()=>{})","void 0");
html=html.replace('<script>',()=>`<script>
function makeDemoStore(){const m=Object.create(null);for(const [k,v] of Object.entries({setItem:(k,v)=>m[k]=String(v),getItem:k=>m[k]??null,removeItem:k=>delete m[k]}))Object.defineProperty(m,k,{value:v});return m}
const previewLocal=makeDemoStore(),previewSession=makeDemoStore();
previewLocal.setItem("expenses-v1",${JSON.stringify(JSON.stringify(sample))});
previewLocal.setItem("rashody-theme","day");
(()=>{const D=Date,off=+new D(2026,11,23,12)-D.now();window.Date=class extends D{constructor(...a){a.length?super(...a):super(D.now()+off)}static now(){return D.now()+off}}})();
</script><script>`).replace('<main class="wrap">','<main class="wrap"><div style="font-size:13px;font-weight:500;color:var(--muted);text-align:center">Демо · 23 декабря · При перезагрузке всё сбросится</div>');
fs.mkdirSync('audit/preview',{recursive:true})

for(let s of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(s[1]);

fs.writeFileSync('audit/preview/finance-demo.html',html);
