// 公历 / 四柱输入双向同步 + 真太阳时切换不丢状态
import { launch, sleep } from './lib.mjs';

export async function run(report) {
  const page = await launch();
  const { ev } = page;
  try {
    await ev(`localStorage.clear()`);
    await page.reload();

    // 初始默认盘：四柱输入框已同步
    let r = await ev(`(()=>{const want=pillarsFromCivil(2003,2,9,6,50).map(p=>p.gan+p.zhi).join(' ');return {p:[0,1,2,3].map(i=>document.getElementById('p'+i).value).join(' '),want,date:document.getElementById('birthDate').value,time:document.getElementById('birthTime').value};})()`);
    report.ok('初始默认盘四柱框同步', r.p === r.want && r.date === '2003-02-09' && r.time === '06:50', r);

    // 改公历 -> 四柱框跟着变
    await ev(`(()=>{document.getElementById('birthDate').value='1990-05-05';document.getElementById('birthTime').value='12:00';document.getElementById('birthTime').dispatchEvent(new Event('change',{bubbles:true}));})()`);
    await sleep(180);
    r = await ev(`(()=>{const want=pillarsFromCivil(1990,5,5,12,0).map(p=>p.gan+p.zhi).join(' ');return {p:[0,1,2,3].map(i=>document.getElementById('p'+i).value).join(' '),want,ps:state.ps.map(x=>x.gan+x.zhi).join(' '),date:document.getElementById('birthDate').value,time:document.getElementById('birthTime').value,bar:document.getElementById('timebar').textContent};})()`);
    report.ok('改公历后四柱填成对应干支', r.p === r.want && r.ps === r.want && r.date === '1990-05-05' && r.time === '12:00' && r.bar.includes('1990-05-05 12:00'), r);

    // 切到四柱页签：只换视图，不重新计算
    const before = await ev(`({sig:state.ps.map(x=>x.gan+x.zhi).join(' ')+'|'+state.birth.y+'-'+state.birth.m+'-'+state.birth.d+' '+state.birth.h+':'+state.birth.min,bar:document.getElementById('timebar').textContent,time:document.getElementById('birthTime').value})`);
    await ev(`document.querySelector('#chartModeTabs .seg-b[data-mode="pillars"]').click()`);
    await sleep(150);
    r = await ev(`({sig:state.ps.map(x=>x.gan+x.zhi).join(' ')+'|'+state.birth.y+'-'+state.birth.m+'-'+state.birth.d+' '+state.birth.h+':'+state.birth.min,bar:document.getElementById('timebar').textContent,time:document.getElementById('birthTime').value,fp:document.getElementById('formPillars').style.display,fb:document.getElementById('formBirth').style.display})`);
    report.ok('切到四柱页签不重算、不跳盘', r.sig === before.sig && r.bar === before.bar && r.time === before.time && r.fp === 'grid' && r.fb === 'none', { before, r });

    // 在四柱页签改四柱 -> 公历日期时间自动反推
    await ev(`(()=>{const want=pillarsFromCivil(1988,3,3,3,0).map(p=>p.gan+p.zhi);want.forEach((v,i)=>document.getElementById('p'+i).value=v);document.getElementById('p3').dispatchEvent(new Event('change',{bubbles:true}));})()`);
    await sleep(200);
    r = await ev(`(()=>{const want=pillarsFromCivil(1988,3,3,3,0).map(p=>p.gan+p.zhi).join(' ');return {ps:state.ps.map(x=>x.gan+x.zhi).join(' '),want,date:document.getElementById('birthDate').value,time:document.getElementById('birthTime').value,dateTxt:document.querySelector('#formBirth .date-btn .date-txt').textContent,timeBtn:document.querySelector('#formBirth input[type=time]').nextElementSibling.textContent,bar:document.getElementById('timebar').textContent,solar:document.getElementById('birthSolar').checked,derived:!!state.derived};})()`);
    report.ok('改四柱反推公历 1988-03-03 04:00 且按钮同步', r.ps === r.want && r.date === '1988-03-03' && r.time === '04:00' && r.dateTxt.includes('1988年03月03日') && r.timeBtn.includes('04:00') && r.bar.startsWith('四柱反推') && r.solar === false && r.derived, r);

    // 切回公历：保持原样；再触发一次排盘结果一致
    await ev(`document.querySelector('#chartModeTabs .seg-b[data-mode="birth"]').click()`);
    await sleep(150);
    const back = await ev(`({date:document.getElementById('birthDate').value,time:document.getElementById('birthTime').value,ps:state.ps.map(x=>x.gan+x.zhi).join(' '),dateTxt:document.querySelector('#formBirth .date-btn .date-txt').textContent})`);
    await ev(`document.getElementById('birthTime').dispatchEvent(new Event('change',{bubbles:true}))`);
    await sleep(150);
    r = await ev(`(()=>{const want=pillarsFromCivil(1988,3,3,4,0).map(p=>p.gan+p.zhi).join(' ');return {ps:state.ps.map(x=>x.gan+x.zhi).join(' '),want,date:document.getElementById('birthDate').value,time:document.getElementById('birthTime').value};})()`);
    report.ok('切回公历不改输入，再排盘四柱一致', back.date === '1988-03-03' && back.time === '04:00' && back.ps === r.want && back.dateTxt.includes('1988年03月03日') && r.ps === r.want && r.date === '1988-03-03', { back, r });

    // 真太阳时开启（甘肃省兰州市，2003-02-09 00:00 -> 约 -79 分）
    await ev(`(()=>{document.getElementById('birthDate').value='2003-02-09';document.getElementById('birthTime').value='00:00';document.getElementById('birthTime').dispatchEvent(new Event('change',{bubbles:true}));document.getElementById('birthSolar').checked=true;document.getElementById('birthProv').value='甘肃省';document.getElementById('birthProv').dispatchEvent(new Event('change',{bubbles:true}));})()`);
    await sleep(250);
    const solar = await ev(`({p:[0,1,2,3].map(i=>document.getElementById('p'+i).value).join(' '),ps:state.ps.map(x=>x.gan+x.zhi).join(' '),on:!!(state.solar&&state.solar.on),total:state.solar&&state.solar.ts&&state.solar.ts.total,city:document.getElementById('birthCity').value,bar:document.getElementById('timebar').textContent})`);
    report.ok('开启真太阳时后四柱按校正结果换算', solar.on && Math.abs(solar.total + 79) < 0.6 && solar.p === solar.ps && solar.bar.includes('2003-02-08 22:4') && solar.city === '兰州市', solar);

    // 来回切页签：真太阳时、省市、输入、结果都保留
    await ev(`document.querySelector('#chartModeTabs .seg-b[data-mode="pillars"]').click()`);
    await sleep(120);
    const mid = await ev(`({p:[0,1,2,3].map(i=>document.getElementById('p'+i).value).join(' '),ps:state.ps.map(x=>x.gan+x.zhi).join(' '),on:!!(state.solar&&state.solar.on),bar:document.getElementById('timebar').textContent,barDisp:document.getElementById('birthSolarBar').style.display})`);
    await ev(`document.querySelector('#chartModeTabs .seg-b[data-mode="birth"]').click()`);
    await sleep(120);
    const after = await ev(`({date:document.getElementById('birthDate').value,time:document.getElementById('birthTime').value,prov:document.getElementById('birthProv').value,city:document.getElementById('birthCity').value,checked:document.getElementById('birthSolar').checked,on:!!(state.solar&&state.solar.on),ps:state.ps.map(x=>x.gan+x.zhi).join(' '),bar:document.getElementById('timebar').textContent,pickOff:document.getElementById('birthSolarPick').classList.contains('off')})`);
    report.ok('四柱页签往返保留真太阳时与省市', mid.p === solar.ps && mid.ps === solar.ps && mid.on && mid.barDisp === 'none' && after.date === '2003-02-09' && after.time === '00:00' && after.prov === '甘肃省' && after.city === '兰州市' && after.checked && after.on && after.ps === solar.ps && after.bar === solar.bar && !after.pickOff, { mid, after });

    report.ok('全程无 JS 异常', page.errors.length === 0, page.errors.slice(0, 3));
  } finally {
    await page.close();
  }
}
