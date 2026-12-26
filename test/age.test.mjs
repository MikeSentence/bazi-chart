// 年龄与阶段一致性审计：防止「1–11 岁讲工资、客户、置产」这类内容与年龄段错配；
// 同时校验「现在/当前这步大运」取真实今年所在大运，不随时间线所选变化。
import { launch, sleep } from './lib.mjs';

const ADULT_WORDS = [
  '工资', '客户', '项目', '房贷', '置产', '置业', '买房', '贷款', '单位', '职级', '职称',
  '上司', '同事', '投资', '理财', '副业', '创业', '跳槽', '婚恋', '结婚', '婚姻', '伴侣',
  '配偶', '恋爱', '相亲', '领证', '同居', '订婚', '子女', '加班', '出差', '升职', '升迁',
  '考核', '合伙', '收入', '薪水', '薪资', '上班', '职场', '生意',
];

const CASES = [
  { g: 'male', d: '2003-02-09', t: '06:50', label: '默认成年盘' },
  { g: 'male', d: '2024-06-01', t: '10:00', label: '幼儿盘（今年在第一步童年运）' },
  { g: 'male', d: '2012-03-15', t: '08:00', label: '学生盘（今年在读书运）' },
];

export async function run(report) {
  const page = await launch();
  const { ev } = page;
  try {
    await ev(`localStorage.clear()`);
    await page.reload();
    await ev(`window.__AGE_WORDS=${JSON.stringify(ADULT_WORDS)};`);

    // 0) 关系短句：未成年阶段不出现「合作、牵线」「内耗」等成人语境
    const rp = await ev(`(()=>{const strip=h=>h.replace(/<[^>]+>/g,' ').replace(/\\s+/g,' ').trim();const c=strip(zhiRelPhrase('冲合刑自刑伏吟','年支未（家里）','child'));const s=strip(zhiRelPhrase('冲合刑自刑伏吟','年支未（家里）','student'));const a=strip(zhiRelPhrase('冲合刑自刑伏吟','年支未（家里）','adult'));const bad=['合作','牵线','内耗','伴侣','子女','工作'];return {c,s,a,cHits:bad.filter(w=>c.includes(w)),sHits:bad.filter(w=>s.includes(w)),aOk:a.includes('合作、牵线')&&a.includes('内耗')};})()`);
    report.ok('未成年关系短句用「走近/合得来/别扭」，不含合作牵线内耗', rp.cHits.length === 0 && rp.sHits.length === 0 && rp.aOk && rp.c.includes('合得来') && rp.s.includes('矛盾') === false, rp);

    for (const c of CASES) {
      await ev(`(()=>{
        const g='${c.g}';document.querySelector('#chartModeTabs .seg-b[data-mode="birth"]').click();
        setChartGender(g);
        document.getElementById('birthDate').value='${c.d}';document.getElementById('birthTime').value='${c.t}';
        document.getElementById('birthTime').dispatchEvent(new Event('change',{bubbles:true}));
      })()`);
      await sleep(200);

      // 1) 全部大运 + 全部十年流年：按阶段扫描成人词汇
      const audit = await ev(`(()=>{
        const words=window.__AGE_WORDS;
        const strip=h=>h.replace(/<[^>]+>/g,' ').replace(/\\s+/g,' ').trim();
        const dy=[],years=[];
        state.dy.list.forEach((d,i)=>{
          const mid=dayunStartAge(d)+5,stage=mid<12?'child':(mid<18?'student':'adult');
          const txt=strip(dyPlain(d,true));
          dy.push({i,p:d.pillar.gan+d.pillar.zhi,mid:+mid.toFixed(1),stage,hits:words.filter(w=>txt.includes(w)),
            hasLabel:(stage==='child'&&txt.includes('童年阶段'))||(stage==='student'&&txt.includes('读书阶段'))||(stage==='adult'&&txt.includes('岁')),
            len:txt.length});
          const a=civilFromJD(d.start).y;
          for(let k=0;k<10;k++){
            const y=a+k,age=y-state.birth.y,st=age<12?'child':(age<18?'student':'adult');
            const t=strip(yearNarrativeHTML(y));
            const hits=words.filter(w=>t.includes(w));
            const ctxBad=st!=='adult'&&['伴侣','子女','工作环境','收入来源','同事'].filter(w=>t.includes(w));
            years.push({y,age,stage:st,hits,ctxBad,len:t.length});
          }
        });
        return {dy,years};
      })()`);

      const dyBad = audit.dy.filter(x => (x.stage !== 'adult' && (x.hits.length || !x.hasLabel)) || x.len < 25);
      report.ok(`${c.label}：${audit.dy.length} 步大运按年龄段输出，未成年无成人词且有阶段标签`, dyBad.length === 0, dyBad.slice(0, 3));

      const yrBad = audit.years.filter(x => (x.stage !== 'adult' && (x.hits.length || x.ctxBad.length || x.len < 25)) || x.len < 25);
      report.ok(`${c.label}：${audit.years.length} 个流年精讲，未成年无成人词/伴侣子女工作语境`, yrBad.length === 0, yrBad.slice(0, 3));

      const childCnt = audit.years.filter(x => x.stage === 'child').length;
      const stuCnt = audit.years.filter(x => x.stage === 'student').length;
      const adultCnt = audit.years.filter(x => x.stage === 'adult').length;
      report.ok(`${c.label}：三个阶段均有样本`, childCnt > 0 && stuCnt > 0 && adultCnt > 0, { childCnt, stuCnt, adultCnt });

      // 2) 13 栏目里含「眼下/当前这步/现在这步」的句子：未成年当前运不出现成人词
      const topics = await ev(`(()=>{
        const words=window.__AGE_WORDS;
        const strip=h=>h.replace(/<[^>]+>/g,' ').replace(/\\s+/g,' ').trim();
        const stage=curStageByAge(),minor=stage!=='adult',note=curMinorNote('wealth');
        const res=[];
        for(const t of TOPICS){
          const html=TOPIC_BUILDERS[t]();const txt=strip(html||'');
          const badSent=[];
          txt.split(/[。；\\n]/).forEach(s=>{
            if(!minor||!/眼下|当前这步|当前大运|现在这步|这十年大运|这步大运走|当前正走/.test(s))return;
            const hits=words.filter(w=>s.includes(w));
            if(hits.length)badSent.push({s:s.slice(0,90),hits});
          });
          res.push({t,len:txt.length,badSent,minorNote:(txt.match(/还在童年阶段|还在读书阶段/g)||[]).length});
        }
        return {stage,note,res};
      })()`);
      const badTopics = topics.res.filter(x => x.badSent.length || x.len < 30);
      report.ok(`${c.label}：13 栏目当前大运句子无成人词、无空栏`, badTopics.length === 0, badTopics.map(x => ({ t: x.t, bad: x.badSent.slice(0, 2) })).slice(0, 3));

      if (c.d === '2024-06-01') {
        report.ok('幼儿盘：今年真实大运为童年运，财运/感情/兄弟合伙改说童年阶段', topics.stage === 'child' && ['财运', '感情', '兄弟合伙'].every(t => (topics.res.find(x => x.t === t) || {}).minorNote > 0), topics.res.filter(x => ['财运', '感情', '兄弟合伙'].includes(x.t)));
        const nowTxt = await ev(`(()=>{const d=nowDayun();return dyPlain(d,true).replace(/<[^>]+>/g,'');})()`);
        report.ok('幼儿盘：现在这步大运文本按童年阶段写（不提收入/客户/置产）', /童年阶段/.test(nowTxt) && !/工资|客户|置产|房贷|收入/.test(nowTxt), nowTxt.slice(0, 120));
      }
      if (c.d === '2012-03-15') {
        report.ok('学生盘：今年真实大运为读书运，财运/感情/兄弟合伙改说读书阶段', topics.stage === 'student' && ['财运', '感情', '兄弟合伙'].every(t => (topics.res.find(x => x.t === t) || {}).minorNote > 0), topics.res.filter(x => ['财运', '感情', '兄弟合伙'].includes(x.t)));
      }
    }

    // 3) 默认盘：「现在这步大运」与 13 栏目不随所选大运变化；所选大运摘要按所选变化
    await ev(`(()=>{document.querySelector('#chartModeTabs .seg-b[data-mode="birth"]').click();setChartGender('male');document.getElementById('birthDate').value='2003-02-09';document.getElementById('birthTime').value='06:50';document.getElementById('birthTime').dispatchEvent(new Event('change',{bubbles:true}));})()`);
    await sleep(220);
    const staticCheck = await ev(`(()=>{
      const strip=h=>h.replace(/<[^>]+>/g,' ').replace(/\\s+/g,' ').trim();
      const snap=()=>TOPICS.map(t=>{topic=t;return t+'='+strip(TOPIC_BUILDERS[t]());}).join('\\n@@\\n');
      const now=nowDayun(),nowP=now.pillar.gan+now.pillar.zhi,nowA=civilFromJD(now.start).y;
      const before=snap(),ovBefore=strip(TOPIC_BUILDERS['命格总览']());
      const selBefore=state.sel;
      chooseDayun(0);
      const ovAfter=strip(TOPIC_BUILDERS['命格总览']());
      const after=snap();
      const focus0=document.getElementById('dayunFocus').textContent.replace(/\\s+/g,' ').trim();
      const sel0=civilFromJD(state.dy.list[0].start).y;
      chooseDayun(state.dy.list.length-1);
      const focusLast=document.getElementById('dayunFocus').textContent.replace(/\\s+/g,' ').trim();
      return {nowP,nowA,selBefore,sel0,ovSame:ovBefore===ovAfter,allSame:before===after,
        ovHasNow:ovBefore.includes('现在这步大运')&&ovBefore.includes(nowP)&&ovBefore.includes('刚出校门那几年'),
        ovChildAfter:ovAfter.includes('童年阶段'),
        focus0,focus0Ok:focus0.includes(sel0+'–'+(sel0+9))&&focus0.includes('童年阶段')&&!/工资|客户|置产|房贷/.test(focus0),
        focusLast,focusLastOk:focusLast.includes('岁')&&!/童年阶段/.test(focusLast)};
    })()`);
    report.ok('「现在这步大运」= 真实今年所在大运，不随所选大运变化', staticCheck.ovHasNow && staticCheck.ovSame && !staticCheck.ovChildAfter, staticCheck);
    report.ok('13 栏目全部不随所选大运变化（当前大运口径统一取今年）', staticCheck.allSame, { selBefore: staticCheck.selBefore });
    report.ok('所选大运摘要仍随所选变化：选第 1 步显示童年阶段，选最后一步为成年', staticCheck.focus0Ok && staticCheck.focusLastOk, { focus0: staticCheck.focus0.slice(0, 100), focusLast: staticCheck.focusLast.slice(0, 100) });

    // 4) 流年卡片点击：2006（约 3 岁）/ 2017（约 14 岁）/ 2026（约 23 岁）
    const detail = await ev(`(()=>{
      const strip=h=>h.replace(/<[^>]+>/g,' ').replace(/\\s+/g,' ').trim();
      const words=window.__AGE_WORDS;
      const out={};
      const yearEra=(y,i)=>civilFromJD(state.dy.list[i].start).y;
      // 第 1 步大运 2004–2013：点 2006
      document.querySelectorAll('#timeline .dy')[0].click();
      const card2006=[...document.querySelectorAll('#years .ly')].find(e=>e.dataset.y==='2006');
      if(card2006)card2006.click();
      const d06=strip(document.getElementById('detail').innerText);
      out.y06={on:state.year===2006,ageTag:d06.includes('约 3 岁'),hits:words.filter(w=>d06.includes(w)),childWords:['零花钱','玩具','小伙伴','学校','老师','兴趣'].filter(w=>d06.includes(w))};
      // 第 2 步大运 2014–2023：点 2017
      document.querySelectorAll('#timeline .dy')[1].click();
      const card2017=[...document.querySelectorAll('#years .ly')].find(e=>e.dataset.y==='2017');
      if(card2017)card2017.click();
      const d17=strip(document.getElementById('detail').innerText);
      out.y17={on:state.year===2017,ageTag:d17.includes('约 14 岁'),hits:words.filter(w=>d17.includes(w)),stuWords:['同学','考试','学校','学习','老师'].filter(w=>d17.includes(w))};
      // 回到今年所在大运 2026
      const nowIdx=findDayun(state.dy,new Date().getFullYear());
      document.querySelectorAll('#timeline .dy')[nowIdx].click();
      const card26=[...document.querySelectorAll('#years .ly')].find(e=>e.dataset.y===String(new Date().getFullYear()));
      if(card26)card26.click();
      const d26=strip(document.getElementById('detail').innerText);
      out.y26={on:state.year===new Date().getFullYear(),ageTag:d26.includes('约 '+(new Date().getFullYear()-2003)+' 岁'),len:d26.length};
      return out;
    })()`);
    report.ok('1996/2003 盘：2006 年（约 3 岁）精讲按童年写、无成人词', detail.y06.on && detail.y06.ageTag && detail.y06.hits.length === 0 && detail.y06.childWords.length > 0, detail.y06);
    report.ok('2003 盘：2017 年（约 14 岁）精讲按读书阶段写、无成人词', detail.y17.on && detail.y17.ageTag && detail.y17.hits.length === 0 && detail.y17.stuWords.length >= 2, detail.y17);
    report.ok('2026 年（约 23 岁）精讲带年龄标签且正常输出', detail.y26.on && detail.y26.ageTag && detail.y26.len > 80, detail.y26);

    // 5) 本命精讲里的当前大运也带年龄阶段，且不随所选变
    const natal = await ev(`(()=>{const strip=h=>h.replace(/<[^>]+>/g,' ').replace(/\\s+/g,' ').trim();const before=strip(document.getElementById('specialBox').textContent);chooseDayun(0);const after=strip(document.getElementById('specialBox').textContent);return {same:before===after,hasNow:before.includes('当前正走')&&before.includes('岁'),len:after.length};})()`);
    report.ok('本命精讲当前大运带年龄阶段且不随所选变化', natal.same && natal.hasNow && natal.len > 100, natal);

    report.ok('全程无 JS 异常', page.errors.length === 0, page.errors.slice(0, 3));
  } finally {
    await page.close();
  }
}
