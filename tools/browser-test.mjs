// Headless interaction test over CDP: loads the game, clicks through
// chart -> sail -> twin draft -> card -> slot -> end turn, sends keys,
// and fails on any console error or external network request.
// Usage: node tools/browser-test.mjs <chrome-binary> [url]
import { spawn } from 'node:child_process';

const chrome = process.argv[2];
const url = process.argv[3] ?? 'http://localhost:8123/';
const port = 9333;
const proc = spawn(chrome, [
  '--no-sandbox', '--disable-gpu', `--remote-debugging-port=${port}`,
  '--window-size=1280,720', 'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function targetWs() {
  for (let i = 0; i < 40; i += 1) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json`);
      const list = await res.json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch { /* not up yet */ }
    await sleep(250);
  }
  throw new Error('chrome debugging port never came up');
}

const ws = new WebSocket(await targetWs());
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let seq = 0;
const pending = new Map();
const consoleErrors = [];
const requests = [];
ws.addEventListener('message', (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  }
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    consoleErrors.push(JSON.stringify(msg.params.args));
  }
  if (msg.method === 'Runtime.exceptionThrown') {
    consoleErrors.push(msg.params.exceptionDetails?.text ?? 'exception');
  }
  if (msg.method === 'Network.requestWillBeSent') {
    requests.push(msg.params.request.url);
  }
});
function send(method, params = {}) {
  seq += 1;
  const id = seq;
  return new Promise((resolve) => {
    pending.set(id, resolve);
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const msg = await send('Runtime.evaluate', {
    expression, awaitPromise: true, returnByValue: true,
  });
  if (msg.result?.exceptionDetails) {
    throw new Error(JSON.stringify(msg.result.exceptionDetails));
  }
  return msg.result?.result?.value;
}

await send('Page.enable');
await send('Runtime.enable');
await send('Network.enable');
await send('Page.navigate', { url });
await sleep(1600);

const steps = [];
async function step(name, expression, wait = 500) {
  const value = await evaluate(expression);
  steps.push(`${name}: ${JSON.stringify(value)}`);
  await sleep(wait);
  return value;
}

await step('title visible', `document.body.innerText.includes('4,096-HARBOR CHART')`);
await step('click sail', `document.querySelector('[data-action="sail"]').click(), 'clicked'`, 800);
await step('draft shown', `!!document.querySelector('.draft-panel')`);
await step('draft pick via ArrowLeft key',
  `window.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft'})), 'key sent'`, 600);
await step('phase after draft', `window.__tideturn.ui.battle.phase`);
await step('select card key 1',
  `window.dispatchEvent(new KeyboardEvent('keydown',{key:'1'})), window.__tideturn.ui.selectedHand`, 300);
await step('place via ArrowUp key',
  `window.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowUp'})), window.__tideturn.ui.battle.table.map(c=>c.player?'Y':'-').join('')`, 400);
await step('mouse select affordable card',
  `(() => { const ui = window.__tideturn.ui; const i = ui.battle.player.hand.findIndex((uid, j) =>
      !document.querySelectorAll('[data-action="hand"]')[j].classList.contains('unaffordable'));
    document.querySelectorAll('[data-action="hand"]')[Math.max(0, i)].click();
    return window.__tideturn.ui.selectedHand; })()`, 300);
await step('mouse click east slot',
  `document.querySelector('[data-action="slot"][data-index="1"]').click(), window.__tideturn.ui.battle.table.map(c=>c.player?'Y':'-').join('')`, 400);
await step('captain key C',
  `window.dispatchEvent(new KeyboardEvent('keydown',{key:'c'})), window.__tideturn.ui.battle.player.abilityCooldown`, 400);
await step('help key H',
  `window.dispatchEvent(new KeyboardEvent('keydown',{key:'h'})), !!document.querySelector('.help-overlay')`, 300);
await step('close help',
  `window.dispatchEvent(new KeyboardEvent('keydown',{key:'h'})), !!document.querySelector('.help-overlay')`, 300);
await step('end turn Space',
  `window.dispatchEvent(new KeyboardEvent('keydown',{key:' '})), 'sent'`, 3500);
await step('round after resolve', `window.__tideturn.ui.battle.round`);
await step('phase after resolve', `window.__tideturn.ui.battle.phase`);
await step('log entries', `window.__tideturn.ui.battle.log.length`);

const external = requests.filter((u) => !u.startsWith('http://localhost') &&
  !u.startsWith('data:') && !u.startsWith('about:'));
console.log(steps.join('\n'));
console.log(`requests=${requests.length} external=${external.length} ${external.join(',')}`);
console.log(`consoleErrors=${consoleErrors.length} ${consoleErrors.join(' | ')}`);
ws.close();
proc.kill();
if (consoleErrors.length || external.length) process.exit(1);
console.log('BROWSER TEST PASS');
