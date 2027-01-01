// Offline checks using the same host functions as Sketch.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=__dirname;
const manifest=require('./manifest.json');
const group={type:'Group',id:'parent',layers:[]};
const dom={createLayerFromData(xml,format){
  assert.equal(format,'svg');
  const [,w,h]=xml.match(/^<svg width="([^"]+)" height="([^"]+)"/);
  return {type:'Group',name:'',layers:[{}],frame:{width:+w,height:+h}};
}};
const env={require:name=>name==='sketch/dom'?dom:{}};
vm.runInNewContext(fs.readFileSync(path.join(root,'main.js'),'utf8'),env);
const job={width:120,height:40,name:'示例',svg:'<svg width="120" height="40" viewBox="0 0 120 40"><path d="M0 0H120V40Z"/></svg>'};
const doc={selectedPage:group,selectedLayers:{layers:[]}};
const created=env.placeVector(doc,job,false);
assert.equal(created.name,'Jelly / 示例');
assert.equal(created.parent,group);
assert.equal(created.frame.width,120);
for(const [width,height] of [[128,20],[20,128],[128,128]]){
  for(const zoom of [0.05,1,8]){
    const size=env.dragPreviewSize({width,height},zoom);
    assert.ok(Math.abs(size.width/size.height-width/height)<1e-8);
    assert.equal(Math.max(size.width,size.height),Math.max(18,Math.min(180,128*zoom)));
  }
  const dropped=env.placeVector(doc,{...job,width,height},false,{x:200,y:200});
  assert.deepEqual(dropped.frame,{x:200-width/2,y:200-height/2,width,height});
}
let removed=false;
const layer={type:'Shape',parent:group,index:3,frame:{width:60,height:50,x:10,y:10},remove(){removed=true}};
doc.selectedLayers.layers=[layer];
const placed=env.placeVector(doc,job,true);
assert.deepEqual(placed.frame,{x:10,y:25,width:60,height:20});
assert.equal(placed.index,3);
assert.equal(removed,true);
removed=false;
doc.selectedLayers.layers=[layer];layer.locked=true;
assert.throws(()=>env.placeVector(doc,job,true),/已锁定/);
layer.locked=false;
for(const bad of ['<script/>','<foreignObject/>','<use href="#p"/>','<image/>','<rect fill="url(https://example.org)"/>']){
  assert.throws(()=>env.placeVector(doc,{...job,svg:job.svg.replace('</svg>',bad+'</svg>')},true),/SVG/);
}
assert.equal(removed,false);
assert.equal(manifest.menu.items[0],manifest.commands[0].identifier);
assert.equal(typeof env[manifest.commands[0].handler],'function');
const update=require('./dist/appcast.json');
assert.equal(update.versionID,manifest.version);
assert.equal(update.itemName,manifest.name);
assert.equal(fs.statSync(path.join(root,'dist',path.basename(update.downloadURL))).size,update.downloadFileSize);
console.log('PASS: editable SVG host, aspect fit, selection, locked layers, unsafe input, update feed');
global.window={};
require('./catalog.js');require('./jelly.js');
const {Jelly,JellyCatalog}=window;
assert.equal(Object.keys(Jelly.icons).length,293);
assert.deepEqual(Object.keys(Jelly.icons).sort(),Object.keys(JellyCatalog).sort());
assert.equal(Jelly.notices.LICENSE,fs.readFileSync(path.join(root,'Jelly-LICENSE.txt'),'utf8'));
const browser={Jelly,artwork:null};
const panel=fs.readFileSync(path.join(root,'panel.js'),'utf8');
vm.runInNewContext(panel.slice(panel.indexOf('function artwork('),panel.indexOf('function stop(')),browser);
for(const [key,[label]] of Object.entries(JellyCatalog)){
  assert.ok(label&&typeof Jelly.icons[key].animate==='function');
  browser.selected={key,label};
  for(const ink of ['','#903ae1']){
    browser.state={size:24,ink};
    const data=browser.payload('insert');
    assert.equal(env.prepareSVG(data),data.svg);
    assert.match(data.svg,/<path|<rect|<circle|<ellipse/);
    assert.ok(data.svg.endsWith('</g></svg>'));
  }
}
const box=(x,width)=>({origin:{x},size:{width}});
const pane=(x,width)=>({bounds:()=>box(x,width),convertRect_toView:r=>r,isHidden:()=>false});
const list=items=>({count:()=>items.length,objectAtIndex:i=>items[i]});
env.NSSplitView={class:()=>1};
for(const width of [670,1060,2464]){
  const canvas=pane(231,width-231-263);
  const left=pane(0,230),inspector=pane(width-262,262);
  for(const items of [[left,canvas,inspector],[left,inspector,canvas],[inspector,canvas,left]]){
    const view={bounds:()=>box(0,width),subviews:()=>list([{isKindOfClass:()=>true,isVertical:()=>true,
      isHidden:()=>false,isSubviewCollapsed:()=>false,subviews:()=>list([...items,pane(228,5)])}])};
    assert.equal(env.gbyCanvas(view).right,width-263);
    const host={windowController:()=>({document:()=>({contentDrawView:()=>paneFull})})};
    const paneFull={...pane(231,width-231),window:()=>({isEqual:w=>w===host})};
    view.window=()=>host;
    assert.equal(env.gbyCanvas(view).right,width);
  }
}
console.log('PASS: 293 labels, artwork, palette, licenses and reordered document panes');
