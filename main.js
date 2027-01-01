function gbyPixel(n){return Math.round(Number(n)*2)/2}
// GBY-Jelly · Sketch side panel and vector placement.
var dom=require('sketch/dom'), settings=require('sketch/settings');
var sessionKey='local.gby.sketch.jelly.shelf';
function dragPreviewSize(data,zoom){
  var longest=Math.max(data.width,data.height);
  var scale=Math.min(180,Math.max(18,longest*zoom))/longest;
  return {width:data.width*scale,height:data.height*scale};
}
function prepareSVG(data) {
  var s=data.svg;
  if(typeof s!=='string'||s.length>4000000||s.indexOf('<svg ')!==0||s.slice(-6)!=='</svg>'||
    new RegExp("<(!|\\?|script|iframe|foreignObject|style|image|use|a\\b|animate|set\\b)|\\son[a-z]+\\s*=|\\s(href|src)\\s*=|url\\s*\\((?!#[\\w.:-]+\\))|\\x40import|\\\\", "i").test(s))
    throw Error('此 SVG 含有不支持的内容');
  return s;
}
function makeVector(data,width,height) {
  // Size the SVG viewport first, so paths, gradients and strokes scale together.
  var svg=prepareSVG(data).replace(new RegExp("^<svg width=\"[\\d.]+\" height=\"[\\d.]+\""),
    '<svg width="'+width+'" height="'+height+'"');
  var obj=dom.createLayerFromData(svg,'svg');
  if(!obj||!obj.frame||!(obj.frame.width>0&&obj.frame.height>0)||obj.type==='Image'||
     (obj.layers&&!obj.layers.length))throw Error('Sketch 无法导入此图标，请试试复制 SVG');
  obj.name='Jelly / '+data.name;
  return obj;
}
// Hit test only the active drawing view. No synthetic paste, selection
// replacement, or global mouse hooks are needed for this interaction.
function frameUnderPoint(page,point){
  var parent=page,center=point;
  for(var depth=0;depth<32;depth++){
    var layers=parent.layers,next=null;
    for(var i=layers.length-1;i>=0;i--){
      var l=layers[i];
      if(l.hidden||l.locked||!l.isFrame||l.isGraphicFrame||l.type==='SymbolMaster'||l.isVariantSet)continue;
      var pos=l.sketchObject.convertPoint_fromCoordinateSpace(point,null);
      if(pos.x<0||pos.y<0||pos.x>l.frame.width||pos.y>l.frame.height)continue;
      next=l;center=pos;break;
    }
    if(!next)break;
    parent=next;
  }
  return {parent:parent,center:center}
}
function placeVector(doc,data,replace,point) {
  if (!doc) throw Error('请先打开一个 Sketch 设计稿');
  var page=doc.selectedPage, picked=doc.selectedLayers.layers;
  var anchor=picked.length===1 ? picked[0] : null;
  if(replace && (!anchor || !anchor.parent || (['Shape','ShapePath','Group','Image','SymbolInstance'].indexOf(anchor.type)<0 && !anchor.isGraphicFrame) || (anchor.isFrame && !anchor.isGraphicFrame) || anchor.isMask || anchor.hasClippingMask || anchor.isVariantSet))throw Error('请选中单个可替换图层，不支持画框或蒙版');
  if(anchor&&!point){
    var cursor=anchor;
    while(cursor && cursor.type!=='Page'){
      if(cursor.locked)throw Error('选中的图层或父级已锁定');
      cursor=cursor.parent;
    }
  }
  var parent=page,position=null,index=-1,recenter=false;
  var width=data.width,height=data.height;
  if(point){
    var spot=frameUnderPoint(page,point);
    parent=spot.parent;
    position={x:Math.round(spot.center.x-width/2),y:Math.round(spot.center.y-height/2)};
  }else if(replace){
    var f=anchor.frame,w=f.width,h=f.height;
    if(w<1 || h<1 || w>8192 || h>8192)throw Error('目标图层的尺寸不适合替换');
    var scale=Math.min(w/width,h/height);
    width*=scale;height*=scale;
    parent=anchor.parent;position={x:f.x+(w-width)/2,y:f.y+(h-height)/2};index=anchor.index;
    if(['Page','Group','Artboard','SymbolMaster'].indexOf(parent.type)<0)throw Error('请选中完整图层，不要选中布尔运算中的子路径');
  }else if(anchor && ((anchor.isFrame && !anchor.isGraphicFrame) || anchor.type==='SymbolMaster')){
    parent=anchor;
    position={x:Math.round((parent.frame.width-width)/2),y:Math.round((parent.frame.height-height)/2)};
  }else if(anchor && anchor.parent && ['Page','Group','Artboard','SymbolMaster'].indexOf(anchor.parent.type)>=0){
    parent=anchor.parent;
    position={x:Math.round(anchor.frame.x+anchor.frame.width+12),y:Math.round(anchor.frame.y+(anchor.frame.height-height)/2)};
  }else{
    var layers=page.layers,ref=layers[layers.length-1];
    position={x:0,y:0};recenter=true;
    if(ref){
      position.x=Math.ceil(ref.frame.x+ref.frame.width+24);position.y=Math.round(ref.frame.y);
      for(var n=0;n<layers.length;n++){
        var other=layers[n].frame;
        if(other.y<position.y+height && other.y+other.height>position.y)
          position.x=Math.max(position.x,Math.ceil(other.x+other.width+12));
      }
    }
  }
  var obj=makeVector(data,width,height);
  if(replace&&anchor.transform)obj.transform=anchor.transform;
  obj.frame.x=position.x;obj.frame.y=position.y;
  try{
    obj.parent=parent;
    if(replace){
      obj.index=index;
      if(!obj.parent || obj.parent.id!==parent.id) throw Error('无法加入当前图层组');
      anchor.remove();
    }
  }catch(error){if(obj.parent)obj.remove();throw error}
  try{doc.selectedLayers.layers=[obj];if(recenter)doc.centerOnLayer(obj)}catch(ignore){}
  return obj;
}
// The last expanded GBY panel owns the wide slot. No panel opens a peer.
var ownerKey='local.gby.sidebar.active.v1';
var peerKey='local.gby.sketch.projection25d.shelf';
var railKey='local.pluginshelf.sketch.panel';
// All GBY panels occupy the same slot. Only the visible frame is limited by
// the current Sketch window. The rail and collapsed tabs never supply a width.
var gbyWidthKey='local.gby.sidebar.preferredWidth.v2';
var gbyPreferredWidth=248;
function gbyClampWidth(n){
 return Math.max(248,Math.min(1000,Math.round(n)))
}
function gbyStoreWidth(dict,width){
 dict.setObject_forKey(NSString.stringWithString(String(width)),gbyWidthKey);
 try{NSUserDefaults.standardUserDefaults().setInteger_forKey(width,gbyWidthKey)}catch(ignore){}
}
function gbyReadWidth(dict){
 var n=Number(dict.objectForKey(gbyWidthKey));
 if(!(n>=248&&n<=1000)){
  try{n=Number(NSUserDefaults.standardUserDefaults().integerForKey(gbyWidthKey))}catch(ignore){}
  if(!(n>=248&&n<=1000)){
   // Migrate once, before changing ownership, preferring the open panel.
   var active=String(dict.objectForKey(ownerKey));
   var view=gbySessions.indexOf(active)>=0?dict.objectForKey(active):null;
   n=view?Number(view.frame().size.width):0;
   if(!(n>=248)){
    try{n=Number(require('sketch/settings').settingForKey('gbyWidth.v1'))}catch(ignore){}
   }
   n=isFinite(n)&&n>0?gbyClampWidth(n):248;
   gbyStoreWidth(dict,n);
  }else{
   dict.setObject_forKey(NSString.stringWithString(String(n)),gbyWidthKey);
  }
 }
 gbyPreferredWidth=gbyClampWidth(n);
}
var gbySessions=["local.iconshelf.sketch.shelf2", "local.gby.sketch.projection25d.shelf", "local.gby.sketch.chart.shelf", "local.gby.sketch.splitshape.shelf", "local.gby.sketch.rename.shelf", "local.gby.sketch.line.shelf", "local.gby.sketch.cloud.shelf", "local.gby.sketch.bar.shelf", "local.gby.sketch.heat.shelf", "local.gby.sketch.thiings.shelf", "local.gby.sketch.chinalogo.shelf", "local.gby.sketch.jelly.shelf"];
function notifyPanels(dict){
  gbySessions.concat(railKey).forEach(function(key){
    if(key===sessionKey)return;
    var view=dict.objectForKey(key);
    if(view&&view.respondsToSelector('evaluateJavaScript:completionHandler:')){
      view.evaluateJavaScript_completionHandler('window.gbyLayoutSync && window.gbyLayoutSync()',null)
    }
  })
}
function setSlot(dict,expanded){
  if(expanded)gbyReadWidth(dict);
  if(expanded)dict.setObject_forKey(NSString.stringWithString(sessionKey),ownerKey);
  else if(String(dict.objectForKey(ownerKey))===sessionKey)dict.removeObjectForKey(ownerKey);
  notifyPanels(dict)
}
// Use the AppKit window and the visible split panes only. Never change a
// divider, Sketch's view constraints, or the size of a document view.
function activeHost(){
  var ctrl=NSDocumentController.sharedDocumentController();
  var doc=ctrl.currentDocument(),docs=ctrl.documents();
  if(!doc&&docs.count()===1)doc=docs.firstObject();
  if(!doc){
    var app=NSApplication.sharedApplication(),ordered=app.orderedWindows();
    for(var j=0;j<ordered.count();j++){
      var candidate=ordered.objectAtIndex(j);
      if(!candidate.isVisible()||!candidate.windowController())continue;
      var source=candidate.windowController().document();
      if(source&&docs.containsObject(source))return candidate;
    }
  }
  if(!doc)return null;
  var ctrls=doc.windowControllers();
  var main=NSApplication.sharedApplication().mainWindow(),visible=null;
  for(var i=0;i<ctrls.count();i++){
    var w=ctrls.objectAtIndex(i).window();
    if(w && w.isVisible()){
      if(main && w.windowNumber()===main.windowNumber())return w;
      if(!visible)visible=w;
    }
  }
  return visible;
}
// The same split can report [sidebar, canvas, inspector] or
// [sidebar, inspector, canvas]. Never infer geometry from subview indices.
function gbyCanvas(root){
  var bounds=root.bounds(),left=Number(bounds.origin.x),right=left+Number(bounds.size.width);
  function box(view){
    var f=view.convertRect_toView(view.bounds(),root);
    var x=Number(f.origin.x),width=Number(f.size.width);
    if(width<15 || x+width<=left || x>=right)return null;
    return {left:Math.max(left,x),right:Math.min(right,x+width)};
  }
  try{
    var host=root.window(),doc=host.windowController().document();
    var view=doc&&doc.contentDrawView();
    if(view&&view.window()&&view.window().isEqual(host)&&!view.isHidden()){
      var canvas=box(view);
      if(canvas)return canvas;
    }
  }catch(ignore){}
  // A document may still be attaching its drawing view during tab switches.
  var subs=root.subviews();
  for(var i=0;i<subs.count();i++){
    var split=subs.objectAtIndex(i);
    if(!split.isKindOfClass(NSSplitView.class())||!split.isVertical()||split.isHidden())continue;
    var items=split.subviews(),visible=[];
    for(var j=0;j<items.count();j++){
      var item=items.objectAtIndex(j);
      if(item.isHidden()||split.isSubviewCollapsed(item))continue;
      var rect=box(item);
      if(rect)visible.push(rect);
    }
    visible.sort(function(a,b){return a.left-b.left});
    if(visible.length===3)return visible[1];
    if(visible.length===2){
      var first=visible[0],last=visible[1];
      return first.right-first.left>last.right-last.left?first:last;
    }
    if(visible.length===1)return visible[0];
  }
  return {left:left,right:right-Math.min(262,(right-left)*.29)};
}

