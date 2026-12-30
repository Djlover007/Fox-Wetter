// Läuft nach "npx cap add android": baut die eigenen Java-Teile ins Projekt ein.
const fs=require('fs'),path=require('path');
const main='android/app/src/main',java=main+'/java/com/example/foxwetter';
if(!fs.existsSync(java+'/MainActivity.java'))throw new Error('MainActivity nicht gefunden');
for(const f of fs.readdirSync('native')){
  const to=f.endsWith('.java')?java:main+'/res/drawable';
  fs.mkdirSync(to,{recursive:true});
  fs.copyFileSync(path.join('native',f),path.join(to,f));
}
function edit(file,find,put){
  const s=fs.readFileSync(file,'utf8');
  if(!s.includes(find))throw new Error(find+' fehlt in '+file);
  fs.writeFileSync(file,s.replace(find,()=>put));
}
edit(main+'/AndroidManifest.xml','</manifest>','    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n</manifest>');
edit('android/app/build.gradle','dependencies {','dependencies {\n    implementation "androidx.work:work-runtime:2.9.1"');
console.log('Android-Projekt vorbereitet');
