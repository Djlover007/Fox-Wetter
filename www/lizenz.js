// Lizenzabfrage. FOX_PUB ist der öffentliche Code aus der App „Fox Lizenz“ (nicht geheim).
// Lässt sich die Gerätenummer nicht bestimmen, bleibt die App offen: lieber keine Sperre als ein Aussperren.
var FoxLic=(function(){
var PUB="FOXPAkwAxcOHGduYhIfpRkC88DR-xl2gCBl4zrsb3Kb2oVU8",APP="wetter",dev="";
function el(i){return document.getElementById(i)}
function saved(){try{return localStorage.getItem("fox-lic")||""}catch(e){return ""}}
function say(t){el("licmsg").textContent=t}
async function gate(){
  var C=window.Capacitor;
  if(!(C&&C.isNativePlatform&&C.isNativePlatform()&&C.nativePromise)||!window.FoxKey)return;
  try{var r=await C.nativePromise("FoxDevice","id",{});if(!r||!r.id)return;dev=FoxKey.device(r.id)}catch(e){return}
  if(FoxKey.verify(PUB,APP,dev,saved()))return;
  var d=document.createElement("div");d.id="lic";
  d.innerHTML='<div class="licfox">'+Fox.svg({base:"jacke",acc:[],tip:"Lizenz"})+'</div><h2>Fox Wetter freischalten</h2><p>Deine Gerätenummer</p><code id="licdev">'+dev+'</code><button class="b2" id="liccopy">Nummer kopieren</button>'+
    '<textarea id="lickey" rows="3" placeholder="Lizenzschlüssel (FOXL…) oder dein Fox-Passwort" aria-label="Lizenzschlüssel oder Fox-Passwort" autocapitalize="off" autocomplete="off" spellcheck="false"></textarea><button class="btn" id="licgo">Freischalten</button><p id="licmsg" role="status"></p>';
  document.body.appendChild(d);
  el("liccopy").onclick=function(){navigator.clipboard.writeText(dev).then(function(){say("Kopiert.")},function(){say("Kopieren ging nicht. Bitte lange auf die Nummer tippen.")})};
  el("licgo").onclick=go;
}
async function go(){
  var b=el("licgo"),v=el("lickey").value.trim();if(b.disabled)return;
  if(!v){say("Bitte Schlüssel oder Passwort eingeben.");return}
  b.disabled=true;b.textContent="Prüfe …";say("");
  try{
    var key=v.replace(/\s+/g,"");
    if(!/^FOXL/.test(key)){var k=await FoxKey.derive(v);key=k.pub===PUB?FoxKey.sign(k.priv,APP,dev):""}
    if(key&&FoxKey.verify(PUB,APP,dev,key)){localStorage.setItem("fox-lic",key);el("lic").remove();return}
    say("Das passt nicht. Ist in Fox Lizenz die App „Fox Wetter“ ausgewählt und stimmt die Gerätenummer?");
  }catch(e){say("Das hat nicht geklappt: "+(e.message||e))}
  b.disabled=false;b.textContent="Freischalten";
}
return {gate:gate,setPub:function(p){PUB=p}};
})();
FoxLic.gate();
