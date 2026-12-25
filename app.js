const $=id=>document.getElementById(id),v=$('video'),c=$('canvas'),x=c.getContext('2d');
let clips=[],selected=0,clipToolMode=false,playhead=0,playing=false,raf=0,last=0,serial=0,audio=null,audioUrl=null,timelineScale=128;
$('videoInput').multiple=true;$('videoInput2').multiple=true;
const fmt=n=>{n=Math.max(0,+n||0);return new Date(n*1000).toISOString().slice(11,19)};
const total=()=>clips.reduce((n,q)=>n+q.end-q.start,0);
const at=t=>{let p=0;for(let i=0;i<clips.length;i++){let d=clips[i].end-clips[i].start;if(t<p+d||i===clips.length-1)return {i,offset:Math.max(0,Math.min(d,t-p)),base:p};p+=d}return null};
const safe=s=>String(s).replace(/[&<>"']/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[a]));
const style=document.createElement('style');style.textContent='.clip-lane{display:flex!important;flex-wrap:nowrap!important;align-items:stretch!important;gap:7px!important;min-height:76px!important;overflow-x:auto!important;overflow-y:hidden!important;scrollbar-width:thin}.clip-item{display:flex!important;flex:0 0 116px!important;width:116px!important;max-width:none!important;min-width:116px!important;height:68px!important;align-items:flex-end!important;justify-content:space-between!important;gap:3px!important;margin:0!important;padding:7px!important;border:1px solid #6550a9!important;border-radius:8px!important;background-color:#35265f!important;background-size:cover!important;background-position:center!important;color:#fff!important;font-size:10px!important;overflow:hidden!important;white-space:normal!important;text-align:left!important}.clip-item.active{outline:2px solid #e1d6ff!important;outline-offset:1px}.clip-item span{display:block!important;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;background:#14101dcc;border-radius:4px;padding:2px}.clip-item small{background:#14101dcc;padding:2px 4px;border-radius:4px}.clip-item.dragging{opacity:.35}.clip-item.drop-target{outline:2px dashed #55d9ca!important}.clip-item b{font-size:11px;background:#171322cc;padding:2px 5px;border-radius:4px}.timeline-actions{display:flex;gap:7px;flex-wrap:wrap}.timeline-actions button{min-height:36px}.audio-lane{min-height:34px;border-radius:7px;background:#102e30;padding:6px;color:#d7fffa;font-size:11px;margin:4px 0}.clip-lane .lane-empty{display:block;padding:18px 10px}.media-bin{display:flex;flex-direction:column;gap:4px;margin:7px 0}.media-bin div{font-size:10px;color:#c5cde0;background:#0d1320;border:1px solid #29334a;border-radius:6px;padding:7px;overflow:hidden;text-overflow:ellipsis}';document.head.appendChild(style);
const timeline=$('videoClip');
function updateTimelineRuler(){
 const ruler=$('timelineRuler'),scroll=$('timelineScroll'),head=$('timelinePlayhead'),lane=$('videoClip');
 if(!ruler||!scroll||!lane)return;
 const tiles=[...lane.querySelectorAll('.clip-item')];
 let width=0,elapsed=0;
 ruler.innerHTML='';
 const addMark=(label,left)=>{const mark=document.createElement('span');mark.textContent=label;mark.style.left=left+'px';ruler.appendChild(mark)};
 addMark('00:00',0);
 tiles.forEach((tile,i)=>{
  const w=tile.getBoundingClientRect().width||Math.max(64,(clips[i].end-clips[i].start)*timelineScale);
  width+=w;
  elapsed+=clips[i].end-clips[i].start;
  addMark(fmt(elapsed),width);
 });
 ruler.style.width=Math.max(width,scroll.clientWidth-24)+'px';
 lane.style.width=Math.max(width,scroll.clientWidth-24)+'px';
 if(head){
  const pos=at(Math.min(playhead,Math.max(0,total()-.001)));
  let x=12;
  if(pos){
   for(let i=0;i<pos.i;i++)x+=tiles[i]?.getBoundingClientRect().width||0;
   const tile=tiles[pos.i],w=tile?.getBoundingClientRect().width||0,d=Math.max(.001,clips[pos.i].end-clips[pos.i].start);
   x+=w*Math.max(0,Math.min(1,pos.offset/d));
  }
  head.style.left=x+'px';head.style.transform='translateX(-13px)';
  if(playing){
   const visibleX=x-scroll.scrollLeft;
   if(visibleX>scroll.clientWidth-48)scroll.scrollLeft=x-scroll.clientWidth+72;
   else if(visibleX<24)scroll.scrollLeft=Math.max(0,x-32);
  }
 }
}

/* Draggable CapCut-style playhead and timeline seeking */
const venoxPlayheadDragHandle=$('timelinePlayhead');
function seekTimelineFromX(clientX){
 const lane=$('videoClip'),tiles=[...lane.querySelectorAll('.clip-item')];
 if(!tiles.length||!clips.length)return;
 const laneRect=lane.getBoundingClientRect();let remaining=clientX-laneRect.left,elapsed=0;
 for(let i=0;i<tiles.length;i++){
  const w=tiles[i].getBoundingClientRect().width||Math.max(64,(clips[i].end-clips[i].start)*timelineScale);
  if(remaining<=w){playhead=elapsed+(clips[i].end-clips[i].start)*Math.max(0,Math.min(1,remaining/w));break;}
  remaining-=w+7;elapsed+=clips[i].end-clips[i].start;
  if(i===tiles.length-1)playhead=total();
 }
 playhead=Math.max(0,Math.min(total(),playhead));
 stop();loadAt(Math.min(playhead,Math.max(0,total()-.001)));draw();
}
if(venoxPlayheadDragHandle&&!venoxPlayheadDragHandle.dataset.dragBound){
 venoxPlayheadDragHandle.dataset.dragBound='1';
 venoxPlayheadDragHandle.style.pointerEvents='auto';
 venoxPlayheadDragHandle.style.width='28px';
 venoxPlayheadDragHandle.style.transform='translateX(-13px)';
 venoxPlayheadDragHandle.style.touchAction='none';
 venoxPlayheadDragHandle.style.cursor='ew-resize';
 venoxPlayheadDragHandle.addEventListener('pointerdown',e=>{
  if(!clips.length)return;
  e.preventDefault();e.stopPropagation();
  try{venoxPlayheadDragHandle.setPointerCapture(e.pointerId)}catch(err){}
  seekTimelineFromX(e.clientX);
  const move=ev=>seekTimelineFromX(ev.clientX);
  const end=()=>{venoxPlayheadDragHandle.removeEventListener('pointermove',move);venoxPlayheadDragHandle.removeEventListener('pointerup',end);venoxPlayheadDragHandle.removeEventListener('pointercancel',end)};
  venoxPlayheadDragHandle.addEventListener('pointermove',move);
  venoxPlayheadDragHandle.addEventListener('pointerup',end);
  venoxPlayheadDragHandle.addEventListener('pointercancel',end);
 });
}
function renderKeyframeTrack(){
 const track=$('keyframeTrack'),lane=$('videoClip');if(!track||!lane)return;
 track.innerHTML='';let pixelOffset=0,timeOffset=0,width=0;
 const tiles=[...lane.querySelectorAll('.clip-item')];
 clips.forEach((q,i)=>{
  const w=tiles[i]?.getBoundingClientRect().width||Math.max(64,(q.end-q.start)*timelineScale);
  (q.keyframes||[]).forEach((key,n)=>{
   const absoluteTime=timeOffset+key.t;
   const marker=document.createElement('button');marker.type='button';marker.className='keyframe-marker'+(i===selected&&Math.abs(playhead-absoluteTime)<.06?' current':'');
   marker.style.left=(pixelOffset+w*Math.max(0,Math.min(1,key.t/Math.max(.001,q.end-q.start))))+'px';
   marker.title='Keyframe '+(n+1)+' · '+fmt(key.t)+' · zoom '+Math.round(key.zoom)+'%';
   marker.setAttribute('aria-label',marker.title);
   marker.textContent='◆';
   marker.onclick=()=>{stop();selected=i;playhead=absoluteTime;loadAt(playhead);render();draw()};
   track.appendChild(marker);
  });
  pixelOffset+=w;timeOffset+=q.end-q.start;width+=w;
 });
 track.style.width=Math.max(width,$('timelineScroll').clientWidth-24)+'px';
}

function filters(){return 'brightness('+$('brightness').value+'%) contrast('+$('contrast').value+'%) saturate('+$('saturation').value+'%) blur('+$('blur').value+'px)'}
function draw(){if(v.readyState>=2){let w=v.videoWidth||1280,h=v.videoHeight||720;if(c.width!==w||c.height!==h){c.width=w;c.height=h}x.clearRect(0,0,w,h);x.filter=filters();let motion={zoom:100,x:0};const pos=at(playhead);const clip=pos&&clips[pos.i];if(clip){const keys=(clip.keyframes||[]).slice().sort((a,b)=>a.t-b.t),t=pos.offset;if(keys.length){let a=keys[0],b=keys[keys.length-1];for(let i=0;i<keys.length-1;i++){if(t>=keys[i].t&&t<=keys[i+1].t){a=keys[i];b=keys[i+1];break}}const f=b.t===a.t?0:Math.max(0,Math.min(1,(t-a.t)/(b.t-a.t)));motion={zoom:a.zoom+(b.zoom-a.zoom)*f,x:a.x+(b.x-a.x)*f}}else motion=clip.motion||motion;}const scale=motion.zoom/100;x.save();x.translate(w/2+(motion.x/100)*w*.35,h/2);x.rotate((clip?.rotation||0)*Math.PI/180);x.scale(scale*(clip?.flip?-1:1),scale);x.drawImage(v,-w/2,-h/2,w,h);x.restore();if(clip?.removeBg){try{const frame=x.getImageData(0,0,w,h),px=frame.data;for(let p=0;p<px.length;p+=4){const r=px[p],g=px[p+1],b=px[p+2],green=g-Math.max(r,b);if(g>70&&green>24){const strength=Math.max(0,Math.min(1,(green-24)/65));px[p+3]=Math.round(px[p+3]*(1-strength));}}x.putImageData(frame,0,0)}catch(err){}}x.filter='none';const vig=+$('vignette')?.value||0;if(vig){const g=x.createRadialGradient(w/2,h/2,Math.min(w,h)*.18,w/2,h/2,Math.max(w,h)*.72);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,'+(vig/100*.78)+')');x.fillStyle=g;x.fillRect(0,0,w,h)}let t=$('overlay').value;if(t){let z=+$('size').value,font=$('textFont')?.value||'system',pos=$('textPosition')?.value||'bottom',bg=$('textBackground')?.value||'none';x.font=(font==='impact'?'1000 ':font==='serif'?'700 ':'900 ')+z+'px '+(font==='serif'?'Georgia,serif':'system-ui,sans-serif');x.textAlign='center';x.textBaseline='middle';let yy=pos==='top'?h*.16:pos==='middle'?h*.5:h*.82,lines=t.split(/\\n/).slice(0,3),lineH=z*1.2;x.lineWidth=Math.max(2,z/12);x.strokeStyle='#06140b';x.fillStyle=$('textColor')?.value||'#ffffff';x.shadowColor='#000';x.shadowBlur=8;lines.forEach((line,i)=>{let ly=yy+(i-(lines.length-1)/2)*lineH;if(bg!=='none'){let tw=Math.min(w*.92,x.measureText(line).width+z*.8);x.fillStyle=bg==='green'?'#19b95f':'rgba(0,0,0,.68)';x.fillRect((w-tw)/2,ly-lineH*.48,tw,lineH*.96);x.fillStyle=$('textColor')?.value||'#ffffff'}x.strokeText(line,w/2,ly,w*.9);x.fillText(line,w/2,ly,w*.9)});x.shadowBlur=0}}$('time').textContent=fmt(playhead)+' / '+fmt(total());const rulerTime=$('timelinePlayheadTime');if(rulerTime)rulerTime.textContent=fmt(playhead);updateTimelineRuler();renderKeyframeTrack();$('seek').value=total()?playhead/total()*1000:0;if(typeof syncMotionControls==='function')syncMotionControls()}
// clip tap fallback: select from the lane even if a browser suppresses a button click after touch scrolling
if(!timeline.dataset.tapFallback){timeline.dataset.tapFallback='1';timeline.addEventListener('click',e=>{const tile=e.target.closest('.clip-item');if(!tile)return;const i=Number(tile.dataset.index);if(!Number.isInteger(i)||!clips[i])return;clipToolMode=true;selected=i;playhead=clips.slice(0,i).reduce((n,q)=>n+q.end-q.start,0);loadAt(playhead);render();},{capture:true});}
function render(){let lane=$('videoClip');lane.innerHTML='';clips.forEach((q,i)=>{let b=document.createElement('button');b.type='button';b.draggable=true;b.dataset.index=i;if(q.splitSide)b.dataset.splitSide=q.splitSide;b.className='clip-item'+(i===selected?' active':'');const clipWidth=Math.max(64,(q.end-q.start)*timelineScale);b.style.setProperty('flex-basis',clipWidth+'px','important');b.style.setProperty('width',clipWidth+'px','important');b.style.setProperty('min-width',clipWidth+'px','important');if(q.thumb)b.style.backgroundImage='linear-gradient(0deg,rgba(12,10,20,.82),rgba(12,10,20,.08)),url("'+q.thumb+'")';b.innerHTML='<i class="trim-handle trim-left" aria-label="Trim start"></i><b>'+(i+1)+'</b><span>'+safe(q.name)+'</span><small>'+fmt(q.end-q.start)+(q.splitSide?' · '+(q.splitSide==='left'?'LEFT':'RIGHT'):'')+'</small><i class="trim-handle trim-right" aria-label="Trim end"></i>';let press=null,longPress=false,dragFrom=i;const leftHandle=b.querySelector('.trim-left'),rightHandle=b.querySelector('.trim-right');const bindTrim=(handle,edge)=>{handle.onpointerdown=e=>{e.preventDefault();e.stopPropagation();selected=i;stop();const origin=e.clientX,initial=edge==='start'?q.start:q.end;handle.setPointerCapture(e.pointerId);handle.classList.add('trimming');handle.onpointermove=ev=>{const rect=b.getBoundingClientRect(),visibleDuration=Math.max(.08,q.end-q.start),delta=(ev.clientX-origin)/Math.max(1,rect.width)*visibleDuration;if(edge==='start')q.start=Math.max(0,Math.min(q.end-.08,initial+delta));else q.end=Math.min(q.duration,Math.max(q.start+.08,initial+delta));b.querySelector('small').textContent=fmt(q.end-q.start);syncRange();};const finish=()=>{handle.classList.remove('trimming');handle.onpointermove=null;handle.onpointerup=null;handle.onpointercancel=null;playhead=Math.min(playhead,total());render();loadAt(clips.slice(0,selected).reduce((n,z)=>n+z.end-z.start,0))};handle.onpointerup=finish;handle.onpointercancel=finish;};};bindTrim(leftHandle,'start');bindTrim(rightHandle,'end');
b.onpointerdown=e=>{clipToolMode=true;press={x:e.clientX,y:e.clientY,id:e.pointerId};longPress=false;dragFrom=i;if(e.pointerType!=="mouse"){b._hold=setTimeout(()=>{longPress=true;b.classList.add('dragging');if(navigator.vibrate)navigator.vibrate(18);try{b.setPointerCapture(press.id)}catch(err){}},320)}};
b.onpointermove=e=>{if(!press)return;if(Math.hypot(e.clientX-press.x,e.clientY-press.y)>12){if(b._hold){clearTimeout(b._hold);b._hold=null}if(longPress){e.preventDefault();let target=document.elementFromPoint(e.clientX,e.clientY)?.closest('.clip-item');lane.querySelectorAll('.drop-target').forEach(el=>el.classList.remove('drop-target'));if(target&&target!==b)target.classList.add('drop-target')}}};
b.onpointerup=e=>{if(b._hold){clearTimeout(b._hold);b._hold=null}if(longPress){b._suppressClick=true;setTimeout(()=>{b._suppressClick=false},400);let target=document.elementFromPoint(e.clientX,e.clientY)?.closest('.clip-item');let to=target?Number(target.dataset.index):dragFrom;if(Number.isInteger(to)&&to!==dragFrom){const item=clips.splice(dragFrom,1)[0];clips.splice(to,0,item);selected=to;playhead=clips.slice(0,to).reduce((n,z)=>n+z.end-z.start,0);render();loadAt(playhead)}lane.querySelectorAll('.drop-target,.dragging').forEach(el=>el.classList.remove('drop-target','dragging'));press=null;longPress=false}};
b.onpointercancel=()=>{if(b._hold)clearTimeout(b._hold);press=null;longPress=false;b.classList.remove('dragging')};
b.onclick=e=>{if(longPress||b._suppressClick||e.target.closest('.trim-handle'))return;clipToolMode=true;selected=i;playhead=clips.slice(0,i).reduce((n,z)=>n+z.end-z.start,0);loadAt(playhead);render()};b.ondragstart=e=>{e.dataTransfer.setData('text/plain',String(i));e.dataTransfer.effectAllowed='move';b.classList.add('dragging')};b.ondragend=()=>{b.classList.remove('dragging');lane.querySelectorAll('.drop-target').forEach(el=>el.classList.remove('drop-target'))};b.ondragover=e=>{e.preventDefault();b.classList.add('drop-target')};b.ondragleave=()=>b.classList.remove('drop-target');b.ondrop=e=>{e.preventDefault();let from=Number(e.dataTransfer.getData('text/plain')),to=i;if(!Number.isInteger(from)||from===to||!clips[from])return;let item=clips.splice(from,1)[0];clips.splice(to,0,item);selected=to;playhead=clips.slice(0,to).reduce((n,z)=>n+z.end-z.start,0);render();loadAt(playhead)};lane.appendChild(b)});$('clipCount').textContent=clips.length+' CLIPS';updateClipQuickTools();updateClipContextDock();$('audioClip').innerHTML=audio?'<span class="lane-empty">♫ '+safe($('audioName').textContent)+'</span>':'<span class="lane-empty">＋ Add music</span>';$('duration').textContent=fmt(total());updateTimelineRuler();renderKeyframeTrack();$('mediaName').textContent=clips.length+' video clips imported';$('moveLeft').disabled=selected<=0;$('moveRight').disabled=selected>=clips.length-1;$('deleteClip').disabled=!clips.length;$('splitClip').disabled=!clips.length;syncRange();draw()}
function updateClipContextDock(){
 const dock=$('clipContextDock'),base=$('dockAdd')?.closest('.editor-dock');
 if(!dock||!base)return;
 const hasSelectedClip=clipToolMode&&!!clips[selected];
 base.hidden=hasSelectedClip;
 dock.hidden=!hasSelectedClip;
}
/* Tapping empty editor space exits clip mode and restores the normal Media/Text/Audio dock. */
if(!document.getElementById('editorScreen').dataset.emptyTapReset){
 const editor=document.getElementById('editorScreen');
 editor.dataset.emptyTapReset='1';
 editor.addEventListener('click',e=>{
  if(e.target.closest('button,a,input,select,textarea,label,.clip-item,.trim-handle,.tools,.editor-dock,.clip-context-dock'))return;
  if(!clipToolMode)return;
  clipToolMode=false;
  closeToolPanel();
  setDockActive('');
  updateClipContextDock();
 },true);
}

$('ctxSplit')?.addEventListener('click',()=>$('quickSplit').click());
$('ctxTrim')?.addEventListener('click',()=>$('quickTrim').click());
$('ctxSpeed')?.addEventListener('click',()=>{document.querySelector('[data-clip-tab="speed"]')?.click();$('quickSpeed')?.focus({preventScroll:true})});
$('ctxText')?.addEventListener('click',()=>{openToolPanel('textTools');$('overlay').focus({preventScroll:true})});
$('ctxMotion')?.addEventListener('click',()=>{document.querySelector('[data-clip-tab="motion"]')?.click();openToolPanel('motionTools')});
$('ctxEffects')?.addEventListener('click',()=>openToolPanel('adjustTools'));
$('ctxDelete')?.addEventListener('click',()=>$('quickDelete').click());
$('ctxExport')?.addEventListener('click',()=>$('exportBtn').click());
$('ctxRemoveBg')?.addEventListener('click',()=>{const q=clips[selected];if(!q)return;q.removeBg=!q.removeBg;$('ctxRemoveBg').classList.toggle('dock-active',q.removeBg);draw()});
$('ctxRotate')?.addEventListener('click',()=>{const q=clips[selected];if(!q)return;q.rotation=((q.rotation||0)+90)%360;draw()});
$('ctxFlip')?.addEventListener('click',()=>{const q=clips[selected];if(!q)return;q.flip=!q.flip;draw()});
$('ctxMute')?.addEventListener('click',()=>{const q=clips[selected];if(!q)return;q.muted=!q.muted;v.muted=!!q.muted;$('ctxMute').classList.toggle('dock-active',q.muted)});
$('ctxDuplicate')?.addEventListener('click',()=>$('quickDuplicate').click());
if(!timeline.dataset.backgroundTap){timeline.dataset.backgroundTap='1';timeline.addEventListener('click',e=>{if(e.target.closest('.clip-item'))return;clipToolMode=false;updateClipContextDock()});}
function updateClipQuickTools(){
 const bar=$('clipQuickTools'),q=clips[selected];if(!bar)return;bar.hidden=!q;if(!q)return;
 $('clipQuickName').textContent=(selected+1)+'. '+q.name;
 $('quickSpeed').value=String(q.speed||1);
}
$('quickSplit')?.addEventListener('click',()=>{if(!clips[selected])return;const p=at(playhead);if(!p||p.i!==selected||p.offset<.08||(clips[selected].end-clips[selected].start-p.offset)<.08){const base=clips.slice(0,selected).reduce((n,z)=>n+z.end-z.start,0);playhead=base+(clips[selected].end-clips[selected].start)/2;stop();loadAt(playhead);draw()}$('splitClip').click()});
$('quickSpeed')?.addEventListener('change',e=>{const q=clips[selected];if(!q)return;q.speed=+e.target.value;v.playbackRate=q.speed;$('clipSpeed').value=String(q.speed);if(navigator.vibrate)navigator.vibrate(10)});
$('quickTrim')?.addEventListener('click',()=>{const controls=document.querySelector('.timeline .controls');if(controls){controls.scrollIntoView({behavior:'smooth',block:'nearest'});$('clipRangeStart').focus({preventScroll:true})}});
$('quickDuplicate')?.addEventListener('click',()=>$('duplicateClip').click());
$('quickMotion')?.addEventListener('click',()=>{openToolPanel('motionTools')});
$('quickDelete')?.addEventListener('click',()=>$('deleteClip').click());
function syncRange(){let q=clips[selected];if(q){$('clipRangeStart').value=q.start.toFixed(1);$('clipRangeEnd').value=q.end.toFixed(1)}}
function loadAt(t){let p=at(t);if(!p)return;selected=p.i;let q=clips[p.i],changed=v.dataset.clip!==String(q.id);if(changed){v.pause();v.dataset.clip=q.id;v.src=q.url;v.load();v.onloadeddata=()=>{v.currentTime=Math.min(q.start+p.offset,Math.max(q.start,v.duration-.03));$('empty').style.display='none';c.style.display='block';draw();if(playing)v.play().catch(()=>{})}}else{let target=q.start+p.offset;if(Math.abs(v.currentTime-target)>.15)v.currentTime=target;draw()}syncRange()}
function importVideos(files){
 const chosen=Array.from(files||[]);
 const valid=chosen.filter(file=>file.type.startsWith('video/')||/\.(mp4|m4v|mov|webm|3gp|mkv|avi)$/i.test(file.name||''));
 if(!valid.length){showHomeNotice(chosen.length?'This file is not recognized as a video. Please choose MP4 or MOV.':'Please choose a video first.');return}
 valid.forEach(file=>{
  const url=URL.createObjectURL(file),q={id:++serial,name:file.name||'Video',url,start:0,end:0,duration:0};
  clips.push(q);
  const probe=document.createElement('video');probe.preload='metadata';probe.muted=true;probe.playsInline=true;probe.src=url;
  probe.onloadedmetadata=()=>{
   if(!Number.isFinite(probe.duration)||probe.duration<=0){probe.onerror();return}
   q.duration=probe.duration;q.end=probe.duration;
   const snap=()=>{try{const tc=document.createElement('canvas');tc.width=120;tc.height=68;tc.getContext('2d').drawImage(probe,0,0,120,68);q.thumb=tc.toDataURL('image/jpeg',.65)}catch(e){}render()};
   probe.onseeked=snap;
   try{probe.currentTime=Math.min(.3,Math.max(0,probe.duration-.1))}catch(e){snap()}
   if(!v.dataset.clip){playhead=0;selected=clips.indexOf(q);loadAt(0)}
   $('status').textContent='VIDEO LOADED';render();
  };
  probe.onerror=()=>{
   clips=clips.filter(item=>item.id!==q.id);URL.revokeObjectURL(url);
   $('status').textContent='IMPORT FAILED';render();
   showHomeNotice('The video could not be read. Please try MP4/H.264 or another video.');
  };
 });
}
$('videoInput').onchange=e=>{importVideos(e.target.files);e.target.value=''};
$('videoInput2').onchange=e=>{importVideos(e.target.files);e.target.value=''};
$('audioInput').onchange=e=>{let f=e.target.files[0];if(!f)return;if(audioUrl)URL.revokeObjectURL(audioUrl);audioUrl=URL.createObjectURL(f);if(audio)audio.pause();audio=new Audio(audioUrl);audio.loop=true;audio.preload='auto';audio.volume=+$('volume').value/100;$('audioName').textContent=f.name;render()};
function stop(){playing=false;cancelAnimationFrame(raf);v.pause();if(audio)audio.pause();$('play').textContent='▶'}
function tick(){if(!playing)return;let now=performance.now();playhead+=(now-last)/1000;last=now;draw();if(playhead>=total()){playhead=total();stop();loadAt(Math.max(0,playhead-.01));draw();return}let p=at(playhead);if(p){let q=clips[p.i];if(v.dataset.clip!==String(q.id))loadAt(playhead);else{let target=q.start+p.offset;v.playbackRate=q.speed||+$('clipSpeed').value||1;if(v.paused)v.play().catch(()=>{});if(Math.abs(v.currentTime-target)>.5)v.currentTime=target;draw()}}if(audio&&Math.abs(audio.currentTime-playhead)>.7)audio.currentTime=playhead;raf=requestAnimationFrame(tick)}
function currentClipOffset(){const p=at(playhead);return p?{q:clips[p.i],t:p.offset}:null}
function syncMotionControls(){const p=currentClipOffset();if(!p)return;const q=p.q,keys=q.keyframes||[];const k=keys.find(z=>Math.abs(z.t-p.t)<.06);const m=motionAt(q,p.t);$('motionZoom').value=Math.round(m.zoom);$('motionX').value=Math.round(m.x);$('motionZoomVal').textContent=Math.round(m.zoom)+'%';$('motionXVal').textContent=Math.round(m.x);$('keyframeStatus').textContent=keys.length?keys.length+' keyframe(s) · '+fmt(p.t):'No keyframes yet'}
function motionAt(q,t){
 const keys=(q.keyframes||[]).slice().sort((a,b)=>a.t-b.t);
 if(!keys.length)return q.motion||{zoom:100,x:0};
 if(t<=keys[0].t)return {zoom:keys[0].zoom,x:keys[0].x};
 if(t>=keys[keys.length-1].t)return {zoom:keys[keys.length-1].zoom,x:keys[keys.length-1].x};
 for(let i=0;i<keys.length-1;i++){const a=keys[i],b=keys[i+1];if(t>=a.t&&t<=b.t){const f=(t-a.t)/Math.max(.0001,b.t-a.t);return {zoom:a.zoom+(b.zoom-a.zoom)*f,x:a.x+(b.x-a.x)*f}}}
 return {zoom:100,x:0};
}
function saveMotionAtPlayhead(){
 const p=currentClipOffset();if(!p)return;
 p.q.keyframes=p.q.keyframes||[];
 const key={t:p.t,zoom:+$('motionZoom').value,x:+$('motionX').value};
 const i=p.q.keyframes.findIndex(z=>Math.abs(z.t-p.t)<.06);
 if(i>=0)p.q.keyframes[i]=key;else p.q.keyframes.push(key);
 p.q.keyframes.sort((a,b)=>a.t-b.t);
 $('keyframeStatus').textContent=p.q.keyframes.length+' keyframe(s) · '+fmt(p.t);
 renderKeyframeTrack();
}
['motionZoom','motionX'].forEach(id=>$(id).oninput=()=>{const p=currentClipOffset();if(!p)return;const m={zoom:+$('motionZoom').value,x:+$('motionX').value};p.q.motion=m;saveMotionAtPlayhead();$('motionZoomVal').textContent=m.zoom+'%';$('motionXVal').textContent=m.x;draw()});
$('addKeyframe').onclick=()=>{const p=currentClipOffset();if(!p){showHomeNotice('Import and select a video clip first.');return}saveMotionAtPlayhead();syncMotionControls();draw();if(navigator.vibrate)navigator.vibrate(12)};
$('clearKeyframes').onclick=()=>{const p=currentClipOffset();if(!p)return;p.q.keyframes=[];p.q.motion={zoom:100,x:0};$('motionZoom').value=100;$('motionX').value=0;syncMotionControls();draw()};
function jumpKeyframe(direction){
 const p=currentClipOffset();if(!p)return;
 const keys=(p.q.keyframes||[]).slice().sort((a,b)=>a.t-b.t);if(!keys.length)return;
 let target=direction<0?keys.filter(k=>k.t<p.t-.06).pop():keys.find(k=>k.t>p.t+.06);
 if(!target)target=direction<0?keys[0]:keys[keys.length-1];
 const base=clips.slice(0,selected).reduce((n,q)=>n+q.end-q.start,0);
 playhead=base+target.t;stop();loadAt(playhead);syncMotionControls();draw();
}
$('prevKeyframe').onclick=()=>jumpKeyframe(-1);
$('nextKeyframe').onclick=()=>jumpKeyframe(1);
$('play').onclick=()=>{if(!clips.length)return;if(playing){stop();return}if(playhead>=total())playhead=0;loadAt(playhead);playing=true;last=performance.now();$('play').textContent='Ⅱ';if(audio){audio.currentTime=playhead;audio.play().catch(()=>{})}v.play().catch(()=>{});tick()};
$('restart').onclick=()=>{stop();playhead=0;if(clips.length)loadAt(0);draw()};$('setStart').onclick=()=>{let p=at(playhead);if(p){let q=clips[p.i];q.start=Math.min(q.end-.08,q.start+p.offset);render();loadAt(playhead)}};$('setEnd').onclick=()=>{let p=at(playhead);if(p){let q=clips[p.i];q.end=Math.max(q.start+.08,q.start+p.offset);render()}};
$('seek').oninput=e=>{playhead=total()*(+e.target.value/1000);if(clips.length)loadAt(playhead);draw()};
const venoxPlayheadDragHandle=$('timelinePlayhead'),timelineSurface=$('timelineScroll');
if(venoxPlayheadDragHandle&&timelineSurface){
 let draggingHead=false;
 const seekAtClientX=clientX=>{
  const lane=$('videoClip'),tiles=[...lane.querySelectorAll('.clip-item')];
  if(!tiles.length)return;
  let accumulated=0,chosen=0,offset=0,found=false;
  for(let i=0;i<tiles.length;i++){
   const rect=tiles[i].getBoundingClientRect(),duration=clips[i].end-clips[i].start;
   if(clientX<=rect.right||i===tiles.length-1){
    chosen=i;offset=clientX<=rect.left?0:Math.max(0,Math.min(1,(clientX-rect.left)/Math.max(1,rect.width)));
    found=true;break;
   }
   accumulated+=duration;
  }
  if(!found)return;
  selected=chosen;playhead=accumulated+offset*(clips[chosen].end-clips[chosen].start);
  stop();loadAt(playhead);draw();
 };
 venoxPlayheadDragHandle.style.pointerEvents='auto';
 venoxPlayheadDragHandle.style.touchAction='none';
 venoxPlayheadDragHandle.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();draggingHead=true;venoxPlayheadDragHandle.setPointerCapture(e.pointerId);seekAtClientX(e.clientX)});
 venoxPlayheadDragHandle.addEventListener('pointermove',e=>{if(draggingHead){e.preventDefault();seekAtClientX(e.clientX)}});
 const endHeadDrag=()=>{draggingHead=false};
 venoxPlayheadDragHandle.addEventListener('pointerup',endHeadDrag);
 venoxPlayheadDragHandle.addEventListener('pointercancel',endHeadDrag);
}
const rulerScrub=$('timelineRuler');
if(rulerScrub){
 let scrubbing=false;
 const seekFromX=clientX=>{
  const tiles=[...$('videoClip').querySelectorAll('.clip-item')];
  if(!tiles.length)return;
  let before=0,chosen=tiles.length-1,offset=0;
  for(let i=0;i<tiles.length;i++){
   const r=tiles[i].getBoundingClientRect();
   if(clientX<=r.right||i===tiles.length-1){chosen=i;offset=Math.max(0,Math.min(1,(clientX-r.left)/Math.max(1,r.width)));break}
   before+=clips[i].end-clips[i].start;
  }
  playhead=before+offset*(clips[chosen].end-clips[chosen].start);
  stop();loadAt(playhead);draw();
 };
 rulerScrub.onpointerdown=e=>{e.preventDefault();scrubbing=true;rulerScrub.setPointerCapture(e.pointerId);seekFromX(e.clientX)};
 rulerScrub.onpointermove=e=>{if(scrubbing)seekFromX(e.clientX)};
 rulerScrub.onpointerup=()=>{scrubbing=false};
 rulerScrub.onpointercancel=()=>{scrubbing=false};
}
$('splitClip').onclick=()=>{
 let p=at(playhead);
 if(!p){$('splitClip').textContent='Select a clip first';setTimeout(()=>$('splitClip').textContent='✂ Split',1600);return}
 let q=clips[p.i],cut=q.start+p.offset;
 if(cut-q.start<.08||q.end-cut<.08){$('splitClip').textContent='Move playhead inside clip';setTimeout(()=>$('splitClip').textContent='✂ Split',1800);return}
 const originalEnd=q.end,baseName=q.name.replace(/ \((left|right) part\)$/,''),originalKeys=(q.keyframes||[]).slice().sort((a,b)=>a.t-b.t);
 const cutMotion=motionAt(q,p.offset),leftKeys=originalKeys.filter(k=>k.t<p.offset-.001),rightKeys=originalKeys.filter(k=>k.t>p.offset+.001).map(k=>({...k,t:k.t-p.offset}));
 leftKeys.push({t:p.offset,zoom:cutMotion.zoom,x:cutMotion.x});
 rightKeys.unshift({t:0,zoom:cutMotion.zoom,x:cutMotion.x});
 q.end=cut;q.name=baseName+' (left part)';q.splitSide='left';q.keyframes=leftKeys;
 const right={...q,id:++serial,name:baseName+' (right part)',start:cut,end:originalEnd,splitSide:'right',keyframes:rightKeys};
 clips.splice(p.i+1,0,right);selected=p.i+1;playhead=Math.min(total()-.001,playhead+.01);
 render();loadAt(playhead);draw();
 const btn=$('splitClip');btn.textContent='✓ Split into 2 clips';btn.classList.add('split-success');
 if(navigator.vibrate)navigator.vibrate([18,35,18]);
 setTimeout(()=>{btn.textContent='✂ Split';btn.classList.remove('split-success')},2200);
};
$('deleteClip').onclick=()=>{if(!clips[selected])return;let before=clips.slice(0,selected).reduce((n,q)=>n+q.end-q.start,0);let q=clips.splice(selected,1)[0];if(!clips.some(other=>other.url===q.url))URL.revokeObjectURL(q.url);selected=Math.min(selected,clips.length-1);playhead=Math.min(before,total());if(clips.length)loadAt(playhead);else{stop();v.removeAttribute('src');v.load();$('empty').style.display='block';c.style.display='none'}render()};
$('duplicateClip').onclick=()=>{const q=clips[selected];if(!q)return;const copy={...q,id:++serial,name:q.name+' copy'};clips.splice(selected+1,0,copy);selected++;playhead=clips.slice(0,selected).reduce((n,z)=>n+z.end-z.start,0);render();loadAt(playhead)};$('timelineZoom').oninput=e=>{timelineScale=+e.target.value;document.querySelectorAll('#videoClip .clip-item').forEach((tile,i)=>{const width=Math.max(64,(clips[i].end-clips[i].start)*timelineScale);tile.style.setProperty('flex-basis',width+'px','important');tile.style.setProperty('width',width+'px','important');tile.style.setProperty('min-width',width+'px','important')});$('timelineZoomValue').textContent=(timelineScale/128).toFixed(1)+'×';updateTimelineRuler()};$('clipSpeed').onchange=e=>{v.playbackRate=+e.target.value;const q=clips[selected];if(q)q.speed=+e.target.value};
$('moveLeft').onclick=()=>move(-1);$('moveRight').onclick=()=>move(1);function move(dir){let j=selected+dir;if(j<0||j>=clips.length)return;[clips[selected],clips[j]]=[clips[j],clips[selected]];selected=j;playhead=clips.slice(0,j).reduce((n,q)=>n+q.end-q.start,0);render();loadAt(playhead)}
$('applyClipRange').onclick=()=>{let q=clips[selected];if(!q)return;let s=Math.max(0,+$('clipRangeStart').value||0),e=Math.min(q.duration,+$('clipRangeEnd').value||q.duration);if(e-s<.08){alert('Clip range must be at least 0.08 seconds.');return}q.start=s;q.end=e;render();loadAt(clips.slice(0,selected).reduce((n,z)=>n+z.end-z.start,0))};

const filterPresets={original:[100,100,100,0,0],cinema:[92,125,82,0,38],vivid:[108,118,145,0,12],mono:[105,125,0,0,24],warm:[108,108,118,0,18],dream:[112,88,120,2,28]};
document.querySelectorAll('[data-filter-preset]').forEach(btn=>btn.addEventListener('click',()=>{const p=filterPresets[btn.dataset.filterPreset];if(!p)return;['brightness','contrast','saturation','blur','vignette'].forEach((id,i)=>{const el=$(id);if(el)el.value=p[i];const val=$(id+'Val');if(val)val.textContent=p[i]+(id==='blur'?'px':'%')});document.querySelectorAll('[data-filter-preset]').forEach(b=>b.classList.toggle('selected',b===btn));draw()}));
['brightness','contrast','saturation','blur'].forEach(k=>$(k).oninput=()=>{$(k+'Val').textContent=$(k).value+(k==='blur'?'px':'%');draw()});$('overlay').oninput=draw;$('size').oninput=()=>{$('sizeVal').textContent=$('size').value;draw()};['textColor','textPosition','textFont','textBackground'].forEach(id=>$(id)?.addEventListener('input',draw));$('vignette')?.addEventListener('input',()=>{$('vignetteVal').textContent=$('vignette').value+'%';draw()});$('volume').oninput=()=>{v.volume=+$('volume').value/100;if(audio)audio.volume=v.volume;$('volumeVal').textContent=$('volume').value+'%'};$('reset').onclick=()=>{['brightness','contrast','saturation','blur'].forEach(k=>{$(k).value=k==='blur'?0:100;$(k+'Val').textContent=$(k).value+(k==='blur'?'px':'%')});if($('vignette')){$('vignette').value=0;$('vignetteVal').textContent='0%'}draw()};
async function exportEdit(){if(!clips.length){alert('Import videos first.');return}if(!window.MediaRecorder||!c.captureStream){alert('Video export is not supported in this browser. Try Chrome.');return}let btn=$('exportBtn'),old=playhead;stop();btn.disabled=true;btn.textContent='Exporting…';try{playhead=0;loadAt(0);if(v.readyState<2)await new Promise(r=>v.addEventListener('loadeddata',r,{once:true}));let stream=c.captureStream(30);if(v.captureStream)v.captureStream().getAudioTracks().forEach(t=>stream.addTrack(t));if(audio&&audio.captureStream)audio.captureStream().getAudioTracks().forEach(t=>stream.addTrack(t));let type=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t)),rec=new MediaRecorder(stream,type?{mimeType:type}:undefined),parts=[];rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};let ended=new Promise(r=>rec.onstop=r);rec.start(250);let start=performance.now(),duration=total();if(audio){audio.currentTime=0;audio.play().catch(()=>{})}await new Promise(resolve=>{function frame(now){playhead=Math.min(duration,(now-start)/1000);let p=at(playhead);if(p){let q=clips[p.i];if(v.dataset.clip!==String(q.id)){loadAt(playhead);v.addEventListener('loadeddata',()=>requestAnimationFrame(frame),{once:true});return}let target=q.start+p.offset;if(Math.abs(v.currentTime-target)>.25)v.currentTime=target;v.play().catch(()=>{});draw()}if(playhead>=duration){v.pause();if(audio)audio.pause();resolve();return}requestAnimationFrame(frame)}requestAnimationFrame(frame)});rec.stop();await ended;stream.getTracks().forEach(t=>t.stop());let url=URL.createObjectURL(new Blob(parts,{type:rec.mimeType||'video/webm'})),a=document.createElement('a');a.href=url;a.download='venox-edit.webm';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);btn.textContent='Export video'}catch(e){console.error(e);alert('Export failed. Try a shorter sequence in Chrome.');btn.textContent='Export video'}finally{btn.disabled=false;playhead=Math.min(old,total());if(clips.length)loadAt(playhead);draw()}}
$('exportBtn').onclick=exportEdit;render();
/* Home screen navigation */
const homeScreen=document.getElementById('homeScreen');
const editorScreen=document.getElementById('editorScreen');
const notice=document.getElementById('homeNotice');
function showHomeNotice(message){notice.textContent=message;notice.style.display='block';clearTimeout(showHomeNotice.timer);showHomeNotice.timer=setTimeout(()=>notice.style.display='none',2600)}
function openEditor(){homeScreen.hidden=true;editorScreen.hidden=false;window.scrollTo(0,0)}
function backToHome(){stop();editorScreen.hidden=true;homeScreen.hidden=false;window.scrollTo(0,0)}
document.querySelectorAll('.new-project').forEach(button=>button.addEventListener('click',openEditor));
document.getElementById('backHome').addEventListener('click',backToHome);
document.getElementById('emptyProject').addEventListener('click',openProjects);
document.getElementById('projectsTile').addEventListener('click',openProjects);
document.getElementById('navProjects').addEventListener('click',openProjects);
document.getElementById('aiTile').addEventListener('click',()=>showHomeNotice('AI Lab is still in development.'));
document.getElementById('navPresets').addEventListener('click',()=>showHomeNotice('Presets are still in development.'));

