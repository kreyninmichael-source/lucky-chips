// Run the Lucky Chips tests in a terminal:  node js/tests/run-node.mjs   (add --quick to skip the 1,000,000-round tests)
// PASS = correct, FAIL = broken, WARN = works but needs attention in a later step, INFO = numbers shown only.
import { TESTS } from './suite.js';

const quick = process.argv.includes('--quick');
let failed = 0;
for (const t of TESTS) {
  if (quick && t.long) continue;
  const start = Date.now();
  let res;
  try { res = await t.run(); } catch (e) { res = { pass: false, detail: 'Error: ' + e.message }; }
  const mark = res.pass === 'info' ? 'INFO' : res.pass === 'warn' ? 'WARN' : res.pass ? 'PASS' : 'FAIL';
  if (res.pass === false) failed++;
  console.log(`${mark}  [${t.group}] ${t.name}\n      ${res.detail}  (${Date.now() - start} ms)`);
}
console.log(failed ? `\n${failed} test(s) FAILED` : '\nAll tests passed');
process.exit(failed ? 1 : 0);