function shelfFrame(root,mini){
  var b=root.bounds(),canvas=gbyCanvas(root),edge=canvas.right,canvasLeft=canvas.left;
  var top=50,dock=NSThread.mainThread().threadDictionary(),rail=dock.objectForKey(railKey);
  var mounted=gbySessions.filter(function(k){return !!dock.objectForKey(k)});
  var room=Math.floor(edge-canvasLeft)-((rail||mounted.length>1)?44:0);
  if(mini){
    var active=String(dock.objectForKey(ownerKey));
    var other=mounted.indexOf(active)>=0?dock.objectForKey(active):null;
    if(other&&other.window()&&other.window().isEqual(root.window()))edge-=Math.max(248,Math.round(other.frame().size.width));
    var tabs=mounted.filter(function(k){return k!==active});
    top+=50*Math.max(0,tabs.indexOf(sessionKey));
    var handleY=b.origin.y+(root.isFlipped()?top:b.size.height-top-44);
    return NSMakeRect(Math.floor(edge-44),Math.round(handleY),44,44);
  }
  // Leave space if an older launcher is still pinned to the canvas edge.
  if(rail&&rail.superview()&&rail.superview().isEqual(root)&&!rail.isHidden()){
    var railBox=rail.frame();
    if(railBox.origin.x>=edge-50&&railBox.origin.x<edge)edge=railBox.origin.x;
  }
  var width=gbyClampWidth(Math.min(gbyPreferredWidth,room));
  var y=b.origin.y+(root.isFlipped()?top:0);
  return NSMakeRect(Math.floor(edge-width),Math.round(y),width,Math.max(100,Math.floor(b.size.height-top)));
}
// Paint only the strip behind Sketch's own top controls. The two existing
// panes keep their positions, and the native toolbar stays above the strip.
function backdropHost(root,rect){
  var subs=root.subviews(),point=rect.origin.x+rect.size.width/2;
  var pane=null;
  for(var i=0;i<subs.count();i++){
    var split=subs.objectAtIndex(i);
    if(!split.isKindOfClass(NSSplitView.class())||!split.isVertical()||split.isHidden())continue;
    var sections=split.subviews();
    for(var j=0;j<sections.count();j++){
      var part=sections.objectAtIndex(j),frame=part.convertRect_toView(part.bounds(),root);
      if(!part.isHidden() && frame.origin.x<point && point<frame.origin.x+frame.size.width){pane=part;break}
    }
    break;
  }
  for(var depth=0;pane&&depth<6;depth++){
    var kids=pane.subviews(),base=null,sz=pane.bounds().size;
    for(var k=0;k<kids.count();k++){
      var child=kids.objectAtIndex(k);
      if(child.isHidden()||child.frame().size.width<sz.width*.94||child.frame().size.height<sz.height*.94)continue;
      if(base)return base;
      base=child;
    }
    pane=base;
  }
  return null;
}
// Ask the owning view to release its timers, native handles and layout slot.
// A second close, or closing a folded panel, must never toggle another tool.
function onClose(context){
  var view=NSThread.mainThread().threadDictionary().objectForKey(sessionKey);
  if(!view)return;
  view.evaluateJavaScript_completionHandler("window.webkit.messageHandlers.jellyView.postMessage(JSON.stringify({op:'close'}))",null);
}
function onRun(context){
  var dict=NSThread.mainThread().threadDictionary(),old=dict.objectForKey(sessionKey);
  if(old){old.evaluateJavaScript_completionHandler('window.toggleJelly && window.toggleJelly()',null);return}
  var hostWindow=activeHost();
  if(!hostWindow){require('sketch/ui').message('请先打开 Sketch 设计稿，再使用 GBY-Jelly');return}
  gbyReadWidth(dict);
  var fiber=require('sketch/async').createFiber();
  var web,handler,u,closing=false,mini=false,guide=null,prevBox='',hostNum=null,misses=0;
  var cap=null,capEdge=null,capKey='',night=false;
  function dropCap(){
    if(capEdge)capEdge.removeFromSuperview();
    if(cap)cap.removeFromSuperview();
    cap=null;capEdge=null;capKey='';
  }
  function paintStrip(back,frame,color){
    var box=NSBox.alloc().initWithFrame(frame);
    box.setTitlePosition(0);box.setBoxType(4);box.setBorderWidth(0);
    box.setCornerRadius(0);box.setTransparent(false);
    box.setFillColor(color);
    box.setAutoresizingMask(back.isFlipped()?33:9);
    back.addSubview(box);
    box.setFrame(frame);
    return box;
  }
  function updateCap(root,rect,token){
    if(mini){dropCap();return}
    var key=String(root.window().windowNumber())+':'+token+':'+String(night);
    if(cap&&capEdge&&capEdge.window()&&capKey===key&&cap.window()&&cap.window().isEqual(root.window()))return;
    try{
      var back=backdropHost(root,rect);
      if(back&&cap&&capEdge&&cap.superview()&&cap.superview().isEqual(back)&&capKey.split(':').pop()===String(night)){
        var bb=root.bounds(),yy=bb.origin.y+(root.isFlipped()?0:bb.size.height-50);
        cap.setFrame(back.convertRect_fromView(NSMakeRect(rect.origin.x,yy,rect.size.width,50),root));
        capEdge.setFrame(back.convertRect_fromView(NSMakeRect(rect.origin.x,yy,1,50),root));
        capKey=key;return
      }
      dropCap();
      if(!back)return;
      var b=root.bounds(),y=b.origin.y+(root.isFlipped()?0:b.size.height-50);
      var strip=NSMakeRect(rect.origin.x,y,rect.size.width,50);
      var mapped=back.convertRect_fromView(strip,root);
      var tone=night?NSColor.colorWithSRGBRed_green_blue_alpha(35/255,36/255,41/255,1):NSColor.whiteColor();
      cap=paintStrip(back,mapped,tone);
      // Continue the WebView's 1 pt --edge border under the toolbar.
      var line=night?NSColor.colorWithSRGBRed_green_blue_alpha(55/255,57/255,64/255,1):NSColor.colorWithSRGBRed_green_blue_alpha(237/255,237/255,237/255,1);
      capEdge=paintStrip(back,back.convertRect_fromView(NSMakeRect(strip.origin.x,strip.origin.y,1,strip.size.height),root),line);
      capKey=key;
    }catch(ignore){dropCap()}
  }
  var dragState=null;
  function clearDrag(){
    var prev=dragState;
    dragState=null;
    if(prev&&prev.ghost)prev.ghost.removeFromSuperview();
  }
  function screenPoint(data){
    if(!isFinite(data.x)||!isFinite(data.y))throw Error('无效的拖放位置');
    return web.convertPoint_toView(NSMakePoint(Number(data.x),web.isFlipped()?Number(data.y):web.bounds().size.height-Number(data.y)),null);
  }
  function moveDrag(data){
    var d=dragState;
    if(!d||!d.ghost)return;
    var pt=d.root.convertPoint_fromView(screenPoint(data),null);
    d.ghost.setFrameOrigin(NSMakePoint(pt.x-d.size.width/2,pt.y-d.size.height/2));
  }
  function startDrag(data){
    clearDrag();
    var doc=dom.getSelectedDocument(),host=web.window();
    if(!doc||!host||mini)return;
    var view=doc.sketchObject.contentDrawView();
    if(!view||!view.window()||!view.window().isEqual(host))return;
    prepareSVG(data);
    var d={data:data,host:host,root:host.contentView(),page:doc.selectedPage.id,document:doc.id,up:0};
    dragState=d;
    try{
      var image=NSImage.alloc().initWithData(NSString.stringWithString(data.svg).dataUsingEncoding(4));
      if(!image)return;
      d.size=dragPreviewSize(data,Number(view.zoomValue()));
      d.ghost=NSImageView.alloc().initWithFrame(NSMakeRect(0,0,d.size.width,d.size.height));
      d.ghost.setImageScaling(3); // NSImageScaleProportionallyUpOrDown
      d.ghost.setImage(image);d.ghost.setAlphaValue(.80);
      moveDrag(data);d.root.addSubview(d.ghost);
    }catch(ignore){}
  }
  function endDrag(data){
    var d=dragState;clearDrag();
    if(!d||mini||!web.window()||!web.window().isEqual(d.host)||!d.host.isMainWindow())return;
    var doc=dom.getSelectedDocument();
    if(!doc||doc.id!==d.document||doc.selectedPage.id!==d.page)return;
    var view=doc.sketchObject.contentDrawView(),winPoint=screenPoint(data);
    if(!view||!view.window()||!view.window().isEqual(d.host))return;
    var hit=d.root.hitTest(d.root.convertPoint_fromView(winPoint,null));
    if(!hit||(!hit.isEqual(view)&&!hit.isDescendantOf(view)))return;
    var local=view.convertPoint_fromView(winPoint,null);
    if(!NSPointInRect(local,view.visibleRect()))return;
    var point=view.convertPointToPage(local);
    if(!isFinite(point.x)||!isFinite(point.y))return;
    placeVector(doc,d.data,false,point);
    var key=d.data.key;
    run('window.jellyDropped('+JSON.stringify(key)+','+JSON.stringify('已插入 '+d.data.name)+')');
  }
  function clean(){
    if(closing)return;
    closing=true;clearDrag();
    dropCap();
    if(guide!==null){clearInterval(guide);guide=null}
    try{if(u)u.removeScriptMessageHandlerForName('jellyView')}catch(ignore){}
    try{
      if(web){web.stopLoading();web.removeFromSuperview()}
    }catch(ignore){}
    dict.removeObjectForKey(sessionKey);setSlot(dict,false);
  }
  function finish(){
    if(closing)return;
    clean();
    setTimeout(function(){fiber.cleanup()},20);
  }
  // The AppKit backing surface extends beyond the rounded HTML button.
  // Mask its two left corners (minX/minY and minX/maxY) only when folded.
  var clipped=false;
  function clipHandle(){
    if(mini===clipped)return;
    var layer=web.layer();
    if(!layer||!layer.respondsToSelector('setMaskedCorners:'))return;
    layer.setMaskedCorners(mini?5:15);
    layer.setCornerRadius(mini?11:0);
    layer.setMasksToBounds(mini);
    clipped=mini;
  }
  function gbyResize(data){
    if(mini||!web||!web.window()||String(dict.objectForKey(ownerKey))!==sessionKey)return;
    if(typeof data.width!=='number'||!isFinite(data.width))return;
    var requested=gbyClampWidth(data.width);
    if(requested!==gbyPreferredWidth){
      gbyPreferredWidth=requested;
      attach(web.window());
    }
    if(data.commit===true){
      gbyStoreWidth(dict,gbyPreferredWidth);
      notifyPanels(dict);
    }
  }
  function attach(host){
    var folded=String(dict.objectForKey(ownerKey))!==sessionKey;
    if(mini!==folded){
      mini=folded;
      if(mini)clearDrag();
      run('window.syncJellyFold && window.syncJellyFold('+String(mini)+')');
    }
    var root=host.contentView(),rect=shelfFrame(root,mini);
    var token=String(NSStringFromRect(rect)),num=host.windowNumber();
    updateCap(root,rect,token);
    if(hostNum!==num || !web.superview() || !web.superview().isEqual(root)){
      web.removeFromSuperview();
      web.setAutoresizingMask(mini?(root.isFlipped()?33:9):17);
      web.setFrame(rect);
      root.addSubview(web);
      hostNum=num;
      prevBox=token;
    }else if(prevBox!==token || String(NSStringFromRect(web.frame()))!==token){
      web.setAutoresizingMask(mini?(root.isFlipped()?33:9):17);
      web.setFrame(rect);prevBox=token;
    }
    // A folded panel can be opened directly from the installed GBY launcher.
    var rail=dict.objectForKey(railKey);
    var hide=!!(mini&&rail&&rail.window()&&rail.window().isEqual(host)&&!rail.isHidden());
    if(!!web.isHidden()!==hide)web.setHidden(hide);
    clipHandle();
  }
  function follow(){
    if(closing)return;
    try{
      if(dragState){
        if((Number(NSEvent.pressedMouseButtons())&1)!==0)dragState.up=0;
        else if(++dragState.up>=4)clearDrag();
      }
      var host=activeHost();
      if(host){attach(host);misses=0;return}
      if(++misses>=5 && NSDocumentController.sharedDocumentController().documents().count()===0)finish();
    }catch(e){if(++misses>6)finish()}
  }
  function run(js){if(!closing)web.evaluateJavaScript_completionHandler(js,null)}
  function reply(ok,text){run('window.jellyReply('+String(!!ok)+','+JSON.stringify(String(text))+')')}
  function transliterate(titles){
    if(!Array.isArray(titles)||titles.length>6000)return;
    var text=titles.join('|');
    if(text.length>140000)return;
    try{
      var latin=NSString.stringWithString(text).stringByApplyingTransform_reverse('Any-Latin; Latin-ASCII',false);
      if(latin)run('window.jellyPinyin('+JSON.stringify(String(latin).split('|'))+')');
    }catch(ignore){}
  }
  function message(raw){
    try{
      var data=JSON.parse(String(raw));
      if(data.op==='dragCancel'){clearDrag();return}
      if(data.op==='dragMove'){moveDrag(data);return}
      if(data.op==='dragEnd'){endDrag(data);return}
      if(data.op==='pinyin'){transliterate(data.titles);return}
      if(data.op==='source'){
        var address=data.terms?'https://github.com/minwookshin/madeofjelly/blob/main/LICENSE':'https://madeofjelly.com/';
        NSWorkspace.sharedWorkspace().openURL(NSURL.URLWithString(address));return;
      }
      if(data.op==='ready'||data.op==='appearance'){
        night=!!data.night;
        if(web.window())attach(web.window());
        if(data.op==='appearance')return;

        var saved=null;
        try{saved=JSON.parse(String(settings.settingForKey('local.gby.sketch.jelly.prefs.v1')||'null'))}catch(ignore){}
        run('window.initJelly('+JSON.stringify(saved)+')');
        if(mini)run('window.syncJellyFold(true)');
        return;
      }
      if(data.op==='prefs'){
        var ps=JSON.stringify(data.prefs);if(ps.length<800000)settings.setSettingForKey('local.gby.sketch.jelly.prefs.v1',ps);
        return;
      }
      if(data.op==='close'){finish();return}
      if(data.op==='gbyWidth'){gbyResize(data);return}
      if(data.op==='syncDock'){follow();return}
      if(data.op==='shrink'){
        var active=activeHost()||web.window();
        if(!active)return;
        setSlot(dict,!data.value);
        attach(active);
        return;
      }
      if(typeof data.name!=='string'||!data.name||data.name.length>128||typeof data.key!=='string'||
         !(data.width>0&&data.width<=4096&&data.height>0&&data.height<=4096))throw Error('图标或尺寸有误');
      if(data.op==='dragBegin'){startDrag(data);return}
      if(data.op==='copy'){
        prepareSVG(data);
        var notice=NSString.stringWithContentsOfURL_encoding_error(context.plugin.urlForResourceNamed('Jelly-LICENSE.txt'),4,null);
        if(!notice)throw Error('缺少图标许可文件，请重新安装');
        data.svg=data.svg.replace('>','><!-- Made of Jelly\n'+String(notice)+'\n-->');
        var board=NSPasteboard.generalPasteboard();
        board.clearContents();board.setString_forType(data.svg,'public.utf8-plain-text');board.setString_forType(data.svg,'public.svg-image');
        reply(true,'SVG 已复制');return;
      }
      if(data.op!=='insert' && data.op!=='replace')return;
      var change=data.op==='replace';
      var made=placeVector(dom.getSelectedDocument(),data,change);
      reply(true,(change?'已替换为 ':'已插入 ')+data.name);
    }catch(error){reply(false,error.message||'操作失败，请重试')}
  }
  try{
    var url=context.plugin.urlForResourceNamed('panel.html');
    if(!url)throw Error('找不到面板文件，请完整解压插件');
    var conf=WKWebViewConfiguration.alloc().init();
    u=conf.userContentController();
    var ident='GBYJellyHandler'+String(NSUUID.UUID().UUIDString()).split('-').join('');
    var descr=MOClassDescription.allocateDescriptionForClassWithName_superclass(ident,NSObject);
    descr.addInstanceMethodWithSelector_function('userContentController:didReceiveScriptMessage:',function(controller,msg){
      if(!closing && msg.frameInfo().isMainFrame() && web && web.URL() && web.URL().isFileURL() && String(web.URL().path())===String(url.path()))message(msg.body());
    });
    descr.registerClass();
    handler=NSClassFromString(ident).new();u.addScriptMessageHandler_name(handler,'jellyView');
    web=WKWebView.alloc().initWithFrame_configuration(shelfFrame(hostWindow.contentView(),false),conf);
    dict.setObject_forKey(web,sessionKey);setSlot(dict,true);
    fiber.onCleanup(function(){if(!closing)clean()});
    attach(hostWindow);
    guide=setInterval(follow,250);
    web.loadFileURL_allowingReadAccessToURL(url,url.URLByDeletingLastPathComponent());
  }catch(error){clean();require('sketch/ui').alert('无法打开 GBY-Jelly',String(error));fiber.cleanup()}
}