const profileView=document.getElementById('profileView');
const homeContent=document.querySelector('.home-content');
const profileName=document.getElementById('profileName');
const profileBio=document.getElementById('profileBio');
const profileAvatar=document.getElementById('profileAvatarButton');
const profileAvatarLarge=document.getElementById('profileAvatarLarge');
const profileGreeting=document.getElementById('profileGreeting');
function readProfile(){try{return JSON.parse(localStorage.getItem('venox-profile')||'{}')}catch(e){return {}}}
function updateProfileUI(){const data=readProfile(),name=(data.name||'').trim(),letter=(name||'C').charAt(0).toUpperCase();profileName.value=data.name||'';profileBio.value=data.bio||'';profileAvatar.textContent=letter;profileAvatarLarge.textContent=letter;profileGreeting.textContent='Hello, '+(name||'Creator')+' ✨';document.getElementById('calmMode').checked=localStorage.getItem('venox-calm-mode')==='1';document.body.classList.toggle('calm-mode',document.getElementById('calmMode').checked)}
function openProfile(){homeContent.hidden=true;profileView.hidden=false;document.querySelectorAll('.nav-item').forEach(el=>el.classList.toggle('active',el.id==='navProfile'));updateProfileUI();window.scrollTo(0,0)}
function closeProfile(){profileView.hidden=true;homeContent.hidden=false;document.querySelectorAll('.nav-item').forEach(el=>el.classList.toggle('active',el.id==='navHome'));window.scrollTo(0,0)}
document.getElementById('navProfile').addEventListener('click',openProfile);
document.getElementById('profileAvatarButton').addEventListener('click',openProfile);
document.getElementById('profileBack').addEventListener('click',closeProfile);
document.getElementById('saveProfile').addEventListener('click',()=>{const data={name:profileName.value.trim().slice(0,24),bio:profileBio.value.trim().slice(0,100)};try{localStorage.setItem('venox-profile',JSON.stringify(data));updateProfileUI();document.getElementById('profileSaveNote').textContent='Saved ♡ Your details stay on this device.'}catch(e){document.getElementById('profileSaveNote').textContent='Saving is not available in this browser.'}});
document.getElementById('calmMode').addEventListener('change',e=>{try{localStorage.setItem('venox-calm-mode',e.target.checked?'1':'0')}catch(err){}document.body.classList.toggle('calm-mode',e.target.checked)});


