// Regression tests for evidence boundaries, missing values and all retained pages.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const snapshot=JSON.parse(fs.readFileSync('dashboard-data.json','utf8'));
const html=fs.readFileSync('public/index.html','utf8');
const js=[...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)].find(m=>!m[1].includes('application/json'))[2];
const elements=new Map();
function element(id){if(!elements.has(id))elements.set(id,{textContent:id==='seed-data'?JSON.stringify(snapshot):'',innerHTML:'',classList:{add(){},remove(){}},addEventListener(){}});return elements.get(id)}
const context=vm.createContext({console,document:{getElementById:element,querySelectorAll:()=>[],addEventListener(){}},localStorage:{getItem:()=>null},window:{scrollTo(){}}});
const expose='globalThis.testApi={creditRows,creditStatus,creditRule,creditTrend,riskOverview,nf,link,setData:v=>data=v,pages:[pageOverview,pageDemand,pageMonetization,pageFinancing,pageCapex,pageHardware,pageCapacity,pageProjects,pageLogic,pageAudit,pageSources]};';
vm.runInContext(js.replace(/\}\)\(\);\s*$/,expose+'})();'),context);
const a=context.testApi,quotes=a.creditRows();
assert.equal(quotes.length,9);assert.equal(Object.keys(snapshot.sheets).length,19);
assert.deepEqual(Array.from(quotes,r=>a.creditStatus(r)),['red','red','yellow','green','yellow','green','green','miss','miss']);
const oracle=Array.from(quotes.find(r=>r[0]==='ORCL'));
for(const v of [null,undefined,'',NaN]){const r=[...oracle];r[1]=v;assert.equal(a.creditStatus(r),'miss');assert.equal(a.nf(v),'—')}
for(const [v,w,expected] of [[99,24,'green'],[100,0,'yellow'],[200,0,'red'],[99,25,'yellow'],[99,null,'miss']]){const r=[...oracle];r[1]=v;r[4]=w;assert.equal(a.creditStatus(r),expected)}
const unknown=[...oracle];unknown[0]='NEW';assert.equal(a.creditStatus(unknown),'miss');
const noDate=[...oracle];noDate[2]=null;assert.equal(a.creditStatus(noDate),'miss');
const trend=a.creditTrend(quotes);assert.equal((trend.match(/<circle/g)||[]).length,1);assert(!trend.includes('<polyline'));assert(trend.includes('27 日未取得'));
assert(!a.riskOverview().includes('1334 bp')); // ICE is a separate series.
assert(!a.riskOverview().includes('US HY OAS'));
assert.equal((a.link('https://example.com/a ; https://example.com/b').match(/<a /g)||[]).length,2);
for(const page of a.pages){const body=page();assert(body.length>100);assert(!/NaN|undefined/.test(body),page.name)}
const missing=JSON.parse(JSON.stringify(snapshot));missing.sheets['16_融資與信用鏈']=[];a.setData(missing);assert.equal(a.creditRows().length,0);assert(a.riskOverview().includes('未取得可比較'));
console.log('Risk regressions passed: 19 sheets, 11 pages, threshold boundaries, missing values, source separation, sparse daily data.');
