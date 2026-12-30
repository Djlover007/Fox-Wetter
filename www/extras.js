// Regenradar und Unwetterwarnungen
var FoxExtra=(function(){
var map,base,marker,frames=[],idx=0,timer=null,source="",place=null,run=0;
function hhmm(ms){return new Date(ms).toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit"})}
function inGermany(p){return p.lat>47.2&&p.lat<55.1&&p.lon>5.8&&p.lon<15.1}

/* ---------- Warnungen (DWD über Bright Sky) ---------- */
var RANK={minor:1,moderate:2,severe:3,extreme:4};
function nice(s){s=String(s||"Wetterwarnung").toLowerCase();return s.replace(/(^|[\s\-(\/])([a-zäöü])/g,function(m,a,b){return a+b.toUpperCase()}).replace(/\b(Und|Mit|Vor|Von)\b/g,function(m){return m.toLowerCase()})}
function when(s){var d=new Date(s);return d.toLocaleDateString("de-DE",{weekday:"short"})+" "+hhmm(d)}
function warnings(p,box){
  return fetch("https://api.brightsky.dev/alerts?lat="+p.lat+"&lon="+p.lon).then(function(r){
    if(r.status===404)return {alerts:[]};
    if(!r.ok)throw 0;
    return r.json();
  }).then(function(d){
    var now=Date.now();
    var l=(d.alerts||[]).filter(function(a){return a.status!=="test"&&!(a.expires&&new Date(a.expires)<now)});
    l.sort(function(a,b){return (RANK[b.severity]||0)-(RANK[a.severity]||0)});
    box.innerHTML=l.map(function(a){
      var sev=RANK[a.severity]?a.severity:"minor";
      return '<details class="warn '+sev+'"><summary><b>⚠️ '+esc(nice(a.event_de))+'</b><small>'+(a.onset?'ab '+when(a.onset):'')+(a.expires?' bis '+when(a.expires):'')+' · Details antippen</small></summary><p>'+esc(a.description_de||a.headline_de||"")+'</p>'+(a.instruction_de?'<p>'+esc(a.instruction_de)+'</p>':'')+'</details>';
    }).join("");
  }).catch(function(){box.innerHTML='<p class="note">Unwetterwarnungen konnten gerade nicht geladen werden.</p>'});
}

/* ---------- Meldungen aufs Handy ---------- */
function isApp(){return !!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform()&&window.Capacitor.nativePromise)}
function native(m,o){return window.Capacitor.nativePromise("FoxWarn",m,o||{})}
function on(){try{return localStorage.getItem("fox_push")==="1"}catch(e){return false}}
function setOn(v){try{localStorage.setItem("fox_push",v?"1":"0")}catch(e){}}
function pushBox(p,box){
  if(!isApp()){box.innerHTML="";return}
  var de=inGermany(p);
  box.innerHTML='<label class="push"><span><b>Unwetter-Meldungen</b><small id="pushtxt"></small></span><input type="checkbox" id="pushsw"></label>';
  var sw=$("pushsw"),tx=$("pushtxt");
  function text(){tx.textContent=(on()?"An für "+p.name:"Meldung aufs Handy bei Gewitter, Glätte und Unwetter")+(de?"":". Warnungen gibt es nur für Deutschland.")}
  sw.checked=on();text();
  sw.onchange=function(){
    if(!sw.checked){setOn(false);text();native("disable").catch(function(){});return}
    sw.disabled=true;
    native("enable",{name:p.name,lat:p.lat,lon:p.lon}).then(function(r){
      sw.disabled=false;setOn(!!r.granted);sw.checked=!!r.granted;text();
      if(!r.granted)tx.textContent="Bitte in den Handy-Einstellungen Benachrichtigungen für Fox Wetter erlauben.";
    }).catch(function(){sw.disabled=false;sw.checked=false;tx.textContent="Konnte nicht eingeschaltet werden."});
  };
  if(on())native("setPlace",{name:p.name,lat:p.lat,lon:p.lon}).catch(function(){});
}

/* ---------- Radar ---------- */
function stop(){clearInterval(timer);timer=null;$("rplay").textContent="▶"}
function info(t){$("rinfo").textContent=t}
function show(i){
  if(!frames.length)return;
  idx=(i+frames.length)%frames.length;
  var f=frames[idx],nx=frames[(idx+1)%frames.length];
  [f,nx].forEach(function(x){if(!map.hasLayer(x.layer)){x.layer.setOpacity(0);x.layer.addTo(map)}});
  frames.forEach(function(x){if(x!==f)x.layer.setOpacity(0)});
  f.layer.setOpacity(.72);
  $("rslide").value=idx;
  var m=Math.round((f.t-Date.now())/60000),lab=Math.abs(m)<15?"jetzt":m<0?"vor "+(-m)+" Min.":"Vorhersage, in "+m+" Min.";
  $("rtime").innerHTML=hhmm(f.t)+" Uhr <small>"+lab+"</small>";
}
function setFrames(l,start){
  frames.forEach(function(x){map.removeLayer(x.layer)});
  frames=l;$("rslide").max=Math.max(0,l.length-1);$("rslide").disabled=$("rplay").disabled=!l.length;
  if(l.length)show(start);else $("rtime").textContent="";
}
function useDwd(my){
  // 10 Minuten Abstand, damit das Bild beim DWD sicher schon fertig ist
  var step=900000,t0=Math.floor((Date.now()-600000)/300000)*300000,l=[],ok=false,bad=0,i;
  for(i=-4;i<=8;i++)l.push({t:t0+i*step,layer:L.tileLayer.wms("https://maps.dwd.de/geoserver/dwd/wms",{layers:"Niederschlagsradar",format:"image/png",transparent:true,version:"1.3.0",tileSize:512,opacity:0,zIndex:5,time:new Date(t0+i*step).toISOString(),attribution:"Radar: Deutscher Wetterdienst"})});
  var n=l[4].layer;
  n.on("tileload",function(){ok=true});
  n.on("tileerror",function(){bad++;if(!ok&&bad===1)setTimeout(function(){if(my===run&&!ok)useRainviewer(my)},1500)});
  source="dwd";info("Eine Stunde zurück, zwei Stunden Vorhersage");
  setFrames(l,4);
}
function useRainviewer(my){
  source="rv";info("Lade Radarbilder …");setFrames([],0);stop();
  fetch("https://api.rainviewer.com/public/weather-maps.json").then(function(r){return r.json()}).then(function(d){
    if(my!==run)return;
    var l=((d.radar||{}).past||[]).map(function(f){return {t:f.time*1000,layer:L.tileLayer(d.host+f.path+"/256/{z}/{x}/{y}/2/1_1.png",{maxNativeZoom:7,opacity:0,zIndex:5,attribution:'Weather data by <a href="https://www.rainviewer.com/">RainViewer</a>'})}});
    if(!l.length)throw 0;
    info("Die letzten zwei Stunden (hier ohne Vorhersage)");
    setFrames(l,l.length-1);
  }).catch(function(){if(my===run)info("Das Radar ist gerade nicht erreichbar. Bitte später noch einmal versuchen.")});
}
function open(p){
  place=p;$("radar").hidden=false;history.pushState({radar:1},"");
  if(!map){
    map=L.map("map",{minZoom:4,maxZoom:11,zoomControl:false});
    map.attributionControl.setPrefix(false);
    base=L.tileLayer("https://sgx.geodatenzentrum.de/wmts_topplus_open/tile/1.0.0/web_grau/default/WEBMERCATOR/{z}/{y}/{x}.png",{attribution:'Karte: © <a href="https://www.bkg.bund.de/">BKG</a> ('+new Date().getFullYear()+') <a href="https://www.govdata.de/dl-de/by-2-0">dl-de/by-2-0</a>, <a href="https://sgx.geodatenzentrum.de/web_public/gdz/datenquellen/datenquellen_topplusopen.html">Datenquellen</a>'}).addTo(map);
    marker=L.circleMarker([p.lat,p.lon],{radius:9,color:"#fff",weight:3,fillColor:"#d9651a",fillOpacity:1}).addTo(map);
  }
  map.invalidateSize();map.setView([p.lat,p.lon],7);marker.setLatLng([p.lat,p.lon]);
  $("rname").textContent="Regenradar "+p.name;
  var my=++run;
  if(inGermany(p))useDwd(my);else useRainviewer(my);
}
function close(){run++;stop();$("radar").hidden=true}
function init(){
  $("rclose").onclick=function(){history.back()};
  window.addEventListener("popstate",function(){if(!$("radar").hidden)close()});
  $("rslide").oninput=function(){stop();show(+this.value)};
  $("rplay").onclick=function(){if(timer){stop();return}if(!frames.length)return;$("rplay").textContent="❚❚";timer=setInterval(function(){show(idx+1)},900)};
}
return {warnings:warnings,pushBox:pushBox,open:open,init:init,source:function(){return source}};
})();
