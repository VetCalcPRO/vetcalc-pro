// VetCalc PRO - アクセス集計（GoatCounter）
// 送るもの：起動（app/web）・版数・切り替えた動物種・使った機能・開いた薬（薬の番号）・
//           検索の当たり外れ・薬を追加／編集したかどうか だけ。
//           体重・用量・検索した文字・自分で入力した文字・保存データは送らない
// 本体のコードには触らない：本体の関数を外から包み、元の処理が終わってから数える（数える側の失敗は握りつぶす）
// 集計の停止：about.html のボタン（localStorage 'skipgc'='t'。count.v5.js が見て送信しない）
(function(){
  var ENDPOINT = 'https://vetcalcpro.goatcounter.com/count'; // 登録したコードに合わせる
  var SP_KEY = {'犬':'dog','猫':'cat','ウサギ':'rabbit','フェレット':'ferret',
                'モルモット':'guineapig','ハリネズミ':'hedgehog','ハムスター':'hamster'};
  var queue = [], ready = false, seen = {};
  var lastSp = (window.st && st.sp) || null; // 起動時の既定の種は数えない

  window.goatcounter = {no_onload: true, no_events: true, endpoint: ENDPOINT};

  function send(v){ try{ window.goatcounter.count(v); }catch(e){} }
  function hit(v){ if(ready) send(v); else queue.push(v); }
  // イベントはセッション中に同じ名前を1回だけ送る（「何回押したか」ではなく「使ったか」を数える）
  function once(path, title){
    if(seen[path]) return;
    seen[path] = 1;
    hit({path: path, title: title || path, event: true, referrer: ''});
  }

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

  // 動物種：このセッションで初めて切り替えた種だけ（render() から呼ばれる）
  window.vcpGcSp = function(sp){
    if(lastSp === null){ lastSp = sp; return; }
    if(sp === lastSp) return;
    lastSp = sp;
    once('sp-' + (SP_KEY[sp] || 'other'), sp);
  };

  // 本体の関数を包む：元の処理を先に行い、その後で数える
  function wrap(fn, track){
    var orig = window[fn];
    if(typeof orig !== 'function') return;
    window[fn] = function(){
      var r = orig.apply(this, arguments);
      try{ track.apply(null, arguments); }catch(e){}
      return r;
    };
  }
  function toolName(id){
    var list = window.CALC_TOOLS || [];
    for(var i = 0; i < list.length; i++){ if(list[i] && list[i].id === id) return list[i].name; }
    return null;
  }
  function masterDrug(id){
    var m = window.MASTER || [];
    for(var i = 0; i < m.length; i++){ if(m[i] && m[i].id === id) return m[i]; }
    return null;
  }

  // 計算ツール（固定の ID だけ送る）
  wrap('openCalcTool', function(id){
    var name = toolName(id);
    if(name) once('tool-' + id, name); else once('tool-other', 'その他のツール');
  });
  wrap('openCRI',        function(){ once('tool-cri', 'CRI'); });
  wrap('openHM',         function(){ once('tool-diet', 'VetCalc Diet'); });
  wrap('openDDx',        function(){ once('tool-ddx', '鑑別診断'); });
  wrap('openGammaSheet', function(){ once('tool-gamma', 'γ計算'); });
  // Nurse モード（開いた時だけ）
  wrap('toggleEasyMode', function(){ if(window.easySt && easySt.open) once('nurse', 'Nurseモード'); });
  // プロトコル実行（プロトコル名は自分で付ける文字なので送らない）
  wrap('openProtoRun',   function(){ once('proto-run', 'プロトコル実行'); });
  // 注射・内服・外用・計算の切り替え
  wrap('setMode', function(m){
    if(window.MODE_CFG && MODE_CFG[m]) once('mode-' + m, m);
  });
  // 薬の詳細：本体のデータベースにある薬は番号と名前（公開データ）、自分で追加した薬は「自作」とだけ
  wrap('openDetail', function(idx){
    var d = window.DRUGS && DRUGS[idx];
    if(!d) return;
    var m = d.id ? masterDrug(d.id) : null;
    if(m) once('drug-' + m.id, m.name); else once('drug-own', '自作の薬');
  });

  // 薬の追加・編集：したかどうかだけ（中身は送らない）。実際に増えた・変わった時だけ数える
  function wrapSave(fn, snap, path, title){
    var orig = window[fn];
    if(typeof orig !== 'function') return;
    window[fn] = function(){
      var b = null;
      try{ b = snap(); }catch(e){}
      var r = orig.apply(this, arguments);
      try{ if(b !== null && snap() !== b) once(path, title); }catch(e){}
      return r;
    };
  }
  wrap('openEasyAdd', function(){ once('add-open', '追加画面を開いた'); });
  wrapSave('eaCommit', function(){ return DRUGS.length; }, 'add-saved', '薬を追加した');
  wrapSave('saveAdd',  function(){ return DRUGS.length; }, 'add-saved', '薬を追加した');
  wrapSave('saveEdit', function(){ return JSON.stringify(DRUGS[editIdx]); }, 'edit-saved', '薬を編集した');

  // 検索：検索した文字は送らない。
  //   見つかった／登録はあるが条件で非表示／見つからない、をそれぞれセッション1回だけ送る。
  //   見つからない時、下の「未収録の薬の候補」に合えば、その番号だけを送る（一覧に無い文字は何も送らない）
  var WANT = [
    ['ponazuril','ポナズリル',['ポナズリル','ponazuril','マーキス']],
    ['toltrazuril','トルトラズリル（バイコックス）',['トルトラズリル','バイコックス','toltrazuril','baycox']],
    ['deslorelin','デスロレリン（スプレロリン）',['デスロレリン','スプレロリン','deslorelin','suprelorin']],
    ['leuprorelin','リュープロレリン（リュープリン）',['リュープロレリン','リュープリン','leuprolide','leuprorelin']],
    ['hcg','hCG（ゴナトロピン）',['hcg','ゴナトロピン','ヒト絨毛性性腺刺激ホルモン']],
    ['simethicone','ジメチコン（ガスコン）',['ジメチコン','シメチコン','ガスコン','simethicone','dimethicone']],
    ['oxytetracycline','オキシテトラサイクリン（テラマイシン）',['オキシテトラサイクリン','テラマイシン','oxytetracycline']],
    ['ceftazidime','セフタジジム（モダシン）',['セフタジジム','モダシン','ceftazidime']],
    ['benzathine_pcg','ベンジルペニシリンベンザチン',['ベンザチン','benzathine']],
    ['thiamazole','チアマゾール（メルカゾール）',['チアマゾール','メチマゾール','メルカゾール','thiamazole','methimazole','felimazole']],
    ['levothyroxine','レボチロキシン（チラーヂン）',['レボチロキシン','チラーヂン','チラージン','levothyroxine','thyroxine']],
    ['trilostane','トリロスタン（アドレスタン）',['トリロスタン','アドレスタン','ベトリル','trilostane','vetoryl']],
    ['mitotane','ミトタン（オペプリム）',['ミトタン','オペプリム','mitotane']],
    ['docp','DOCP（ジゴラン）',['docp','ジゴラン','デスオキシコルチコステロン','zycortal','percorten']],
    ['cabergoline','カベルゴリン（カバサール）',['カベルゴリン','カバサール','cabergoline']],
    ['desmopressin','デスモプレシン（DDAVP）',['デスモプレシン','ddavp','desmopressin','ミニリンメルト']],
    ['ppa','フェニルプロパノールアミン（プロイン）',['フェニルプロパノールアミン','プロイン','proin','phenylpropanolamine']],
    ['estriol','エストリオール（インキュリン）',['エストリオール','インキュリン','incurin','estriol']],
    ['pzi','PZI インスリン（プロジンク）',['プロジンク','prozinc','pzi']],
    ['telmisartan','テルミサルタン（セミントラ）',['テルミサルタン','セミントラ','telmisartan','semintra']],
    ['beraprost','ベラプロスト（ラプロス）',['ベラプロスト','ラプロス','ケアロード','beraprost']],
    ['clopidogrel','クロピドグレル（プラビックス）',['クロピドグレル','プラビックス','clopidogrel']],
    ['rivaroxaban','リバーロキサバン（イグザレルト）',['リバーロキサバン','イグザレルト','rivaroxaban']],
    ['k_gluconate','グルコン酸カリウム（グルコンサンK）',['グルコン酸カリウム','グルコンサン','アスパラk','アスパラギン酸カリウム']],
    ['phos_binder','リン吸着剤（レンジアレン等）',['レンジアレン','セベラマー','炭酸ランタン','ホスレノール','リン吸着']],
    ['prazosin','プラゾシン（ミニプレス）',['プラゾシン','ミニプレス','prazosin']],
    ['phenoxybenzamine','フェノキシベンザミン',['フェノキシベンザミン','phenoxybenzamine']],
    ['trazodone','トラゾドン（デジレル）',['トラゾドン','デジレル','レスリン','trazodone']],
    ['fluoxetine','フルオキセチン',['フルオキセチン','fluoxetine','reconcile']],
    ['amitriptyline','アミトリプチリン（トリプタノール）',['アミトリプチリン','トリプタノール','amitriptyline']],
    ['amantadine','アマンタジン（シンメトレル）',['アマンタジン','シンメトレル','amantadine']],
    ['grapiprant','グラピプラント（ガリプラント）',['グラピプラント','ガリプラント','galliprant','grapiprant']],
    ['dexmedetomidine','デクスメデトミジン（デクスドミトール）',['デクスメデトミジン','デクスドミトール','プレセデックス','dexmedetomidine']],
    ['naloxone','ナロキソン',['ナロキソン','naloxone']],
    ['flumazenil','フルマゼニル（アネキセート）',['フルマゼニル','アネキセート','flumazenil']],
    ['ondansetron','オンダンセトロン（ゾフラン）',['オンダンセトロン','ゾフラン','ondansetron']],
    ['ca_gluconate','グルコン酸カルシウム（カルチコール）',['グルコン酸カルシウム','カルチコール','calcium gluconate']],
    ['glucose50','ブドウ糖（50%）',['ブドウ糖','グルコース','glucose','dextrose']],
    ['bicarbonate','炭酸水素ナトリウム（メイロン）',['炭酸水素ナトリウム','メイロン','重炭酸','bicarbonate']],
    ['mgso4','硫酸マグネシウム',['硫酸マグネシウム','マグネゾール','magnesium sulfate']],
    ['acetylcysteine','アセチルシステイン',['アセチルシステイン','acetylcysteine']],
    ['activated_charcoal','活性炭（薬用炭）',['活性炭','薬用炭','charcoal']],
    ['apomorphine','アポモルヒネ',['アポモルヒネ','apomorphine']],
    ['penicillamine','ペニシラミン（メタルカプターゼ）',['ペニシラミン','メタルカプターゼ','penicillamine']],
    ['famciclovir','ファムシクロビル（ファムビル）',['ファムシクロビル','ファムビル','famciclovir']],
    ['terbinafine','テルビナフィン（ラミシール）',['テルビナフィン','ラミシール','terbinafine']],
    ['fluralaner','フルララネル（ブラベクト）',['フルララネル','ブラベクト','bravecto','fluralaner']],
    ['afoxolaner','アフォキソラネル（ネクスガード）',['アフォキソラネル','ネクスガード','nexgard','afoxolaner']],
    ['sarolaner','サロラネル（シンパリカ）',['サロラネル','シンパリカ','simparica','sarolaner']],
    ['lotilaner','ロチラネル（クレデリオ）',['ロチラネル','クレデリオ','credelio','lotilaner']],
    ['vincristine','ビンクリスチン（オンコビン）',['ビンクリスチン','オンコビン','vincristine']],
    ['cyclophosphamide','シクロホスファミド（エンドキサン）',['シクロホスファミド','エンドキサン','cyclophosphamide']],
    ['doxorubicin','ドキソルビシン（アドリアシン）',['ドキソルビシン','アドリアシン','doxorubicin']],
    ['carboplatin','カルボプラチン（パラプラチン）',['カルボプラチン','パラプラチン','carboplatin']],
    ['lomustine','ロムスチン（CCNU）',['ロムスチン','ccnu','lomustine']],
    ['chlorambucil','クロラムブシル（リューケラン）',['クロラムブシル','リューケラン','chlorambucil']],
    ['asparaginase','L-アスパラギナーゼ（ロイナーゼ）',['アスパラギナーゼ','ロイナーゼ','asparaginase']],
    ['toceranib','トセラニブ（パラディア）',['トセラニブ','パラディア','palladia','toceranib']],
    ['methotrexate','メトトレキサート',['メトトレキサート','methotrexate']],
    ['isoflurane','イソフルラン',['イソフルラン','isoflurane','イソフル']],
    ['sevoflurane','セボフルラン',['セボフルラン','sevoflurane','セボフレン']],
    ['rocuronium','ロクロニウム（エスラックス）',['ロクロニウム','エスラックス','rocuronium']]
  ];
  function norm(x){
    var t = String(x || '');
    try{ t = t.normalize('NFKC'); }catch(e){}
    t = t.toLowerCase().replace(/[\u3041-\u3096]/g, function(c){ return String.fromCharCode(c.charCodeAt(0) + 0x60); });
    return t.replace(/[\s・]/g, '');
  }
  var WANT_N = [];
  for(var wi = 0; wi < WANT.length; wi++){
    var al = [];
    for(var wj = 0; wj < WANT[wi][2].length; wj++) al.push(norm(WANT[wi][2][wj]));
    WANT_N.push([WANT[wi][0], WANT[wi][1], al]);
  }
  function wantOf(q){
    for(var i = 0; i < WANT_N.length; i++){
      var al = WANT_N[i][2];
      for(var j = 0; j < al.length; j++){
        if(q.indexOf(al[j]) >= 0 || (q.length >= 3 && al[j].indexOf(q) === 0)) return WANT_N[i];
      }
    }
    return null;
  }
  var qTimer = null;
  function checkSearch(){
    if(!window.st || st.mode === 'calc') return;
    var raw = String(st.q || '');
    var q = norm(raw);
    if(q.length < 2) return;
    if(document.querySelectorAll('#grid [data-i]').length > 0){ once('search-hit', '検索：見つかった'); return; }
    var exists = false;
    try{ exists = typeof window.drugExistsAnywhere === 'function' && drugExistsAnywhere(raw.trim()); }catch(e){}
    if(exists){ once('search-hidden', '検索：登録はあるが条件で非表示'); return; }
    once('search-miss', '検索：見つからない');
    var w = wantOf(q);
    if(w) once('want-' + w[0], w[1]);
  }
  wrap('render', function(){
    if(qTimer){ clearTimeout(qTimer); qTimer = null; }
    if(!(window.st && st.q)) return;
    qTimer = setTimeout(function(){ try{ checkSearch(); }catch(e){} }, 1500);
  });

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
