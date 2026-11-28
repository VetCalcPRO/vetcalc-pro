//========== DATA ==========

function dtlCalc(){
  var denom = parseFloat(document.getElementById('dtlDenom').value)||1;
  var times = parseFloat(document.getElementById('dtlTimes').value)||1;
  var days  = parseInt(document.getElementById('dtlDays').value)||0;
  var el = document.getElementById('dtlTotal');
  if(!el) return;
  if(!days || days < 1){ el.textContent='—'; return; }
  var total = Math.ceil((1/denom) * times * days);
  el.textContent = total;
}


function tcClear(){
  document.getElementById('tcDays').value='';
  document.getElementById('tcResult').style.display='none';
  document.getElementById('tcEmpty').style.display='';
}
function tcCalc(){
  var denom = parseInt(document.getElementById('tcDenom').value)||1;
  var times = parseFloat(document.getElementById('tcTimes').value)||1;
  var days  = parseInt(document.getElementById('tcDays').value)||0;
  var res = document.getElementById('tcResult');
  var emp = document.getElementById('tcEmpty');
  if(!days || days < 1){
    res.style.display='none'; emp.style.display=''; return;
  }
  // メイン結果
  var total = (1/denom) * times * days;
  document.getElementById('tcTotal').textContent = total.toFixed(1).replace(/\.0$/,'');
  var fracLabel = denom===1?'1錠':('1/'+denom+'錠');
  document.getElementById('tcBreakdown').textContent =
    fracLabel + ' × ' + (times===0.5?'EOD':times+'回/日') + ' × ' + days + '日';
  res.style.display=''; emp.style.display='none';
}
