// VetCalc PRO - アクセス集計（GoatCounter）
// 送るもの：起動（app/web）・版数・切り替えた動物種だけ。体重・薬剤・用量・保存データは送らない
// 集計の停止：about.html のボタン（localStorage 'skipgc'='t'。count.v5.js が見て送信しない）
(function(){
  var ENDPOINT = 'https://vetcalcpro.goatcounter.com/count'; // 登録したコードに合わせる
  var SP_KEY = {'犬':'dog','猫':'cat','ウサギ':'rabbit','フェレット':'ferret',
                'モルモット':'guineapig','ハリネズミ':'hedgehog','ハムスター':'hamster'};
  var queue = [], ready = false, seenSp = {};
  var lastSp = (window.st && st.sp) || null; // 起動時の既定の種は数えない

  window.goatcounter = {no_onload: true, no_events: true, endpoint: ENDPOINT};

  function send(v){ try{ window.goatcounter.count(v); }catch(e){} }
  function hit(v){ if(ready) send(v); else queue.push(v); }

  function isApp(){
    try{
      return (window.matchMedia && matchMedia('(display-mode: standalone)').matches)
          || navigator.standalone === true;
    }catch(e){ return false; }
  }
  function ver(){
    var el = document.querySelector('.ver-tag');
    return el ? el.textContent.trim() : 'unknown';
  }

  // 起動：1回だけ
  hit({path: isApp() ? '/app' : '/web'});
  hit({path: 'ver-' + ver(), title: ver(), event: true, referrer: ''});

  // 動物種：このセッションで初めて切り替えた種だけ
  window.vcpGcSp = function(sp){
    if(lastSp === null){ lastSp = sp; return; }
    if(sp === lastSp) return;
    lastSp = sp;
    if(seenSp[sp]) return;
    seenSp[sp] = 1;
    hit({path: 'sp-' + (SP_KEY[sp] || 'other'), title: sp, event: true, referrer: ''});
  };

  var s = document.createElement('script');
  s.async = true;
  s.src = 'src/count.v5.js';
  s.onload = function(){
    ready = true;
    for(var i = 0; i < queue.length; i++) send(queue[i]);
    queue = [];
  };
  document.head.appendChild(s);
})();