const projectsView=document.getElementById('projectsView');
const galleryInput=document.getElementById('galleryInput');
const galleryList=document.getElementById('galleryList');
const galleryCount=document.getElementById('galleryCount');
let galleryFiles=[];
let galleryUrls=[];
function openProjects(){homeContent.hidden=true;profileView.hidden=true;projectsView.hidden=false;document.querySelectorAll('.nav-item').forEach(el=>el.classList.toggle('active',el.id==='navProjects'));window.scrollTo(0,0)}
function closeProjects(){projectsView.hidden=true;homeContent.hidden=false;document.querySelectorAll('.nav-item').forEach(el=>el.classList.toggle('active',el.id==='navHome'));window.scrollTo(0,0)}
document.getElementById('projectsBack').addEventListener('click',closeProjects);
galleryInput.addEventListener('change',()=>{const added=Array.from(galleryInput.files||[]).filter(file=>file.type.startsWith('video/')||/\.(mp4|m4v|mov|webm|3gp|mkv|avi)$/i.test(file.name||''));const known=new Set(galleryFiles.map(file=>file.name+'|'+file.size+'|'+file.lastModified));added.forEach(file=>{const key=file.name+'|'+file.size+'|'+file.lastModified;if(!known.has(key)){galleryFiles.push(file);known.add(key)}});galleryInput.value='';renderGallery()});
function renderGallery(){galleryList.innerHTML='';galleryCount.textContent=galleryFiles.length+' VIDEOS';if(!galleryFiles.length){galleryList.innerHTML='<div class="gallery-empty"><span>▧</span><b>No videos selected yet</b><small>Tap above to choose videos from your gallery or files.</small></div>';return}
galleryFiles.forEach((file,index)=>{const url=URL.createObjectURL(file);galleryUrls.push(url);const card=document.createElement('button');card.type='button';card.className='gallery-card';const thumb=document.createElement('div');thumb.className='gallery-thumb';thumb.textContent='▶';const meta=document.createElement('div');meta.className='gallery-meta';const name=document.createElement('b');name.textContent=file.name;const info=document.createElement('small');info.textContent=(file.size/1048576).toFixed(1)+' MB · '+(file.type||'Video');meta.append(name,info);card.append(thumb,meta);const probe=document.createElement('video');probe.muted=true;probe.preload='metadata';probe.src=url;probe.onloadedmetadata=()=>{try{probe.currentTime=Math.min(.25,Math.max(0,probe.duration-.1))}catch(e){}};probe.onseeked=()=>{try{const canvas=document.createElement('canvas');canvas.width=240;canvas.height=135;canvas.getContext('2d').drawImage(probe,0,0,240,135);thumb.style.backgroundImage='url('+canvas.toDataURL('image/jpeg',.65)+')';thumb.textContent=''}catch(e){}};card.addEventListener('click',()=>{const fileToOpen=galleryFiles[index];homeScreen.hidden=true;projectsView.hidden=true;editorScreen.hidden=false;window.scrollTo(0,0);importVideos([fileToOpen]);});galleryList.appendChild(card)})}
document.getElementById('navHome').addEventListener('click',()=>{if(!profileView.hidden)closeProfile();else if(!projectsView.hidden)closeProjects();else backToHome()});


