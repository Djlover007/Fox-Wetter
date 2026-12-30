// Zeichnet den Wetter-Fuchs und sucht seine Kleidung passend zum Wetter aus.
(function(){
var O="#f0812b",D="#c9601a",W="#fff6ea",K="#3a2620";

function pick(c){
  var code=c.weather_code,t=c.apparent_temperature,gust=c.wind_gusts_10m||0,hour=parseInt(String(c.time||"").slice(11,13),10);
  var o={sky:"wolken",fall:"",acc:[]};
  var storm=code>=95,snow=(code>=71&&code<=77)||code===85||code===86,ice=code===56||code===57||code===66||code===67;
  var rain=storm||ice||(code>=51&&code<=65)||(code>=80&&code<=82),fog=code===45||code===48,clear=code<=1,windy=gust>=50;
  var night=c.is_day===0,sleep=hour>=22||hour<6;
  o.base=t<=3?"winter":t<=11?"jacke":t<=19?"pulli":t<=25?"shirt":"sommer";
  var tip={winter:"Brrr! Mütze, Schal und Handschuhe an.",jacke:"Frisch draußen, eine Jacke tut gut.",pulli:"Ein Pulli reicht heute.",shirt:"Angenehm, T-Shirt-Wetter!",sommer:"Heiß! Sonnenhut auf und viel trinken."}[o.base];
  if(snow){o.base="winter";o.boots=true;tip="Es schneit! Dick einpacken und Stiefel an."}
  else if(rain){
    o.cold=o.base==="winter"||o.base==="jacke";o.base="regen";o.boots=true;
    if(storm)tip="Gewitter! Ich bleibe heute lieber drinnen.";
    else if(ice)tip="Vorsicht, es kann spiegelglatt werden!";
    else if(windy)tip="Regen und Wind: Regenjacke an, der Schirm klappt um.";
    else{o.acc.push("schirm");tip="Regenjacke an und Schirm mitnehmen!"}
  }else if(windy)tip="Ganz schön windig, halt deine Mütze fest!";
  else if(fog){o.acc.push("laterne");tip="Dichter Nebel, ich nehme die Laterne mit."}
  else if(sleep&&o.base!=="winter"){o.acc.push("schlaf");tip="Gute Nacht! Ich hab schon die Schlafmütze auf."}
  else if(clear&&!night&&o.base!=="winter")o.acc.push("brille");
  o.windy=windy;o.scared=storm;o.asleep=o.acc.indexOf("schlaf")>=0;
  o.sky=storm?"gewitter":night?"nacht":fog?"nebel":snow?"schnee":rain?"regen":clear?"sonne":"wolken";
  o.fall=snow?"schnee":rain?"regen":"";
  o.tip=tip;
  return o;
}

function svg(o){
  var has=function(a){return o.acc.indexOf(a)>=0},s="";
  var coat={winter:"#2f6fb5",jacke:"#3f8f6b",pulli:"#b5475a",shirt:"#3aa6b9",sommer:"#ffd24d",regen:"#ffc91f"}[o.base];
  var dark={winter:"#24578f",jacke:"#2f7054",pulli:"#93364a",shirt:"#2c8999",sommer:"#eab52c",regen:"#e0a800"}[o.base];
  var short=o.base==="shirt"||o.base==="sommer",scarf=o.base==="winter"||o.base==="jacke"||(o.base==="regen"&&o.cold);
  var sc=o.base==="jacke"?"#f2b134":"#d8434e",sd=o.base==="jacke"?"#cf9019":"#b02f3a";
  s+='<svg viewBox="0 0 240 250" role="img" aria-label="Fuchs: '+o.tip.replace(/"/g,"")+'" class="fox'+(o.windy?" windy":"")+'">';
  s+='<ellipse cx="120" cy="238" rx="66" ry="8" fill="#000" opacity=".16"/>';
  // Schwanz
  s+='<g class="tail"><path d="M146 212C196 222 222 186 208 142C204 128 194 122 188 118C190 146 176 172 144 184Z" fill="'+O+'"/><path d="M208 142C204 128 194 122 188 118C188 130 186 140 182 149C191 146 201 147 209 152Z" fill="'+W+'"/></g>';
  // Schirmstock hinter der Pfote
  if(has("schirm"))s+='<path d="M46 34V196q0 10 9 10t9-9" fill="none" stroke="#6b4a35" stroke-width="5" stroke-linecap="round"/>';
  // Beine
  s+='<path d="M94 196h22v36H94zM124 196h22v36h-22z" fill="'+D+'"/>';
  if(o.boots){var b=o.base==="regen"?"#d8434e":"#7a4b2e";s+='<path d="M92 208h25v29H84q-2-11 8-13zM123 208h25v16q10 2 8 13h-33z" fill="'+b+'"/><path d="M92 208h25v5H92zM123 208h25v5h-25z" fill="#fff" opacity=".55"/>'}
  else s+='<ellipse cx="103" cy="232" rx="15" ry="7" fill="'+K+'"/><ellipse cx="137" cy="232" rx="15" ry="7" fill="'+K+'"/>';
  // Körper
  s+='<path d="M88 146Q120 130 152 146Q166 182 156 210Q120 222 84 210Q74 182 88 146Z" fill="'+coat+'"/>';
  s+='<path d="M83 203Q120 215 157 203L156 211Q120 223 84 211Z" fill="'+dark+'"/>';
  if(o.base==="winter"||o.base==="jacke"||o.base==="regen")s+='<path d="M120 142V215" stroke="'+dark+'" stroke-width="3"/><g fill="'+(o.base==="regen"?"#fff":"#f6e3b4")+'"><circle cx="127" cy="168" r="3.5"/><circle cx="127" cy="184" r="3.5"/><circle cx="127" cy="200" r="3.5"/></g>';
  if(o.base==="pulli")s+='<path d="M80 172h80M80 182h80" stroke="#ffd9c7" stroke-width="4" opacity=".85"/>';
  if(o.base==="shirt"||o.base==="sommer")s+='<path d="M120 170l5 10 11 1-8 8 2 11-10-5-10 5 2-11-8-8 11-1z" fill="#fff" opacity=".85"/>';
  // Arme
  var hand=o.base==="winter"?"#d8434e":K;
  function arm(up,flip){
    var p=up?"M94 154Q70 160 50 150":"M92 154Q74 172 76 192",e=up?[50,150]:[76,193];
    var g='<g'+(flip?' transform="matrix(-1 0 0 1 240 0)"':'')+'><path d="'+p+'" fill="none" stroke="'+(short?O:coat)+'" stroke-width="17" stroke-linecap="round"/>';
    if(short)g+='<path d="'+(up?"M94 154Q84 157 76 157":"M92 154Q85 161 81 170")+'" fill="none" stroke="'+coat+'" stroke-width="20" stroke-linecap="round"/>';
    return g+'<circle cx="'+e[0]+'" cy="'+e[1]+'" r="'+(o.base==="winter"?11:9.5)+'" fill="'+hand+'"/></g>';
  }
  s+=arm(has("schirm")||has("laterne"),false)+arm(false,true);
  if(has("laterne"))s+='<circle cx="48" cy="182" r="30" fill="#ffd76a" opacity=".35" class="glow"/><path d="M40 164q8-14 16 0" fill="none" stroke="#54422f" stroke-width="3"/><rect x="36" y="164" width="24" height="32" rx="5" fill="#54422f"/><rect x="40" y="169" width="16" height="22" rx="3" fill="#ffe08a"/>';
  // Kopf
  s+='<g class="head">';
  s+='<path d="M66 78L62 22Q64 16 70 20L108 50ZM174 78L178 22Q176 16 170 20L132 50Z" fill="'+O+'"/><path d="M72 62L70 32L92 50ZM168 62L170 32L148 50Z" fill="'+K+'"/>';
  s+='<path d="M120 42C158 42 180 66 184 98C172 104 158 128 138 141Q120 150 102 141C82 128 68 104 56 98C60 66 82 42 120 42Z" fill="'+O+'"/>';
  s+='<path d="M56 98C74 92 100 98 120 122C140 98 166 92 184 98C172 104 158 128 138 141Q120 150 102 141C82 128 68 104 56 98Z" fill="'+W+'"/>';
  if(o.asleep)s+='<path d="M84 90q9 8 18 0M138 90q9 8 18 0" fill="none" stroke="'+K+'" stroke-width="4" stroke-linecap="round"/>';
  else if(!has("brille")){var r=o.scared?10:7.5;s+='<g class="eyes"><ellipse cx="93" cy="88" rx="'+(r-1)+'" ry="'+r+'" fill="'+K+'"/><ellipse cx="147" cy="88" rx="'+(r-1)+'" ry="'+r+'" fill="'+K+'"/><circle cx="95.5" cy="85" r="2.6" fill="#fff"/><circle cx="149.5" cy="85" r="2.6" fill="#fff"/></g>'}
  s+='<path d="M110 118q10-6 20 0q-2 10-10 12q-8-2-10-12z" fill="'+K+'"/>';
  s+=o.scared?'<ellipse cx="120" cy="138" rx="5" ry="4" fill="'+K+'"/>':'<path d="M110 134q5 5 10 0q5 5 10 0" fill="none" stroke="'+K+'" stroke-width="3" stroke-linecap="round"/>';
  if(has("brille"))s+='<path d="M64 80h112" stroke="#1d2530" stroke-width="5"/><path d="M72 80h42q0 24-21 24t-21-24zM126 80h42q0 24-21 24t-21-24z" fill="#1d2530"/><path d="M80 85l10 0-7 9zM134 85l10 0-7 9z" fill="#fff" opacity=".35"/>';
  // Kopfbedeckung
  if(o.base==="winter")s+='<circle cx="120" cy="14" r="12" fill="#fff"/><path d="M76 58Q80 20 120 20Q160 20 164 58Z" fill="#d8434e"/><path d="M96 26q-7 14-8 30M120 20v36M144 26q7 14 8 30" stroke="#b02f3a" stroke-width="3" fill="none"/><rect x="70" y="52" width="100" height="16" rx="8" fill="#fff"/>';
  if(o.base==="regen")s+='<path d="M80 56Q84 18 120 18Q156 18 160 56Z" fill="#ffc91f"/><path d="M58 64Q64 50 120 50Q176 50 182 64Q150 58 120 58Q90 58 58 64Z" fill="#e0a800"/>';
  if(o.base==="sommer"&&!has("schlaf"))s+='<path d="M84 52Q86 20 120 20Q154 20 156 52Z" fill="#f3dca2"/><path d="M84 44Q120 36 156 44V53H84Z" fill="#d8434e"/><ellipse cx="120" cy="55" rx="72" ry="9" fill="#e6c883"/>';
  if(has("schlaf"))s+='<path d="M78 58Q88 14 132 14Q176 18 192 62Q166 36 160 58Z" fill="#6d7fd6"/><circle cx="193" cy="68" r="9" fill="#fff"/><rect x="72" y="51" width="96" height="14" rx="7" fill="#fff"/>';
  s+='</g>';
  // Schal vor dem Kinn
  if(scarf)s+='<g class="scarf"><path d="M138 152L150 194L134 198L126 156Z" fill="'+sd+'"/></g><path d="M86 143Q120 162 154 143Q160 152 154 159Q120 176 86 159Q80 152 86 143Z" fill="'+sc+'"/>';
  if(has("schirm"))s+='<path d="M-14 42Q-6 -2 46 -4Q98 -2 106 42Q96 32 86 42Q76 32 66 42Q56 32 46 42Q36 32 26 42Q16 32 6 42Q-4 32 -14 42Z" fill="#3b7fd0"/><path d="M26 42Q28 8 46 -4Q64 8 66 42Q56 32 46 42Q36 32 26 42Z" fill="#6aa6ea"/><circle cx="46" cy="-6" r="3.5" fill="#6b4a35"/>';
  if(o.asleep)s+='<g fill="#fff" font-family="sans-serif" font-weight="700" class="zz"><text x="200" y="44" font-size="20">z</text><text x="214" y="26" font-size="26">Z</text></g>';
  return s+'</svg>';
}

function scene(o){
  var h='<div class="scene sky-'+o.sky+'" aria-hidden="false">',i;
  if(o.sky==="sonne")h+='<div class="sun"></div>';
  if(o.sky==="nacht")h+='<div class="moon"></div><div class="stars"></div>';
  if(/wolken|regen|gewitter|schnee|nebel/.test(o.sky))h+='<div class="cloud c1"></div><div class="cloud c2"></div>';
  if(o.sky==="gewitter")h+='<div class="flash"></div><svg class="bolt" viewBox="0 0 40 70"><path d="M24 0L4 38h13L10 70 36 26H22z" fill="#ffe14d"/></svg>';
  h+=svg(o);
  if(o.fall)for(i=0;i<26;i++)h+='<i class="'+(o.fall==="schnee"?"flake":"drop")+'" style="left:'+((i*61+(i*i*7)%23)%100)+'%;animation-delay:-'+((i*1.93+(i*i)%7*0.31)%5).toFixed(2)+'s"></i>';
  if(o.sky==="nebel")h+='<div class="mist"></div>';
  return h+'</div>';
}
window.Fox={pick:pick,svg:svg,scene:scene};
})();
