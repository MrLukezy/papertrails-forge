// 激励广告：微信用 wx.createRewardedVideoAd；web/未配置广告位时用"模拟广告"倒计时兜底。
// 真实上线需在 MP 后台开通流量主并填入 adUnitId。
export const AD_UNIT_ID = ''; // TODO: 填入微信激励视频广告位 id

let _wxAd = null;

export function rewardedAvailable() {
  return typeof wx !== 'undefined' && !!wx.createRewardedVideoAd && !!AD_UNIT_ID;
}

/** onReward: 完整看完；onFail: 取消/失败/不可用 */
export function showRewardedAd(onReward, onFail) {
  if (rewardedAvailable()) {
    try {
      if (!_wxAd) {
        _wxAd = wx.createRewardedVideoAd({ adUnitId: AD_UNIT_ID });
        _wxAd.onClose((res) => {
          if (res && res.isEnded) onReward();
          else onFail();
        });
        _wxAd.onError(() => onFail());
      }
      _wxAd.load().then(() => _wxAd.show()).catch(() => onFail());
      return;
    } catch (e) { /* fall through to mock */ }
  }
  // web / 未配置：模拟广告（明确标注），3 秒后发放
  mockAd(onReward);
}

function mockAd(onReward) {
  const el = document.getElementById('ad-mask');
  if (!el) { onReward(); return; }
  const count = el.querySelector('#ad-count');
  el.classList.add('on');
  let t = 3;
  if (count) count.textContent = `${t}s`;
  const id = setInterval(() => {
    t--;
    if (count) count.textContent = `${t}s`;
    if (t <= 0) {
      clearInterval(id);
      el.classList.remove('on');
      onReward();
    }
  }, 1000);
}