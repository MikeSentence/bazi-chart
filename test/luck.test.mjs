// 大运 · 流年联动、趋势点选、栏目构建与文案完整性
import { launch, sleep } from './lib.mjs';

const CASES = [
  ['male', '2003-02-09', '06:50'],
  ['female', '1996-11-03', '23:40'],
  ['male', '1988-05-17', '01:20'],
];

export async function run(report) {
  const page = await launch();
  const { ev, send } = page;
  try {
    await ev(`localStorage.clear()`);
    await page.reload();

    let totalChecked = 0;
    const bad = [];
    for (const [g, d, t] of CASES) {
      await ev(`(()=>{
        document.querySelector('#chartModeTabs .seg-b[data-mode="birth"]').click();
        document.querySelector('#chartGender .seg-b[data-g="${g}"]').click();
        document.getElementById('birthDate').value='${d}';
        document.getElementById('birthTime').value='${t}';
        document.getElementById('birthTime').dispatchEvent(new Event('change',{bubbles:true}));
      })()`);
      await sleep(350);

      const res = await ev(`(()=>{
        const out=[];const N=state.dy.list.length;
        for(let i=0;i<N;i++){
          document.querySelectorAll('#timeline .dy')[i].click();
          const yr=state.year,sel=state.sel,d=state.dy.list[sel];
          const dname=d.pillar.gan+d.pillar.zhi;
          const grid=[...document.querySelectorAll('#years .ly')].map(x=>x.dataset.y);
          const on=document.querySelector('#years .ly.on');
          const tl=document.querySelector('#timeline .dy.on');
          const tag=[...document.querySelectorAll('#detail h3 .tag')].slice(-1)[0].textContent;
          const dot=document.querySelector('#trend svg circle[r="5"]');
          const focus=document.getElementById('focusLabel').textContent;
          const df=document.getElementById('dayunFocus').textContent;
          const a=civilFromJD(d.start).y;
          const ok=sel===i && yr>=a && yr<=a+9 && grid.length===10 && grid[0]===String(a) && grid[9]===String(a+9)
            && on && on.dataset.y===String(yr) && tl && tl.textContent.replace(/\\s+/g,' ').startsWith(dname)
            && tag===dname+' 运' && dot && dot.getAttribute('data-y')===String(yr)
            && focus.startsWith(dname+'运 · '+yr+' 年') && df.includes(dname) && df.includes(a+'–'+(a+9));
          if(!ok)out.push({i,yr,sel,dname,on:on&&on.dataset.y,tag,dot:dot&&dot.getAttribute('data-y'),focus,tl:tl&&tl.textContent.replace(/\\s+/g,' ').slice(0,24),df:df.slice(0,26)});
          // year card pick
          const cards=[...document.querySelectorAll('#years .ly')];
          const pick=cards[(i*3+2)%cards.length];pick.click();
          const y2=state.year,on2=document.querySelector('#years .ly.on'),dot2=document.querySelector('#trend svg circle[r="5"]');
          if(!on2||on2.dataset.y!==String(y2)||!dot2||dot2.getAttribute('data-y')!==String(y2))out.push({card:y2,on:on2&&on2.dataset.y,dot:dot2&&dot2.getAttribute('data-y')});
        }
        return {N,out,txt:[document.getElementById('detail').textContent,document.getElementById('dayunMeta').textContent,document.getElementById('specialBox').textContent].join(' ')};
      })()`);
      totalChecked += res.N * 2;
      if (res.out.length) bad.push({ g, d, t, out: res.out.slice(0, 3) });
      const hasBadTxt = /undefined|NaN/.test(res.txt);
      if (hasBadTxt) bad.push({ g, d, t, txtBad: true });
      report.ok(`大运 / 年份卡六处联动（${g} ${d} ${t}，${res.N} 步）`, res.out.length === 0 && !hasBadTxt, res.out.slice(0, 2));
    }
    report.ok(`大运联动共校验 ${totalChecked} 次点击状态`, bad.length === 0, bad.slice(0, 2));

    // 13 个栏目构建：不抛异常、不出现 undefined / NaN、内容足够长
    const topics = await ev(`(()=>{
      const bad=[];
      for(const t of TOPICS){
        try{
          topic=t;const h=TOPIC_BUILDERS[t]();
          if(!h||h.length<80)bad.push(t+': 过短('+(h?h.length:0)+')');
          else if(/undefined|NaN/.test(h))bad.push(t+': undefined/NaN');
        }catch(e){bad.push(t+': '+e.message);}
      }
      return {n:TOPICS.length,bad};
    })()`);
    report.ok(`13 个栏目构建无异常、无 undefined/NaN（${topics.n} 栏）`, topics.n === 13 && topics.bad.length === 0, topics);

    // 真实鼠标点趋势图 2046 节点
    await ev(`document.querySelector('#chartModeTabs .seg-b[data-mode="birth"]').click();document.getElementById('birthDate').value='2003-02-09';document.getElementById('birthTime').value='06:50';document.getElementById('birthTime').dispatchEvent(new Event('change',{bubbles:true}));`);
    await sleep(250);
    await page.setViewport(1280, 1000);
    await page.reload();
    await sleep(400);
    await ev(`document.querySelector('#trend svg circle[data-y="2046"]').scrollIntoView({inline:'center',block:'center'})`);
    await sleep(250);
    const pt = await ev(`(()=>{const c=document.querySelector('#trend svg circle[data-y="2046"]');const r=c.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()`);
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pt.x, y: pt.y });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pt.x, y: pt.y, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pt.x, y: pt.y, button: 'left', clickCount: 1 });
    await sleep(300);
    const click = await ev(`(()=>{const d=state.dy.list[state.sel],dname=d.pillar.gan+d.pillar.zhi;const on=document.querySelector('#years .ly.on');const dot=document.querySelector('#trend svg circle[r="5"]');const tl=document.querySelector('#timeline .dy.on');const tag=[...document.querySelectorAll('#detail h3 .tag')].slice(-1)[0].textContent;return {year:state.year,sel:state.sel,dname,dGrid:[...document.querySelectorAll('#years .ly')].map(x=>x.dataset.y).join(','),on:on&&on.dataset.y,dot:dot&&dot.getAttribute('data-y'),tl:tl&&tl.textContent.replace(/\\s+/g,' ').slice(0,12),tag,focus:document.getElementById('focusLabel').textContent};})()`);
    report.ok('真实鼠标点趋势 2046 节点六处同步', click.year === 2046 && click.dname === '己酉' && click.dGrid.startsWith('2044') && click.on === '2046' && click.dot === '2046' && click.tl.startsWith('己酉') && click.tag === '己酉 运' && click.focus === '己酉运 · 2046 年', click);

    report.ok('全程无 JS 异常', page.errors.length === 0, page.errors.slice(0, 3));
  } finally {
    await page.close();
  }
}
