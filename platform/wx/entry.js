// 微信小游戏入口：先补 polyfill，再装适配层，最后加载与网页版完全相同的游戏代码
import './polyfill.js';
import './adapter.js';
import '../../js/game.js';