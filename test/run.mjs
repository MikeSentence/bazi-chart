// 运行全部回归测试：node test/run.mjs [用例名...]
// 需要 Node.js 22+（内置 WebSocket / fetch）与本机 Edge 或 Chrome；可用环境变量 BAZI_BROWSER 指定浏览器路径。
import { createReporter } from './lib.mjs';

const major = +process.versions.node.split('.')[0];
if (major < 22 || typeof WebSocket === 'undefined') {
  console.error(`需要 Node.js 22+（当前 ${process.versions.node}，内置 WebSocket 用于驱动浏览器）。`);
  process.exit(1);
}

const SUITES = [
  ['sync', './sync.test.mjs'],
  ['luck', './luck.test.mjs'],
  ['history', './history.test.mjs'],
  ['manage', './history-manage.test.mjs'],
  ['ui', './ui.test.mjs'],
  ['age', './age.test.mjs'],
];
const only = process.argv.slice(2);
const picked = only.length ? SUITES.filter(([n]) => only.includes(n)) : SUITES;
if (!picked.length) {
  console.error('未匹配到用例。可用：' + SUITES.map(([n]) => n).join(' / '));
  process.exit(1);
}

let totalPass = 0, totalFail = 0;
const started = Date.now();
for (const [name, file] of picked) {
  console.log(`\n[${name}]`);
  const report = createReporter();
  try {
    const mod = await import(file);
    await mod.run(report);
  } catch (e) {
    report.ok('用例执行未抛异常', false, String((e && e.stack) || e));
  }
  totalPass += report.passes;
  totalFail += report.fails;
  console.log(`  → ${report.passes} 通过，${report.fails} 失败`);
}
console.log(`\n合计：${totalPass} 通过，${totalFail} 失败（${((Date.now() - started) / 1000).toFixed(1)} 秒）`);
process.exit(totalFail ? 1 : 0);
