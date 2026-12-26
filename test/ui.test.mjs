// 多视口响应式：无横向溢出、趋势折叠状态、十年卡布局、术语点击直达
import { launch, sleep } from './lib.mjs';

const WIDTHS = [320, 360, 390, 768, 1024, 1280];

export async function run(report) {
  const page = await launch();
  const { ev } = page;
  try {
    await ev(`localStorage.clear()`);
    await page.reload();

    for (const w of WIDTHS) {
      await page.setViewport(w, 900, w < 600);
      await page.reload(1500);
      await ev(`document.querySelector('.ov-btn[data-view="chart"]').click()`);
      await sleep(200);
      const r = await ev(`(()=>{
        const y=document.getElementById('years'),tf=document.getElementById('trendFold'),card=document.getElementById('luckCard');
        const first=document.querySelector('#timeline .dy');if(first)first.click();
        const on1=document.querySelector('#years .ly.on');
        const tl3=document.querySelectorAll('#timeline .dy')[2];if(tl3)tl3.click();
        const after=document.querySelector('#years .ly.on');
        const cr=card.getBoundingClientRect();
        const over=[...document.querySelectorAll('#luckCard *')].filter(e=>{const b=e.getBoundingClientRect();return b.width>0&&(b.right>window.innerWidth+1||b.left<-1)&&!e.closest('.timeline,#years,.trend-wrap');}).slice(0,3).map(e=>e.className||e.id||e.tagName);
        return {w:${w},overflow:document.documentElement.scrollWidth>window.innerWidth,sw:document.documentElement.scrollWidth,iw:window.innerWidth,fold:tf.open,yearsDisplay:getComputedStyle(y).display,onAfterClick:after&&after.dataset.y,year:state.year,tlCards:document.querySelectorAll('#timeline .dy').length,yearCards:document.querySelectorAll('#years .ly').length,cardH:Math.round(cr.height),strayOverflow:over,active:document.activeElement.tagName};
      })()`);
      const foldExpected = w > 760;
      const dispExpected = w <= 760 ? 'flex' : 'grid';
      report.ok(`宽 ${w}：桌面/手机排盘无溢出、折叠与布局正确`, !r.overflow && r.fold === foldExpected && r.yearsDisplay === dispExpected && r.onAfterClick === String(r.year) && r.tlCards >= 8 && r.yearCards === 10 && r.strayOverflow.length === 0, r);

      await ev(`document.querySelector('.ov-btn[data-view="match"]').click()`);
      await sleep(250);
      const mm = await ev(`(()=>{const txt=[document.getElementById('matchDerived').textContent,document.getElementById('matchOverview').textContent,document.getElementById('matchElements').textContent].join(' ');return {overflow:document.documentElement.scrollWidth>window.innerWidth,sw:document.documentElement.scrollWidth,bad:/undefined|NaN/.test(txt),derived:document.getElementById('matchDerived').textContent.trim().length>0,rows:document.querySelectorAll('#matchPairs .cell').length};})()`);
      report.ok(`宽 ${w}：合盘无溢出、无 undefined/NaN、16 格交叉`, !mm.overflow && !mm.bad && mm.derived && mm.rows === 16, mm);
    }

    // 术语点击直达（手机 390：抽屉打开、词条高亮、不聚焦输入框；无横向溢出）
    await page.setViewport(390, 844, true);
    await page.reload(1500);
    await ev(`document.querySelector('.ov-btn[data-view="chart"]').click()`);
    await sleep(200);
    const term = await ev(`(()=>new Promise(r=>{
      const links=[...document.querySelectorAll('#detail .term-link')];
      const t=links.find(x=>x.dataset.term==='正财')||links[0];
      if(!t)return r({noLink:true});
      t.scrollIntoView({block:'center'});t.click();
      setTimeout(()=>{
        const g=document.getElementById('glos'),body=document.getElementById('glosBody'),fl=body.querySelector('.g-flash');
        const br=fl?fl.getBoundingClientRect():null,wr=body.getBoundingClientRect();
        r({term:t.dataset.term,open:g.classList.contains('on'),flash:!!fl,inView:!!br&&br.top>=wr.top-4&&br.top<wr.bottom-40,active:document.activeElement.tagName,overflow:document.documentElement.scrollWidth>window.innerWidth,search:document.getElementById('glosSearch').value});
      },450);
    }))()`);
    report.ok('手机 390 点术语：抽屉打开、词条高亮在可视区、不聚焦输入框、无溢出', term.open && term.flash && term.inView && term.active !== 'INPUT' && term.active !== 'TEXTAREA' && !term.overflow, term);

    report.ok('全程无 JS 异常', page.errors.length === 0, page.errors.slice(0, 3));
  } finally {
    await page.close();
  }
}
