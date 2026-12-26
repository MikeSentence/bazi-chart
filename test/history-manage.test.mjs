// 历史记录备注（保存时命名 / ✎ 改名 / 16 字截断 / 取消）与删除（单条 ×、管理批量选择、清空）
import { launch, sleep } from './lib.mjs';

export async function run(report) {
  const page = await launch();
  const { ev } = page;
  const setBirth = `(d,t,n)=>{document.querySelector('#chartModeTabs .seg-b[data-mode="birth"]').click();document.getElementById('birthDate').value=d;document.getElementById('birthTime').value=t;document.getElementById('birthTime').dispatchEvent(new Event('change',{bubbles:true}));document.getElementById('histNote').value=n||'';}`;
  const histState = `(()=>{const rows=[...document.querySelectorAll('#histList .hist-row[data-hi]')].map(x=>x.textContent.replace(/\\s+/g,' ').trim());
    return {saved:JSON.parse(localStorage.getItem('bazi_history_v1')||'[]'),rows,foldHidden:document.getElementById('histFold').hidden,meta:document.getElementById('histMeta').textContent,tools:document.getElementById('histTools').textContent.replace(/\\s+/g,' ').trim(),noteInput:document.getElementById('histNote').value,btnText:document.getElementById('histSave').textContent,btnDisabled:document.getElementById('histSave').disabled,manageRows:[...document.querySelectorAll('#histList .hist-row.picked')].length};})()`;
  try {
    await ev(`localStorage.clear()`);
    await page.reload();

    // ---------- 备注：保存时命名 ----------
    await ev(`(()=>{(${setBirth})('1990-05-05','12:00',' 小明 ');})()`);
    await sleep(180);
    await ev(`document.getElementById('histSave').click()`);
    await sleep(150);
    let s = await ev(histState);
    report.ok('保存时填的备注存入并显示在记录上', s.saved.length === 1 && s.saved[0].note === '小明' && s.rows[0].includes('小明') && s.noteInput === '', s);

    await ev(`(()=>{(${setBirth})('1995-08-08','08:00','小红');})()`);
    await sleep(150);
    await ev(`document.getElementById('histSave').click()`);
    await sleep(150);
    s = await ev(histState);
    report.ok('第二条带备注 + 输入框保存后清空', s.saved.length === 2 && s.saved[0].note === '小红' && s.rows[0].includes('小红') && s.rows[1].includes('小明') && s.noteInput === '', s);

    await ev(`(()=>{(${setBirth})('2001-04-17','15:10','');})()`);
    await sleep(150);
    await ev(`document.getElementById('histSave').click()`);
    await sleep(150);
    s = await ev(histState);
    report.ok('不填备注也可保存（无备注标签）', s.saved.length === 3 && s.saved[0].note === '' && !s.rows[0].includes('小明') && !s.rows[0].includes('小红'), s);

    await ev(`(()=>{(${setBirth})('2002-02-24','20:30','一二三四五六七八九十一二三四五六七八');})()`);
    await sleep(150);
    await ev(`document.getElementById('histSave').click()`);
    await sleep(150);
    s = await ev(histState);
    report.ok('备注超过 16 字自动截到 16 字', s.saved.length === 4 && s.saved[0].note === '一二三四五六七八九十一二三四五六' && s.saved[0].note.length === 16, s.saved[0] && s.saved[0].note);

    await ev(`(()=>{(${setBirth})('1984-06-15','10:00','阿花');})()`);
    await sleep(150);
    await ev(`document.getElementById('histSave').click()`);
    await sleep(150);
    s = await ev(histState);
    report.ok('存满 5 条且备注正确', s.saved.length === 5 && s.saved[0].note === '阿花' && s.rows[0].includes('阿花'), s);

    // ---------- 备注：✎ 改名 / 取消 / Enter / 清空 ----------
    await ev(`document.getElementById('histFold').open=true`);
    await sleep(200);
    const openEdit = `(kw)=>{const rows=[...document.querySelectorAll('#histList .hist-row[data-hi]')];const r=rows.find(x=>x.textContent.includes(kw));r.querySelector('.hist-edit').click();}`;
    await ev(`(()=>{(${openEdit})('1990-05-05')})()`);
    await sleep(150);
    let ed = await ev(`(()=>{const e=document.querySelector('#histList .hist-row.editing');const i=e&&e.querySelector('.hist-note-in');return {exists:!!e,val:i&&i.value,focused:document.activeElement===i,hasOk:!!(e&&e.querySelector('.hist-edit-ok')),hasCancel:!!(e&&e.querySelector('.hist-edit-cancel'))};})()`);
    report.ok('点 ✎ 进入改名编辑，输入框预填原备注并聚焦', ed.exists && ed.val === '小明' && ed.focused && ed.hasOk && ed.hasCancel, ed);

    await ev(`(()=>{document.querySelector('#histList .hist-row.editing .hist-note-in').value='爸爸';document.querySelector('#histList .hist-row.editing .hist-edit-ok').click();})()`);
    await sleep(150);
    s = await ev(histState);
    report.ok('改名保存：行内与 localStorage 同步更新、退出编辑', s.saved.find(x => x.date === '1990-05-05').note === '爸爸' && s.rows.some(r => r.includes('爸爸')) && (await ev(`document.querySelectorAll('#histList .hist-row.editing').length`)) === 0, s.saved.find(x => x.date === '1990-05-05'));

    // 取消
    await ev(`(()=>{(${openEdit})('1990-05-05');})()`);
    await sleep(120);
    await ev(`(()=>{document.querySelector('#histList .hist-row.editing .hist-note-in').value='不要保存';document.querySelector('#histList .hist-row.editing .hist-edit-cancel').click();})()`);
    await sleep(150);
    let noteNow = await ev(`JSON.parse(localStorage.getItem('bazi_history_v1')).find(x=>x.date==='1990-05-05').note`);
    report.ok('点取消不修改备注', noteNow === '爸爸', noteNow);

    // Escape 取消
    await ev(`(()=>{(${openEdit})('1990-05-05');})()`);
    await sleep(120);
    await ev(`(()=>{const i=document.querySelector('#histList .hist-row.editing .hist-note-in');i.value='Esc不保存';i.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));})()`);
    await sleep(150);
    report.ok('按 Esc 取消编辑且不改备注', (await ev(`JSON.parse(localStorage.getItem('bazi_history_v1')).find(x=>x.date==='1990-05-05').note`)) === '爸爸' && (await ev(`document.querySelectorAll('#histList .hist-row.editing').length`)) === 0);

    // Enter 保存
    await ev(`(()=>{(${openEdit})('1995-08-08');})()`);
    await sleep(120);
    await ev(`(()=>{const i=document.querySelector('#histList .hist-row.editing .hist-note-in');i.value='妈妈';i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));})()`);
    await sleep(150);
    noteNow = await ev(`JSON.parse(localStorage.getItem('bazi_history_v1')).find(x=>x.date==='1995-08-08').note`);
    report.ok('输入后按 Enter 保存备注', noteNow === '妈妈' && (await ev(`document.querySelectorAll('#histList .hist-row.editing').length`)) === 0, noteNow);

    // 清空备注
    await ev(`(()=>{(${openEdit})('1990-05-05');})()`);
    await sleep(120);
    await ev(`(()=>{document.querySelector('#histList .hist-row.editing .hist-note-in').value='';document.querySelector('#histList .hist-row.editing .hist-edit-ok').click();})()`);
    await sleep(150);
    s = await ev(histState);
    report.ok('备注清空：记录仍在，只是去掉备注标签', s.saved.find(x => x.date === '1990-05-05').note === '' && !s.rows.find(r => r.includes('1990-05-05')).includes('爸爸') && s.saved.length === 5, s.rows.find(r => r.includes('1990-05-05')));

    // 恢复带备注的记录：备注不丢
    await ev(`(()=>{const rows=[...document.querySelectorAll('#histList .hist-row[data-hi]')];rows.find(x=>x.textContent.includes('1995-08-08')).click();})()`);
    await sleep(250);
    s = await ev(histState);
    report.ok('点击带备注的历史记录恢复输入后备注保留', (await ev(`document.getElementById('birthDate').value`)) === '1995-08-08' && s.saved.find(x => x.date === '1995-08-08').note === '妈妈' && s.rows.some(r => r.includes('妈妈')), s.saved.find(x => x.date === '1995-08-08'));

    // ---------- 删除：单条 × ----------
    await ev(`(()=>{const rows=[...document.querySelectorAll('#histList .hist-row[data-hi]')];rows.find(x=>x.textContent.includes('1995-08-08')).querySelector('.hist-del').click();})()`);
    await sleep(150);
    s = await ev(histState);
    report.ok('点 × 删除单条：记录与存储同步减少', s.saved.length === 4 && !s.saved.some(x => x.date === '1995-08-08') && !s.rows.some(r => r.includes('1995-08-08')) && !s.foldHidden && s.meta === '4 条', s.saved.map(x => x.date));

    // 删除当前已记下的那一盘 -> 保存按钮恢复可点
    await ev(`(()=>{const rows=[...document.querySelectorAll('#histList .hist-row[data-hi]')];rows.find(x=>x.textContent.includes('2001-04-17')).click();})()`);
    await sleep(250);
    s = await ev(histState);
    report.ok('先恢复 2001-04-17：按钮已记下', s.btnDisabled && s.btnText === '✓ 已记下', { btn: s.btnText, dis: s.btnDisabled });
    await ev(`(()=>{const rows=[...document.querySelectorAll('#histList .hist-row[data-hi]')];rows.find(x=>x.textContent.includes('2001-04-17')).querySelector('.hist-del').click();})()`);
    await sleep(150);
    s = await ev(histState);
    report.ok('删掉当前盘的历史后按钮恢复「＋ 记下这次排盘」', s.saved.length === 3 && !s.btnDisabled && s.btnText === '＋ 记下这次排盘', { len: s.saved.length, btn: s.btnText, dis: s.btnDisabled });

    // ---------- 批量删除 ----------
    for (const [d, t, n] of [['2010-01-01', '10:00', '甲一'], ['2011-02-02', '10:00', '乙二']]) {
      await ev(`(()=>{(${setBirth})('${d}','${t}','${n}');})()`);
      await sleep(150);
      await ev(`document.getElementById('histSave').click()`);
      await sleep(150);
    }
    s = await ev(histState);
    report.ok('补回 5 条（含新备注）', s.saved.length === 5 && s.saved[0].note === '乙二', s.saved.map(x => x.date));

    // 进入管理
    await ev(`document.querySelector('#histTools .hist-tool[data-act="manage"]').click()`);
    await sleep(150);
    let man = await ev(`({
      tools:document.getElementById('histTools').textContent.replace(/\\s+/g,' ').trim(),
      cks:document.querySelectorAll('#histList .hist-ck').length,
      edits:document.querySelectorAll('#histList .hist-edit').length,
      dels:document.querySelectorAll('#histList .hist-del').length,
      delDisabled:document.querySelector('#histTools [data-act="del"]').disabled
    })`);
    report.ok('点「管理」进入批量模式：出现勾选框、隐藏 ✎ 与 ×、删除所选置灰', man.cks === 5 && man.edits === 0 && man.dels === 0 && man.delDisabled && man.tools.includes('全选') && man.tools.includes('删除所选') && man.tools.includes('清空') && man.tools.includes('完成'), man);

    // 选两条 -> 删除所选（2）
    await ev(`(()=>{const rows=[...document.querySelectorAll('#histList .hist-row[data-hi]')];rows[0].click();rows[1].click();})()`);
    await sleep(150);
    man = await ev(`({picked:document.querySelectorAll('#histList .hist-row.picked').length,tools:document.getElementById('histTools').textContent.replace(/\\s+/g,' ').trim(),disabled:document.querySelector('#histTools [data-act="del"]').disabled})`);
    report.ok('勾选两条后按钮显示「删除所选（2）」且可点', man.picked === 2 && man.tools.includes('删除所选（2）') && !man.disabled, man);

    // 再点第二行取消勾选 -> 1
    await ev(`document.querySelectorAll('#histList .hist-row[data-hi]')[1].click()`);
    await sleep(120);
    man = await ev(`({picked:document.querySelectorAll('#histList .hist-row.picked').length,tools:document.getElementById('histTools').textContent.replace(/\\s+/g,' ').trim()})`);
    report.ok('再点已勾选行取消勾选', man.picked === 1 && man.tools.includes('删除所选（1）'), man);

    // 再加回一行 -> 2，然后执行删除
    await ev(`document.querySelectorAll('#histList .hist-row[data-hi]')[2].click()`);
    await sleep(120);
    const delNames = await ev(`[...document.querySelectorAll('#histList .hist-row.picked')].map(x=>x.textContent.replace(/\\s+/g,' ').trim())`);
    await ev(`document.querySelector('#histTools [data-act="del"]').click()`);
    await sleep(180);
    s = await ev(histState);
    report.ok('删除所选：一次删掉两条，其余保留', s.saved.length === 3 && s.rows.length === 3 && !s.foldHidden && s.meta === '3 条', { len: s.saved.length, deleted: delNames });

    // 管理模式下全选 / 取消全选
    await ev(`document.querySelector('#histTools [data-act="all"]').click()`);
    await sleep(120);
    man = await ev(`({picked:document.querySelectorAll('#histList .hist-row.picked').length,label:document.querySelector('#histTools [data-act="all"]').textContent,del:document.querySelector('#histTools [data-act="del"]').textContent})`);
    report.ok('全选：3 条全勾、按钮变取消全选、删除所选（3）', man.picked === 3 && man.label === '取消全选' && man.del === '删除所选（3）', man);
    await ev(`document.querySelector('#histTools [data-act="all"]').click()`);
    await sleep(120);
    man = await ev(`({picked:document.querySelectorAll('#histList .hist-row.picked').length,label:document.querySelector('#histTools [data-act="all"]').textContent})`);
    report.ok('取消全选：清空已勾选、按钮变回全选', man.picked === 0 && man.label === '全选', man);

    // 全选后点完成：不删除、退出管理
    await ev(`document.querySelector('#histTools [data-act="all"]').click()`);
    await sleep(100);
    await ev(`document.querySelector('#histTools [data-act="done"]').click()`);
    await sleep(150);
    s = await ev(histState);
    report.ok('点完成退出管理：保留记录、恢复 ✎/×、无勾选', s.saved.length === 3 && s.tools === '管理' && (await ev(`document.querySelectorAll('#histList .hist-ck').length`)) === 0 && (await ev(`document.querySelectorAll('#histList .hist-edit').length`)) === 3 && (await ev(`document.querySelectorAll('#histList .hist-del').length`)) === 3, s.tools);

    // 折叠收起再展开：管理态被重置
    await ev(`document.querySelector('#histTools .hist-tool[data-act="manage"]').click()`);
    await sleep(120);
    await ev(`document.getElementById('histFold').open=true`);
    await sleep(100);
    await ev(`document.getElementById('histFold').open=false`);
    await sleep(150);
    await ev(`document.getElementById('histFold').open=true`);
    await sleep(200);
    s = await ev(histState);
    report.ok('收起再展开折叠条：重置为普通模式（仅显示管理）', s.tools === '管理' && (await ev(`document.querySelectorAll('#histFold .hist-ck').length`)) === 0, s.tools);

    // 清空全部
    await ev(`document.querySelector('#histTools .hist-tool[data-act="manage"]').click()`);
    await sleep(120);
    await ev(`document.querySelector('#histTools [data-act="clear"]').click()`);
    await sleep(180);
    s = await ev(histState);
    report.ok('点清空：历史清空、折叠条隐藏、按钮恢复可点', s.saved.length === 0 && s.foldHidden && s.rows.length === 0 && s.tools === '' && !s.btnDisabled && s.btnText === '＋ 记下这次排盘', s);

    // 批量删除到空（不清空按钮）：保存 2 条 -> 管理 -> 全选 -> 删除所选
    for (const [d, t, n] of [['2015-03-03', '11:00', '丙三'], ['2016-04-04', '11:00', '丁四']]) {
      await ev(`(()=>{(${setBirth})('${d}','${t}','${n}');})()`);
      await sleep(150);
      await ev(`document.getElementById('histSave').click()`);
      await sleep(150);
    }
    await ev(`document.getElementById('histFold').open=true`);
    await sleep(150);
    await ev(`document.querySelector('#histTools .hist-tool[data-act="manage"]').click()`);
    await sleep(120);
    await ev(`document.querySelector('#histTools [data-act="all"]').click()`);
    await sleep(120);
    await ev(`document.querySelector('#histTools [data-act="del"]').click()`);
    await sleep(180);
    s = await ev(histState);
    report.ok('批量删到空：折叠条隐藏、工具条清空、按钮恢复可点', s.saved.length === 0 && s.foldHidden && s.tools === '' && !s.btnDisabled && s.btnText === '＋ 记下这次排盘', s);

    // ---------- 合盘：备注与删除 ----------
    await ev(`document.querySelector('.ov-btn[data-view="match"]').click()`);
    await sleep(200);
    await ev(`document.querySelector('#matchModeTabs .seg-b[data-mmode="pillars"]').click()`);
    await sleep(150);
    await ev(`document.getElementById('mHistNote').value='夫妻合盘';document.getElementById('mHistSave').click()`);
    await sleep(150);
    let m = await ev(`(()=>{const a=JSON.parse(localStorage.getItem('bazi_match_history_v1')||'[]');return {saved:a,noteInput:document.getElementById('mHistNote').value,row:(document.querySelector('#mHistList .hist-row[data-hi]')||{textContent:''}).textContent.replace(/\\s+/g,' ').trim(),meta:document.getElementById('mHistMeta').textContent};})()`);
    report.ok('合盘保存时命名备注', m.saved.length === 1 && m.saved[0].note === '夫妻合盘' && m.noteInput === '' && m.row.includes('夫妻合盘') && m.meta === '1 条', m);

    await ev(`document.querySelector('#mHistList .hist-row[data-hi] .hist-edit').click()`);
    await sleep(150);
    await ev(`(()=>{const e=document.querySelector('#mHistList .hist-row.editing');const i=e.querySelector('.hist-note-in');const pre=i.value;i.value='新婚合盘';e.querySelector('.hist-edit-ok').click();return pre;})()`);
    await sleep(150);
    m = await ev(`({note:JSON.parse(localStorage.getItem('bazi_match_history_v1'))[0].note,row:document.querySelector('#mHistList .hist-row[data-hi]').textContent.replace(/\\s+/g,' ').trim()})`);
    report.ok('合盘 ✎ 改名生效', m.note === '新婚合盘' && m.row.includes('新婚合盘'), m);

    // 再存两条（含备注）→ 合盘批量删
    await ev(`document.querySelector('#matchModeTabs .seg-b[data-mmode="birth"]').click()`);
    await sleep(120);
    for (const [d1, d2, n] of [['2000-01-01', '2001-01-01', '旧友'], ['2002-02-02', '2003-02-02', '']]) {
      await ev(`(()=>{document.getElementById('mADate').value='${d1}';document.getElementById('mBDate').value='${d2}';document.getElementById('mADate').dispatchEvent(new Event('change',{bubbles:true}));document.getElementById('mHistNote').value='${n}';})()`);
      await sleep(150);
      await ev(`document.getElementById('mHistSave').click()`);
      await sleep(150);
    }
    m = await ev(`JSON.parse(localStorage.getItem('bazi_match_history_v1')||'[]').map(x=>({n:x.note,d:x.a.date}))`);
    report.ok('合盘多条记录与备注', m.length === 3 && m[0].n === '' && m[1].n === '旧友' && m[2].n === '新婚合盘', m);

    // 单条删除
    await ev(`(()=>{const rows=[...document.querySelectorAll('#mHistList .hist-row[data-hi]')];rows.find(x=>x.textContent.includes('旧友')).querySelector('.hist-del').click();})()`);
    await sleep(160);
    m = await ev(`({len:JSON.parse(localStorage.getItem('bazi_match_history_v1')).length,rows:[...document.querySelectorAll('#mHistList .hist-row[data-hi]')].map(x=>x.textContent.replace(/\\s+/g,' ').trim()),meta:document.getElementById('mHistMeta').textContent})`);
    report.ok('合盘单条删除', m.len === 2 && !m.rows.some(r => r.includes('旧友')) && m.rows.some(r => r.includes('新婚合盘')) && m.meta === '2 条', m);

    // 合盘批量：管理 -> 全选 -> 删除所选 -> 空
    await ev(`document.getElementById('mHistFold').open=true`);
    await sleep(120);
    await ev(`document.querySelector('#mHistTools .hist-tool[data-act="manage"]').click()`);
    await sleep(120);
    const manText = await ev(`document.getElementById('mHistTools').textContent.replace(/\\s+/g,' ').trim()`);
    await ev(`document.querySelector('#mHistTools [data-act="all"]').click()`);
    await sleep(120);
    const selText = await ev(`document.querySelector('#mHistTools [data-act="del"]').textContent`);
    await ev(`document.querySelector('#mHistTools [data-act="del"]').click()`);
    await sleep(180);
    m = await ev(`({len:JSON.parse(localStorage.getItem('bazi_match_history_v1')).length,hidden:document.getElementById('mHistFold').hidden,tools:document.getElementById('mHistTools').textContent,rows:document.querySelectorAll('#mHistList .hist-row').length,btn:document.getElementById('mHistSave').textContent,dis:document.getElementById('mHistSave').disabled})`);
    report.ok('合盘批量删除全部：清空、折叠隐藏、按钮恢复', manText.includes('全选') && selText === '删除所选（2）' && m.len === 0 && m.hidden && m.tools === '' && m.rows === 0 && m.btn === '＋ 记下这次合盘' && !m.dis, { manText, selText, m });

    // 合盘备注刷新后保留
    await ev(`(()=>{document.querySelector('#matchModeTabs .seg-b[data-mmode="pillars"]').click();})()`);
    await sleep(120);
    await ev(`document.getElementById('mHistNote').value='留存测试';document.getElementById('mHistSave').click()`);
    await sleep(150);
    // 折叠一起测手机 390 无溢出（带备注 + 管理态）
    await page.setViewport(390, 844, true);
    await page.reload();
    await sleep(300);
    await ev(`document.querySelector('.ov-btn[data-view="match"]').click()`);
    await sleep(200);
    await ev(`document.getElementById('mHistFold').open=true`);
    await sleep(200);
    const mobMatch = await ev(`(()=>{const f=document.getElementById('mHistFold');const n=f.querySelector('.hist-note');return {overflow:document.documentElement.scrollWidth>window.innerWidth,note:n&&n.textContent,sw:document.documentElement.scrollWidth,iw:window.innerWidth};})()`);
    report.ok('刷新后合盘备注保留（「留存测试」）+ 手机 390 无溢出', mobMatch.note === '留存测试' && !mobMatch.overflow, mobMatch);

    report.ok('全程无 JS 异常', page.errors.length === 0, page.errors.slice(0, 3));
  } finally {
    await page.close();
  }
}
