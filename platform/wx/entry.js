// 微信小游戏入口：先补 polyfill，再装适配层，最后加载与网页版完全相同的游戏代码
import './polyfill.js';
import './adapter.js';
import {startGame} from '../../js/game.js';
import {LanternCloud} from '../../js/lantern-cloud.js';
import {paperLoading} from './hud.js';
import {requestPage} from './paperdesign-request.js';

// 随包试玩从启动到通册始终使用同一份正篇，避免混入服务器上另一版的对白和编队。
const bundledPreview=typeof __PT_BUNDLED_PREVIEW__!=='undefined'&&__PT_BUNDLED_PREVIEW__;
if(!bundledPreview&&typeof wx.request==='function'){
  startGame(game=>{
    window.paperLoading=paperLoading;
    game.cloud=new LanternCloud(game,requestPage);
  });
}else startGame();
