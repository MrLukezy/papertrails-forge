import {startGame} from './game.js';
import {mountGM} from './gm.js';
import {LanternCloud} from './lantern-cloud.js';

const gm = document.documentElement.hasAttribute('data-gm') || new URLSearchParams(location.search).get('gm') === '1';
startGame(game => {
  if(window.__PAPERDESIGN__)game.cloud=new LanternCloud(game);
  if(gm)return mountGM(game);
  // 从正篇另开工具时沿用正在走的路和种子，原窗口仍保留在原地。
  window.addEventListener('keydown', e => {
    if (e.key !== 'F8' || e.repeat) return;
    e.preventDefault();
    const url = new URL(location.href);
    url.search = '?gm=1';
    if (game.story) {
      url.searchParams.set('page', game.story.page);
      url.searchParams.set('seed', game.story.land?.id??game.story.seed);
    }
    window.open(url.href,'_blank','noopener');
  });
});
