// 历史排盘 / 历史合盘：手动点按钮才记下（不自动保存），最多 5 条、恢复输入与刷新保留
import { launch, sleep } from './lib.mjs';

export async function run(report) {
  const page = await launch();
  const { ev } = page;
  try {
    await ev(`localStorage.clear()`);
    await page.reload();

    const single = `(()=>{const f=document.getElementById('histFold'),b=document.getElementById('histSave');return {foldHidden:f.hidden,foldOpen:f.open,btnText:b.textContent,btnDisabled:b.disabled,btnOn:b.classList.contains('on'),meta:document.getElementById('histMeta').textContent,rows:[...document.querySelectorAll('#histList .hist-row[data-hi]')].map(x=>({t:x.textContent.replace(/\\s+/g,' ').trim(),on:x.classList.contains('on')})),saved:JSON.parse(localStorage.getItem('bazi_history_v1')||'[]').length};})()`;
    const match = `(()=>{const f=document.getElementById('mHistFold'),b=document.getElementById('mHistSave');return {foldHidden:f.hidden,foldOpen:f.open,btnText:b.textContent,btnDisabled:b.disabled,btnOn:b.classList.contains('on'),meta:document.getElementById('mHistMeta').textContent,rows:[...document.querySelectorAll('#mHistList .hist-row[data-hi]')].map(x=>({t:x.textContent.replace(/\\s+/g,' ').trim(),on:x.classList.contains('on')})),saved:JSON.parse(localStorage.getItem('bazi_match_history_v1')||'[]').length};})()`;
    const setBirth = `(d,t)=>{document.querySelector('#chartModeTabs .seg-b[data-mode="birth"]').click();document.getElementById('birthDate').value=d;document.getElementById('birthTime').value=t;document.getElementById('birthTime').dispatchEvent(new Event('change',{bubbles:true}));}`;

    // A. 初始状态
    let s = await ev(single);
    report.ok('初始：历史排盘折叠隐藏，按钮可点', s.foldHidden && !s.btnDisabled && s.btnText === '＋ 记下这次排盘' && s.rows.length === 0, s);
    s = await ev(match);
    report.ok('初始：历史合盘折叠隐藏，按钮可点', s.foldHidden && !s.btnDisabled && s.btnText === '＋ 记下这次合盘' && s.rows.length === 0, s);

    // B. 只改输入不点按钮 -> 不记录
    await ev(`(()=>{const f=${setBirth};f('1990-05-05','12:00');})()`);
    await sleep(1100);
    s = await ev(single);
    report.ok('改输入等 1.1 秒：不自动写入', s.saved === 0 && s.foldHidden && !s.btnDisabled, s);
    await ev(`(()=>{const f=${setBirth};f('1990-05-05','12:30');})()`);
    await sleep(300);
    s = await ev(single);
    report.ok('连续调节仍不写入', s.saved === 0 && s.foldHidden, s);

    // C. 点按钮记下
    await ev(`document.getElementById('histSave').click()`);
    await sleep(150);
    s = await ev(single);
    report.ok('点记下：写入 1 条、高亮、按钮变已记下并置灰', s.saved === 1 && s.rows.length === 1 && s.rows[0].on && s.btnDisabled && s.btnOn && s.btnText === '✓ 已记下' && !s.foldHidden && s.meta === '1 条', s);
    report.ok('记录行含四柱、性别与日期时间', s.rows[0].t.includes('1990-05-05 12:30') && s.rows[0].t.includes('男'), s.rows[0].t);

    // 改输入后按钮恢复、旧行取消高亮、不自动保存
    await ev(`(()=>{const f=${setBirth};f('1995-08-08','08:00');})()`);
    await sleep(250);
    s = await ev(single);
    report.ok('改输入后按钮恢复可点、旧记录取消高亮、仍 1 条', s.saved === 1 && !s.btnDisabled && !s.rows[0].on, s);
    await sleep(900);
    s = await ev(single);
    report.ok('停留 0.9 秒仍不自动保存', s.saved === 1 && s.rows.length === 1, s);
    await ev(`document.getElementById('histSave').click()`);
    await sleep(120);
    s = await ev(single);
    report.ok('第二次记下：共 2 条、最新在顶部', s.saved === 2 && s.rows.length === 2 && s.rows[0].on && s.rows[0].t.includes('1995-08-08'), s);

    // 当前盘与已有历史相同时：按钮显示已记下，点击不重复写入
    await ev(`(()=>{const f=${setBirth};f('1990-05-05','12:30');})()`);
    await sleep(200);
    await ev(`document.getElementById('histSave').click()`);
    await sleep(120);
    s = await ev(single);
    report.ok('当前盘与某条历史相同：高亮该条、按钮已记下、不新增', s.saved === 2 && s.rows.length === 2 && s.btnDisabled && s.btnOn && s.btnText === '✓ 已记下' && s.rows.some(r => r.on && r.t.includes('1990-05-05 12:30')), s);
    await ev(`document.getElementById('histSave').click()`);
    await sleep(120);
    s = await ev(single);
    report.ok('已记下时再点按钮：无操作、不重复', s.saved === 2 && s.rows.length === 2 && s.btnDisabled, s);

    // 存满 5 条封顶
    for (const [d, t] of [['2001-04-17', '15:10'], ['2002-02-24', '20:30'], ['1984-06-15', '10:00']]) {
      await ev(`(()=>{const f=${setBirth};f('${d}','${t}');})()`);
      await sleep(120);
      await ev(`document.getElementById('histSave').click()`);
      await sleep(100);
    }
    s = await ev(single);
    report.ok('存满 5 条封顶', s.saved === 5 && s.rows.length === 5 && s.meta === '5 条', s);

    // 点历史行恢复输入并高亮（不改列表顺序）
    await ev(`(()=>{const rows=[...document.querySelectorAll('#histList .hist-row[data-hi]')];const r=rows.find(x=>x.textContent.includes('2002-02-24'));r.click();})()`);
    await sleep(250);
    s = await ev(`(()=>{const on=document.querySelector('#histList .hist-row.on');return {date:document.getElementById('birthDate').value,time:document.getElementById('birthTime').value,gender:state.gender,onTxt:on&&on.textContent.replace(/\\s+/g,' ').trim(),btnOn:document.getElementById('histSave').classList.contains('on'),saved:JSON.parse(localStorage.getItem('bazi_history_v1')||'[]').length};})()`);
    report.ok('点击历史行恢复公历输入、性别并高亮', s.date === '2002-02-24' && s.time === '20:30' && s.gender === 'male' && s.onTxt.includes('2002-02-24 20:30') && s.btnOn && s.saved === 5, s);

    // 未保存的改动在 pagehide 时不补写
    await ev(`(()=>{document.getElementById('birthDate').value='1977-07-07';document.getElementById('birthTime').value='07:07';window.dispatchEvent(new Event('pagehide'));})()`);
    await sleep(120);
    const ph = await ev(`(()=>{const a=JSON.parse(localStorage.getItem('bazi_history_v1')||'[]');return {len:a.length,has:a.some(x=>x.date==='1977-07-07'),top:a[0]&&a[0].date};})()`);
    report.ok('pagehide 不补写未保存的改动', ph.len === 5 && !ph.has, ph);

    // 四柱模式：记下、恢复、保留反推年份
    await ev(`(()=>{document.querySelector('#chartModeTabs .seg-b[data-mode="pillars"]').click();const want=pillarsFromCivil(1988,3,3,3,0).map(p=>p.gan+p.zhi);want.forEach((v,i)=>document.getElementById('p'+i).value=v);document.getElementById('p3').dispatchEvent(new Event('change',{bubbles:true}));})()`);
    await sleep(250);
    s = await ev(`({btn:document.getElementById('histSave').textContent,dis:document.getElementById('histSave').disabled,saved:JSON.parse(localStorage.getItem('bazi_history_v1')||'[]').length})`);
    report.ok('四柱模式改输入后按钮可点、不自动写', s.btn === '＋ 记下这次排盘' && !s.dis && s.saved === 5, s);
    await ev(`document.getElementById('histSave').click()`);
    await sleep(150);
    s = await ev(`(()=>{const a=JSON.parse(localStorage.getItem('bazi_history_v1')||'[]');return {len:a.length,mode:a[0].mode,date:a[0].date,time:a[0].time};})()`);
    report.ok('四柱记录保存为反推日期 1988-03-03 04:00', s.len === 5 && s.mode === 'pillars' && s.date === '1988-03-03' && s.time === '04:00', s);

    // 公历模式：真太阳时开，保存后恢复
    await ev(`(()=>{document.querySelector('#chartModeTabs .seg-b[data-mode="birth"]').click();document.getElementById('birthDate').value='2003-02-09';document.getElementById('birthTime').value='00:00';document.getElementById('birthTime').dispatchEvent(new Event('change',{bubbles:true}));document.getElementById('birthSolar').checked=true;document.getElementById('birthProv').value='甘肃省';document.getElementById('birthProv').dispatchEvent(new Event('change',{bubbles:true}));})()`);
    await sleep(300);
    const solarBefore = await ev(`({bar:document.getElementById('timebar').textContent})`);
    await ev(`document.getElementById('histSave').click()`);
    await sleep(150);
    // 恢复四柱记录
    await ev(`(()=>{const rows=[...document.querySelectorAll('#histList .hist-row[data-hi]')];rows[1].click();})()`);
    await sleep(250);
    const rp = await ev(`({mode:document.querySelector('#chartModeTabs .seg-b.on').dataset.mode,date:document.getElementById('birthDate').value,time:document.getElementById('birthTime').value,ps:state.ps.map(x=>x.gan+x.zhi).join(' '),fp:document.getElementById('formPillars').style.display,fb:document.getElementById('formBirth').style.display,solar:document.getElementById('birthSolar').checked,bar:document.getElementById('timebar').textContent})`);
    report.ok('恢复四柱记录：切回四柱模式、按原年份反推', rp.mode === 'pillars' && rp.date === '1988-03-03' && rp.time === '04:00' && rp.ps === '戊辰 甲寅 丁巳 壬寅' && rp.fp === 'grid' && rp.fb === 'none' && !rp.solar && rp.bar.startsWith('四柱反推'), rp);
    // 恢复真太阳时记录
    await ev(`(()=>{const rows=[...document.querySelectorAll('#histList .hist-row[data-hi]')];rows[0].click();})()`);
    await sleep(250);
    const rs = await ev(`({mode:document.querySelector('#chartModeTabs .seg-b.on').dataset.mode,date:document.getElementById('birthDate').value,time:document.getElementById('birthTime').value,ps:state.ps.map(x=>x.gan+x.zhi).join(' '),prov:document.getElementById('birthProv').value,city:document.getElementById('birthCity').value,solar:document.getElementById('birthSolar').checked,pickOff:document.getElementById('birthSolarPick').classList.contains('off'),bar:document.getElementById('timebar').textContent})`);
    report.ok('恢复公历真太阳时记录：省市、勾选、四柱与时间栏一致', rs.mode === 'birth' && rs.date === '2003-02-09' && rs.time === '00:00' && rs.ps === '癸未 甲寅 壬子 辛亥' && rs.prov === '甘肃省' && rs.city === '兰州市' && rs.solar && !rs.pickOff && rs.bar === solarBefore.bar, { rs, solarBefore });

    // 合盘：初始不保存、点按钮保存（四柱模式）
    await ev(`document.querySelector('.ov-btn[data-view="match"]').click()`);
    await sleep(200);
    await ev(`(()=>{const a=document.getElementById('mAp0');a.value='庚午';a.dispatchEvent(new Event('input',{bubbles:true}));a.dispatchEvent(new Event('change',{bubbles:true}));})()`);
    await sleep(1100);
    let m = await ev(match);
    report.ok('合盘改输入等 1.1 秒：不自动保存', m.saved === 0 && m.foldHidden && !m.btnDisabled, m);
    await ev(`document.getElementById('mHistSave').click()`);
    await sleep(150);
    m = await ev(match);
    report.ok('合盘点记下：写入 1 条，行含甲乙与日期', m.saved === 1 && m.rows.length === 1 && m.rows[0].on && m.btnDisabled && m.btnOn && m.btnText === '✓ 已记下' && m.meta === '1 条' && !m.foldHidden && m.rows[0].t.includes('甲') && m.rows[0].t.includes('乙') && /[0-9]{4}-[0-9]{2}-[0-9]{2}/.test(m.rows[0].t), m);

    // 合盘切公历模式 + 真太阳时，保存
    await ev(`(()=>{
      document.querySelector('#matchModeTabs .seg-b[data-mmode="birth"]').click();
      document.getElementById('mADate').value='1991-03-03';document.getElementById('mATime').value='09:15';
      document.getElementById('mBDate').value='1992-04-04';document.getElementById('mBTime').value='21:45';
      document.getElementById('mASolar').checked=true;document.getElementById('mBSolar').checked=true;
      const bp=document.getElementById('mBProv');bp.value='甘肃省';bp.dispatchEvent(new Event('change',{bubbles:true}));
      document.getElementById('mATime').dispatchEvent(new Event('change',{bubbles:true}));
    })()`);
    await sleep(300);
    await ev(`document.getElementById('mHistSave').click()`);
    await sleep(150);
    m = await ev(match);
    report.ok('合盘保存公历真太阳时记录：2 条', m.saved === 2 && m.rows.length === 2 && m.rows[0].on && m.rows[0].t.includes('1991-03-03 09:15') && m.rows[0].t.includes('1992-04-04 21:45'), m);

    // 改输入后按钮恢复、不自动保存
    await ev(`(()=>{document.getElementById('mBTime').value='22:00';document.getElementById('mBTime').dispatchEvent(new Event('change',{bubbles:true}));})()`);
    await sleep(1000);
    m = await ev(match);
    report.ok('合盘改输入后不自动保存、按钮恢复、旧行取消高亮', m.saved === 2 && !m.btnDisabled && !m.rows[0].on, m);

    // 恢复四柱合盘记录
    await ev(`(()=>{const rows=[...document.querySelectorAll('#mHistList .hist-row[data-hi]')];rows[1].click();})()`);
    await sleep(300);
    m = await ev(`(()=>{const m=${match};return Object.assign(m,{mode:matchState.mode,mAp0:document.getElementById('mAp0').value,fp:document.getElementById('matchFormPillars').style.display,fb:document.getElementById('matchFormBirth').style.display,derived:document.getElementById('matchDerived').textContent.replace(/\\s+/g,' ').trim()});})()`);
    report.ok('恢复四柱合盘记录', m.mode === 'pillars' && m.mAp0 === '庚午' && m.fp === 'grid' && m.fb === 'none' && m.btnOn && m.rows[1].on && m.saved === 2 && m.derived.includes('甲 庚午'), m);

    // 恢复公历合盘记录（含真太阳时省市）
    await ev(`(()=>{const rows=[...document.querySelectorAll('#mHistList .hist-row[data-hi]')];rows[0].click();})()`);
    await sleep(300);
    m = await ev(`(()=>{
      const m=${match};
      return Object.assign(m,{mode:matchState.mode,aDate:document.getElementById('mADate').value,aTime:document.getElementById('mATime').value,bDate:document.getElementById('mBDate').value,bTime:document.getElementById('mBTime').value,aSolar:document.getElementById('mASolar').checked,bSolar:document.getElementById('mBSolar').checked,bProv:document.getElementById('mBProv').value,fb:document.getElementById('matchFormBirth').style.display,dateBtn:document.getElementById('mADate').nextElementSibling.textContent,derived:document.getElementById('matchDerived').textContent.replace(/\\s+/g,' ').trim()});
    })()`);
    report.ok('恢复公历合盘记录（真太阳时、省市、日期按钮）', m.mode === 'birth' && m.aDate === '1991-03-03' && m.aTime === '09:15' && m.bDate === '1992-04-04' && m.bTime === '21:45' && m.aSolar && m.bSolar && m.bProv === '甘肃省' && m.fb === 'grid' && m.dateBtn.includes('1991年03月03日') && m.saved === 2 && m.btnOn && m.derived.includes('真太阳已校准'), m);

    // 合盘输入不完整：按钮置灰
    await ev(`(()=>{document.querySelector('#matchModeTabs .seg-b[data-mmode="pillars"]').click();const el=document.getElementById('mAp0');el.value='';el.dispatchEvent(new Event('change',{bubbles:true}));})()`);
    await sleep(200);
    m = await ev(`({btn:document.getElementById('mHistSave').textContent,dis:document.getElementById('mHistSave').disabled})`);
    report.ok('合盘输入不完整时保存按钮置灰', m.dis && m.btn === '＋ 记下这次合盘', m);
    // 恢复可保存状态：点历史行还原
    await ev(`(()=>{const rows=[...document.querySelectorAll('#mHistList .hist-row[data-hi]')];rows[1].click();})()`);
    await sleep(200);

    // 合盘「互换」后按钮回到可保存态
    await ev(`document.getElementById('matchSwap').click()`);
    await sleep(250);
    m = await ev(`({btn:document.getElementById('mHistSave').textContent,dis:document.getElementById('mHistSave').disabled,on:!!document.querySelector('#mHistList .hist-row.on')})`);
    report.ok('合盘互换后按钮恢复可点、无高亮', m.btn === '＋ 记下这次合盘' && !m.dis && !m.on, m);

    // 合盘封顶 5 条 + 单人历史不受影响
    for (const [d1, d2] of [['1980-01-01', '1981-01-01'], ['1982-02-02', '1983-02-02'], ['1984-03-03', '1985-03-03'], ['1986-04-04', '1987-04-04']]) {
      await ev(`(()=>{document.querySelector('#matchModeTabs .seg-b[data-mmode="birth"]').click();document.getElementById('mADate').value='${d1}';document.getElementById('mBDate').value='${d2}';document.getElementById('mADate').dispatchEvent(new Event('change',{bubbles:true}));document.getElementById('mBDate').dispatchEvent(new Event('change',{bubbles:true}));})()`);
      await sleep(120);
      await ev(`document.getElementById('mHistSave').click()`);
      await sleep(100);
    }
    m = await ev(match);
    report.ok('历史合盘封顶 5 条', m.saved === 5 && m.rows.length === 5 && m.meta === '5 条', m);
    const s2 = await ev(`JSON.parse(localStorage.getItem('bazi_history_v1')||'[]').map(x=>x.date)`);
    report.ok('合盘保存不影响单人历史', s2.length === 5 && !s2.includes('1980-01-01'), s2);

    // 刷新后两类历史仍保留、折叠条默认收起
    await page.reload();
    const after = await ev(`({
      single:JSON.parse(localStorage.getItem('bazi_history_v1')||'[]').length,
      match:JSON.parse(localStorage.getItem('bazi_match_history_v1')||'[]').length,
      mFoldOpen:document.getElementById('mHistFold').open,
      sFoldOpen:document.getElementById('histFold').open,
      mRows:document.querySelectorAll('#mHistList .hist-row[data-hi]').length,
      mBtn:document.getElementById('mHistSave').textContent
    })`);
    report.ok('刷新后两类历史各 5 条、折叠条保持收起', after.single === 5 && after.match === 5 && !after.mFoldOpen && !after.sFoldOpen && after.mRows === 5, after);

    report.ok('全程无 JS 异常', page.errors.length === 0, page.errors.slice(0, 3));
  } finally {
    await page.close();
  }
}