/* VENOX mobile dock: Add imports VIDEO only; Audio imports audio only. */
function closeToolPanel(){
 document.querySelector('.editor-screen .tools')?.classList.remove('tool-panel-open');
}
function openToolPanel(id){
 const panel=document.getElementById(id);
 if(!panel)return;
 document.querySelectorAll('.editor-screen .tools section').forEach(section=>section.classList.toggle('tool-active',section===panel));
 document.querySelector('.editor-screen .tools')?.classList.add('tool-panel-open');
}
function setDockActive(id){
 document.querySelectorAll('#editorScreen .editor-dock:not(.clip-context-dock) button').forEach(button=>button.classList.toggle('dock-active',button.id===id));
}
closeToolPanel();
$('dockAdd').addEventListener('click',()=>{
 closeToolPanel();
 setDockActive('dockAdd');
 $('videoInput2').click();
});
$('dockEdit').addEventListener('click',()=>{
 closeToolPanel();
 clipToolMode=false;
 updateClipContextDock();
 setDockActive('dockEdit');
});
$('dockAudio').addEventListener('click',()=>{
 closeToolPanel();
 setDockActive('dockAudio');
 $('audioInput').click();
});
$('dockEffects').addEventListener('click',()=>{
 setDockActive('dockEffects');
 openToolPanel('adjustTools');
});
$('restartAlt').addEventListener('click',()=>$('restart').click());
$('dockText').addEventListener('click',()=>{
 setDockActive('dockText');
 openToolPanel('textTools');
 $('overlay').focus({preventScroll:true});
});
$('dockMotion').addEventListener('click',()=>{
 setDockActive('dockMotion');
 openToolPanel('motionTools');
 $('motionZoom').focus({preventScroll:true});
});
$('dockExport').addEventListener('click',()=>{
 closeToolPanel();
 $('exportBtn').click();
});
/* Installable VENOX app (PWA) */
if('serviceWorker' in navigator && (location.protocol==='https:'||location.hostname==='localhost')){
 window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(err=>console.warn('VENOX offline setup unavailable',err)));
}
let venoxInstallPrompt=null;
const installButton=document.getElementById('installApp');
window.addEventListener('beforeinstallprompt',event=>{
 event.preventDefault();venoxInstallPrompt=event;
 if(installButton)installButton.hidden=false;
});
if(installButton){installButton.hidden=false;installButton.textContent='＋ Install VENOX';installButton.addEventListener('click',async()=>{
 if(!venoxInstallPrompt){showHomeNotice('To install: tap Chrome ⋮ (top right), then “Install app” or “Add to Home screen”. If it is missing, reload this page after the update finishes.');return}
 venoxInstallPrompt.prompt();
 await venoxInstallPrompt.userChoice;
 venoxInstallPrompt=null;installButton.hidden=true;
})}
window.addEventListener('appinstalled',()=>{
 if(installButton)installButton.hidden=true;
 showHomeNotice('VENOX is installed on your phone. ♡');
});


// Clip editor: compact CapCut-inspired category tabs and action grid.
document.querySelectorAll('[data-clip-tab]').forEach(tab=>tab.addEventListener('click',()=>{
 const name=tab.dataset.clipTab;
 document.querySelectorAll('[data-clip-tab]').forEach(t=>t.classList.toggle('active',t===tab));
 document.querySelectorAll('[data-clip-page]').forEach(p=>p.classList.toggle('active',p.dataset.clipPage===name));
}));
$('quickOverlay')?.addEventListener('click',()=>{openToolPanel('textTools');$('overlay').focus({preventScroll:true})});
$('quickMotionAdd')?.addEventListener('click',()=>$('addKeyframe').click());
$('quickEffects')?.addEventListener('click',()=>openToolPanel('adjustTools'));
$('quickCurve')?.addEventListener('click',()=>showHomeNotice('Curve speed is not implemented yet. Normal clip speed works in the Speed tab.'));
$('quickFreeze')?.addEventListener('click',()=>showHomeNotice('Freeze-frame editing is not implemented yet.'));
$('quickRemoveBg')?.addEventListener('click',()=>showHomeNotice('AI background removal is not available in this browser editor yet.'));
