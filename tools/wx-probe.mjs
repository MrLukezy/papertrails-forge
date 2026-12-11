// 探针：连接微信开发者工具自动化端口，读取小游戏启动状态与控制台
import automator from 'miniprogram-automator';

const wsEndpoint = 'ws://127.0.0.1:9420';
const mini = await automator.connect({ wsEndpoint });
console.log('[probe] connected');

const logs = [];
mini.on('console', (msg) => {
  const args = (msg.args || []).map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ');
  logs.push(`[${msg.type}] ${args}`);
});

await new Promise((r) => setTimeout(r, 4000));

const state = await mini.evaluate(() => {
  return {
    ready: !!window.__ready,
    bootError: window.__bootError || null,
    hasPt: !!window.__pt,
    state: window.__pt ? window.__pt.state() : null,
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
    adapter: !!globalThis.__wxAdapter,
  };
}).catch((e) => ({ evalError: String(e && e.message || e) }));

console.log('[probe] state:', JSON.stringify(state, null, 2));
console.log('[probe] console logs:\n' + (logs.join('\n') || '(none)'));

await mini.screenshot({ path: 'D:\\papertrails\\logs\\wx-auto-1.png' }).catch((e) => console.log('[probe] screenshot fail:', String(e.message || e)));
await mini.disconnect();