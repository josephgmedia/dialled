import './app.css';
import './brew-panel.css';
import './rollout.css';
import {filterRecipes,recipeStatusFor,recipeWaterAt,compileRecipe} from './recipes.js';
import {streamEnvelope,transitionPage,initUIMotion} from './motion.js';
import {createCloud} from './cloud.js';
import {validateLibrary} from './library.js';
import {draftElapsed} from './draft.js';
import {initBagImages} from './bag-images.js';
import {initPhotoEditor} from './photo-editor.js';
initBagImages();

(()=>{'use strict';const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],uid=()=>Math.random().toString(36).slice(2)+Date.now().toString(36),today=()=>new Date().toISOString().slice(0,10),safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));let db;try{db=validateLibrary(JSON.parse(localStorage.getItem('dialled-v3')))}catch{}if(!db||!Array.isArray(db.coffees)||!Array.isArray(db.bags)||!Array.isArray(db.brews))db=emptyLibrary();let page='brew',filter='All',detailId='sample',editId=null,method='espresso',photoData=null,photoFramed=false,savedImageUrl='',elapsed=0,startAt=0,startedWall=0,ticker=null;const persist=()=>{cacheLibrary();queueCloudSave()};const coffee=id=>db.coffees.find(c=>c.id===id),active=()=>coffee(db.active)||db.coffees[0],bags=id=>db.bags.filter(b=>b.coffeeId===id),bag=id=>bags(id).at(-1),age=b=>b?.roastDate?Math.max(0,Math.floor((new Date(today()+'T12:00:00')-new Date(b.roastDate+'T12:00:00'))/86400000)):null,format=(d,short=false)=>d?new Date(d+'T12:00:00').toLocaleDateString('en-AU',{day:'numeric',month:'short',...(short?{}:{year:'numeric'})}):'Not recorded';function toast(t){$('#toast').textContent=t;$('#toast').classList.add('show');setTimeout(()=>$('#toast').classList.remove('show'),2500)}function imageSource(c){if(c?.photo)return c.photo;if(c?.id==='sample'&&!c.imageUrl)return 'assets/golden-brown-bag.png';try{const url=new URL(c?.imageUrl);return url.protocol==="https:"?url.href:""}catch{return ""}}function methodLabel(c){return ({espresso:"Espresso",filter:"Filter",both:"Espresso & filter"})[c?.brewMethod]||""}function art(c){const source=imageSource(c);if(source)return `<img src="${safe(source)}" referrerpolicy="no-referrer" data-bag-framed="${Boolean(c.photoFramed)}" alt="${safe(c.name)} bag">`;return `<div class="bag-mock"><small>${safe((c?.roaster||'COFFEE').slice(0,22).toUpperCase())}</small><strong>${safe(c?.name||'COFFEE')}</strong><b>Add a bag photo</b></div>`}function show(p){transitionPage(()=>showScreen(p))}function showScreen(p){const pageBefore=page;page=p;$$('.screen').forEach(e=>e.classList.toggle('active',e.id===p));$$('[data-page]').forEach(e=>e.classList.toggle('active',e.dataset.page===p));if(p==='session')renderSession(pageBefore!=='session');if(p==='detail')renderDetail();if(p==='editor')renderEditor();render();window.scrollTo(0,0)}function render(){renderHome();let c=active(),b=c&&(db.bags.find(item=>item.id===db.activeBag&&item.coffeeId===c.id)||bag(c.id));
  $('#home-coffee').innerHTML=db.coffees.map(item=>'<option value="'+safe(item.id)+'">'+safe(item.roaster)+' · '+safe(item.name)+'</option>').join('');
  $('#home-coffee').value=c?.id||'';
  const featured=$('.featured-coffee');
  featured.style.setProperty('--bag-tone',cardTone(c));
  featured.style.setProperty('--bag-ink',colourFor(cardTone(c)));

  $('#hero-roaster').textContent=c?.roaster||'';
  $('#hero-name').textContent=c?.name||'Your coffee';
  $('#hero-notes').textContent=c?.tastingNotes||'';
  $('#hero-notes').hidden=!c?.tastingNotes;
  $('#hero-description').textContent=c?[methodLabel(c),c.serve,c.origin,c.process].filter(Boolean).join(' · '):'Add a coffee to start recording brews.';
  $('#day-label').textContent=b?.roastDate?'Roasted '+format(b.roastDate,true)+' · Day '+age(b):'';
  $('#hero-bag').innerHTML=art(c);
  $('#hero-brew').innerHTML=c?'Brew now <span class="ui-arrow" aria-hidden="true">&#x2197;&#xFE0E;</span>':'Add coffee';
  $('#hero-brew').dataset.page=c?'session':'editor';
  $('#hero-star').hidden=!c;
  $('#hero-star').textContent=c?.favorite?'♥ Favourite':'♡ Favourite';
  $('#hero-star').setAttribute('aria-pressed',Boolean(c?.favorite));
$('#current-bag').innerHTML=c?`<div class="detail-row"><span>Roasted</span><b>${format(b?.roastDate)}</b></div><div class="detail-row"><span>Age</span><b>${age(b)===null?'—':`Day ${age(b)}`}</b></div><div class="detail-row"><span>Origin</span><b>${safe(c.origin||'—')}</b></div>`:'<p class="muted">No coffee selected.</p>';let last=db.brews.filter(x=>x.coffeeId===c?.id).at(-1);$('#previous-brew').innerHTML=last?`<div class="detail-row"><span>${safe(last.method)}</span><b>${safe(last.grind||'—')} · ${last.dose}g in</b></div><div class="detail-row"><span>Yield / water</span><b>${last.yield??'—'}g</b></div><div class="detail-row"><span>Time</span><b>${last.seconds??'—'}s</b></div>`:'<p class="muted">Nothing logged for this coffee yet.</p>';$('#hero-detail').disabled=!c;let collections=[...new Set(db.coffees.flatMap(c=>c.collections||[]))];$('#filters').innerHTML=['All','Favourites',...collections].map(x=>`<button data-filter="${safe(x)}" class="${filter===x?'active':''}">${safe(x)}</button>`).join('');let list=db.coffees.filter(c=>filter==='All'||filter==='Favourites'&&c.favorite||(c.collections||[]).includes(filter));$('#coffee-grid').innerHTML=list.length?list.map(c=>`<article class="coffee-card" role="button" tabindex="0" aria-label="Select ${safe(c.name)}" data-open="${safe(c.id)}"><div class="card-stage" style="--tone:${safe(cardTone(c))}"><div class="bag-object">${art(c)}</div></div><button class="star" data-star="${c.id}" aria-label="Toggle favourite">${c.favorite?'★':'☆'}</button><div class="card-title"><h3>${safe(c.name)}</h3><span class="overline">${safe(c.origin||'Coffee')}</span></div><p class="card-meta">${safe(c.roaster)} · ${bags(c.id).length} ${bags(c.id).length===1?'bag':'bags'}</p></article>`).join(''):'<div class="empty">No coffees in this collection.</div>';$('#history-list').innerHTML=db.brews.length?db.brews.slice().reverse().map(entry).join(''):'<div class="empty">Your brews will appear here after you save one.</div>';if(page==='detail')renderDetail()}function entry(x){let c=coffee(x.coffeeId),b=db.bags.find(b=>b.id===x.bagId);return `<div class="history-entry"><span class="mono">${new Date(x.date).toLocaleDateString('en-AU',{day:'numeric',month:'short'})}</span><div><b>${safe(c?.name||'Coffee')}</b><p class="muted">${safe(x.method)} · ${x.dose}g → ${x.yield??'—'}g · ${x.seconds??'—'}s${x.taste?' · '+safe(x.taste):''}</p>${x.notes?`<p class="muted">${safe(x.notes)}</p>`:''}</div><span class="mono">${b&&ageAt(b,x.date)!==null?'Day '+ageAt(b,x.date):''} · ${safe(x.grind||'—')}</span></div>${stepHistory(x)}`}
function stepHistory(brew){
  if(!Array.isArray(brew.steps)||!brew.steps.length)return '';
  const title=brew.recipeSnapshot?.name||filterRecipes[brew.filterRecipe]?.name||({hybrid:'Switch hybrid',immersion:'Switch immersion',pourover:'Pour over'})[brew.filterStyle]||'Filter';
  const rows=brew.steps.map(step=>{
    const seconds=Number(step.seconds)||0;
    const time=Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0');
    const action=step.type==='recipe-stage'?'Recipe cue · '+safe(step.stage)+' · target '+safe(step.targetWater)+' g':step.type==='pour-start'?'Pour '+safe(step.pour)+' started':
      step.type==='pour-end'?safe(step.amount)+' g added · '+safe(step.totalWater)+' g total':
      step.type==='valve-open'?'Switch opened':step.type==='valve-close'?'Switch closed':'Finished';
    return '<li><time>'+time+'</time><span>'+action+'</span></li>';
  }).join('');
  return '<details class="saved-steps"><summary>'+safe(title)+' · brew steps</summary><ol class="filter-step-list">'+rows+'</ol></details>';
}
function ageAt(b,d){return b?.roastDate?Math.max(0,Math.floor((new Date(d)-new Date(b.roastDate+'T00:00:00'))/86400000)):null}function cardTone(c){return /^#[0-9a-f]{6}$/i.test(c?.tone||'')&&!['#d4dfd5','#7b6b43','#656d4a','#0f5132'].includes(c.tone)?c.tone:'#414934'}function renderDetail(){let c=coffee(detailId);if(!c)return;$('#detail-stage').style.background=cardTone(c);$('#detail-bag').innerHTML=art(c);$('#detail-overline').textContent=c.roaster;$('#detail-name').textContent=c.name;$('#detail-desc').textContent=[c.origin,c.process,c.notes].filter(Boolean).join(' · ');$('#detail-tags').innerHTML=[methodLabel(c),c.serve,...(c.collections||[])].filter(Boolean).map(t=>`<span class="pill">${safe(t)}</span>`).join('');$('#detail-star').textContent=c.favorite?'★ Favourite':'☆ Favourite';$('#bag-history').innerHTML=bags(c.id).map((b,i)=>`<div class="detail-row"><span>Bag ${i+1} · ${format(b.roastDate)}</span><b>${age(b)===null?'—':'Day '+age(b)}</b></div>`).join('')||'<div class="empty">No bags recorded.</div>';let list=db.brews.filter(x=>x.coffeeId===c.id);$('#detail-history').innerHTML=list.length?list.slice().reverse().map(entry).join(''):'<div class="empty">No brews recorded for this coffee.</div>'}function renderSession(){if(elapsed>0||ticker||filterState.pourNumber>0){renderFilter();clock();return}let v=active()?.id;$('#brew-coffee').innerHTML=db.coffees.map(c=>`<option value="${c.id}">${safe(c.roaster)} · ${safe(c.name)}</option>`).join('');$('#brew-coffee').value=coffee(v)?v:active()?.id||'';renderBagSelect();const preferred=coffee($('#brew-coffee').value)?.brewMethod;setMethod(preferred==='espresso'||preferred==='filter'?preferred:method)}function renderBagSelect(){const c=coffee($('#brew-coffee').value);$('#session-coffee').textContent=c?c.roaster+' · '+c.name:'';let bs=bags($('#brew-coffee').value);$('#brew-bag').innerHTML=bs.map((b,i)=>`<option value="${b.id}">Bag ${i+1} · ${format(b.roastDate,true)}</option>`).join('');$('#brew-bag').value=bs.some(item=>item.id===db.activeBag)?db.activeBag:bs.at(-1)?.id||'';updatePrevious()}function updatePrevious(){let last=db.brews.filter(x=>x.coffeeId===$('#brew-coffee').value&&x.method===method).at(-1);$('#session-previous').textContent=last?`Previous ${method}: ${last.dose}g → ${last.yield??'—'}g · ${last.seconds??'—'}s · grind ${last.grind||'—'}`:`No previous ${method} brew with these beans.`}function setMethod(m, applyDefaults=true){
  const changed=method!==m;
  if(changed&&(elapsed>0||ticker)){
    if(!confirm('Change brew method and reset the current unsaved session?'))return;
    $('#timer-reset').click();
  }
  method=m;
  $$('[data-method]').forEach(button=>{
    const selected=button.dataset.method===m;
    button.classList.toggle('active',selected);
    button.setAttribute('aria-pressed',selected);
  });
  $$('.filter-only').forEach(field=>field.hidden=m!=='filter');
  if(changed&&applyDefaults)$('#dose').value=m==='filter'?'15':'18';
  $('#yield').placeholder=m==='filter'?'250':'36';
  $('label[for="yield"]').textContent=m==='filter'?'Water':'Yield';
  if(m==='filter'&&changed&&filterState.pourNumber===0)applyRecipeDefaults();
  renderFilter();
  clock();
  updatePrevious();
}
function renderEditor(){let c=coffee(editId);$('#editor-title').textContent=c?'Edit coffee':'Add coffee';$('#coffee-form').reset();for(let k of ['name','roaster','origin','process','serve'])$('#'+k).value=c?.[k]||'';$('#tone').value=cardTone(c);$('#collections').value=(c?.collections||[]).join(', ');$('#coffee-method').value=c?.brewMethod||'';$('#bag-image-url').value=c?.imageUrl||'';$('#coffee-notes').value=c?.notes||'';$('#tasting-notes').value=c?.tastingNotes||'';$('#roast-date').value=c?bag(c.id)?.roastDate||'':today();$('#weight').value=c?bag(c.id)?.weight||250:250;photoData=c?.photo||null;photoFramed=!!c?.photoFramed;savedImageUrl=c?.imageUrl||''}const canvas=$('#brew-art'), ink='#fbf5e9', crema='#e1bb80';
const context=canvas.getContext('2d');

const brewIllustration=new Image();
let inkOverlay=null;
brewIllustration.onload=()=>{
  // Render only the ink so the illustration shares the panel's CSS background.
  const layer=document.createElement('canvas');
  layer.width=brewIllustration.naturalWidth;
  layer.height=brewIllustration.naturalHeight;
  const brush=layer.getContext('2d',{willReadFrequently:true});
  brush.drawImage(brewIllustration,0,0);
  const image=brush.getImageData(0,0,layer.width,layer.height);
  for(let index=0;index<image.data.length;index+=4){
    const pixel=index/4;
    const x=pixel%layer.width;
    const y=Math.floor(pixel/layer.width);
    const coverage=Math.max(0,Math.min(1,(image.data[index]-150)/65));
    image.data[index]=251;
    image.data[index+1]=245;
    image.data[index+2]=233;
    image.data[index+3]=x>layer.width/2&&y<layer.height*.211?0:Math.round(coverage*235);
  }
  brush.putImageData(image,0,0);
  inkOverlay=layer;
  clock();
};
brewIllustration.src='assets/brew-olive-pair.png';

// Fixed grain coordinates preserve the printed texture between frames.
const liquidGrain=Array.from({length:2200},(_,index)=>({
  x:((index*0.61803398875)%1)*124-62,
  y:326+((index*0.754877666)%1)*100,
  radius:.35+((index*0.414213562)%1)*.55,
  alpha:.25+((index*0.732050807)%1)*.6
}));
function drawInkBrew(ms,extend,drain){
  const isEspresso=method==='espresso';
  const sourceWidth=brewIllustration.naturalWidth/2;
  context.drawImage(inkOverlay||brewIllustration,isEspresso?0:sourceWidth,0,
    sourceWidth,brewIllustration.naturalHeight,70,-35,420,560);
  if(!isEspresso)drawFilterActivity(ms);
  const x=isEspresso?242:263;
  const top=isEspresso?198:246;
  const contactTime=flowDuration;
  const fillTime=method==='filter'?(filterState.output>0?ms:0):Math.max(0,ms-contactTime);
  const fill=method==='filter'?Math.min(.8,filterState.output/320):.68*(1-Math.exp(-fillTime/78000));
  const surface=417-78*fill;
  const settling=flowStoppedAt===null?1:Math.exp(-(performance.now()-flowStoppedAt)/220);
  const motion=reducedMotion.matches?0:settling*(method==='espresso'||illustratedValveOpen(ms)&&filterState.held>.15?1:.12);
  const phase=ms/190;
  const inside=new Path2D();
  inside.moveTo(x-57,330);
  inside.bezierCurveTo(x-56,370,x-42,410,x-23,419);
  inside.quadraticCurveTo(x,426,x+23,419);
  inside.bezierCurveTo(x+42,410,x+56,370,x+57,330);
  inside.closePath();
  const wave=(position)=>motion*(Math.sin(position*.095+phase)*1.1+
    Math.sin(position*.15-phase*.8)*.55);
  if(fillTime>0){
    context.save();
    context.clip(inside);
    const liquid=new Path2D();
    liquid.moveTo(x-62,430);
    liquid.lineTo(x-62,surface+wave(-62));
    for(let position=-60;position<=62;position+=2){
      liquid.lineTo(x+position,surface+wave(position));
    }
    liquid.lineTo(x+62,430);
    liquid.closePath();
    context.clip(liquid);
    context.fillStyle='#514126';
    context.globalAlpha=.48;
    context.fillRect(x-62,surface-3,124,112);
    context.fillStyle=crema;
    for(const dot of liquidGrain){
      context.globalAlpha=dot.alpha;
      context.beginPath();
      context.arc(x+dot.x,dot.y,dot.radius,0,Math.PI*2);
      context.fill();
    }
    context.restore();
    context.save();
    context.clip(inside);
    context.strokeStyle=crema;
    context.lineWidth=1;
    context.globalAlpha=.85;
    const radius=20+36*Math.sqrt(Math.min(1,(422-surface)/92));
    context.beginPath();
    context.ellipse(x,surface,radius,3.2,0,0,Math.PI*2);
    context.stroke();
    if(motion>.02){
      for(let ring=0;ring<2;ring++){
        const progress=(ms/850+ring*.5)%1;
        context.globalAlpha=(1-progress)*.55*motion;
        context.beginPath();
        context.ellipse(x,surface,3+progress*radius,1+progress*3,0,0,Math.PI*2);
        context.stroke();
      }
      for(let drop=0;drop<3;drop++){
        const age=(ms/600+drop/3)%1;
        const direction=drop%2?1:-1;
        context.globalAlpha=(1-age)*.7*motion;
        context.fillStyle=crema;
        context.beginPath();
        context.arc(x+direction*age*14,surface-22*age*(1-age),.8,0,Math.PI*2);
        context.fill();
      }
    }
    context.restore();
  }
  if(!isEspresso){
    const flow=streamEnvelope(filterStreams.outlet,ticker!==null&&illustratedValveOpen(ms)&&filterState.held>.15,performance.now(),reducedMotion.matches);
    extend=flow.head;drain=flow.tail;
  }
  if(extend>drain){
    const distance=surface-top;
    context.save();
    context.beginPath();
    context.rect(x-7,top+distance*drain,14,distance*(extend-drain));
    context.clip();
    context.strokeStyle=crema;
    context.lineWidth=1.2;
    for(const offset of [-1.2,1.2]){
      context.beginPath();
      context.moveTo(x+offset,top);
      for(let position=0;position<=distance;position+=3){
        const sway=motion*Math.sin(position*.035-phase*.65)*.75*(position/distance);
        context.lineTo(x+offset+sway,top+position);
      }
      context.stroke();
    }
    context.restore();
  }
}
const clockDisplay=$('#clock');
const brewFill=context.createLinearGradient(0,357,0,447);
brewFill.addColorStop(0,'#e1bb80');
brewFill.addColorStop(.48,'#ba9259');
brewFill.addColorStop(1,'#7b6b43');
const pourFill=context.createLinearGradient(253,0,287,0);
pourFill.addColorStop(0,'#b08e56');
pourFill.addColorStop(.5,'#fbf5e9');
pourFill.addColorStop(1,'#b08e56');
const cupInterior=new Path2D('M173 318H358Q359 386 328 421Q308 443 270 443Q233 443 212 422Q181 388 173 318Z');
const basketShade=new Path2D('M155 96H323V118Q323 136 302 140H177Q155 137 155 119Z');
const artwork={
  espresso:new Path2D('M148 55H320Q333 55 333 66V96H143V66Q143 55 148 55ZM143 72H333M155 96V119Q155 137 177 140H302Q323 136 323 118V96M198 96V109Q198 115 206 115H242Q250 115 250 109V96M325 100L357 111V134L322 126M357 105H369V139H357ZM369 109H445L493 101H501Q518 104 518 122Q518 139 500 143H493L445 134H369M493 101V143'),
  filter:new Path2D('M171 55H364L326 141H209ZM188 75H347M207 84L226 127M236 84L247 127M268 84V127M299 84L288 127M330 84L309 127M357 63H380Q403 63 403 83Q403 106 343 110M203 142H332V153H203Z'),
  cup:new Path2D('M164 312H366Q368 388 334 428Q314 449 270 451Q226 449 205 429Q172 393 164 312ZM367 326Q424 310 432 346Q437 379 352 413M366 340Q406 328 414 348Q416 368 361 395M149 453H394M179 325H349')
};
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const flowDuration=430;
const filterStreams={inlet:{},outlet:{}};
let flowStartedAt=0, flowStoppedAt=null, animationFrame=0;
function paintTimer(){
  cancelAnimationFrame(animationFrame);
  const now=performance.now();
  const running=ticker!==null;
  const ms=sessionMs();
  if(method==='filter')advanceFilter(ms);
  const stopDelay=flowStoppedAt===null?0:now-flowStoppedAt;
  const flowTime=running?now-flowStartedAt:flowStoppedAt===null?0:flowStoppedAt-flowStartedAt;
  const extend=Math.min(1,flowTime/flowDuration);
  const drain=Math.min(1,stopDelay/flowDuration);
  drawBrew(ms,reducedMotion.matches?(running?1:0):extend,reducedMotion.matches?0:drain);
  if(!reducedMotion.matches&&(running||drain<extend||filterStreams.inlet.moving||filterStreams.outlet.moving||flowStoppedAt!==null&&stopDelay<1100)){
    animationFrame=requestAnimationFrame(paintTimer);
  }
}
function drawBrew(ms, extend, drain){
  context.clearRect(0,0,560,500);
  if(brewIllustration.complete&&brewIllustration.naturalWidth){
    // Transform the full scene together, keeping the liquid masks aligned.
    context.save();
    context.translate(280,250);
    context.scale(method==='filter'?1.28:1.12,method==='filter'?1.28:1.12);
    context.translate(method==='filter'?-263:-280,-260);
    drawInkBrew(ms,extend,drain);
    context.restore();
    return;
  }
  context.strokeStyle=ink;
  context.lineWidth=2.5;
  context.lineJoin='round';
  context.lineCap='round';
  // The basket and cup share the same centreline. The handle sits to its right.
  context.save();
  if(method==='espresso'){
    context.translate(31,0);
    context.fillStyle='#35220865';
    context.fill(basketShade);
    context.strokeStyle='#e1bb8070';
    context.lineWidth=1;
    for(let x=181;x<303;x+=8){
      context.beginPath();
      context.moveTo(x,132);
      context.lineTo(x+7,122);
      context.stroke();
    }
    context.strokeStyle=ink;
    context.lineWidth=2.5;
  }
  context.stroke(artwork[method]);
  context.restore();
  const surface=443-84*Math.min(1,ms/35000);
  if(ms>0){
    context.save();
    context.clip(cupInterior);
    context.fillStyle=brewFill;
    context.fillRect(160,surface,210,95);
    context.fillStyle=crema;
    context.fillRect(160,surface,210,2);
    context.fillStyle='#fbf5e9';
    for(let i=0;i<460;i++){
      const x=171+(i*71%185), y=surface+(i*37%84);
      context.globalAlpha=.32*(1-(y-surface)/84);
      context.fillRect(x,y,1.7,1.7);
    }
    context.restore();
  }
  if(extend>drain){
    const width=reducedMotion.matches?2:2+Math.sin(ms/150)*.4;
    const top=method==='espresso'?140:153;
    const x=270;
    const distance=surface-top;
    context.save();
    context.beginPath();
    context.rect(x-30,top+distance*drain,60,distance*(extend-drain));
    context.clip();
    context.fillStyle=pourFill;
    context.beginPath();
    context.moveTo(x-17,top);
    context.quadraticCurveTo(x-width,top+17,x-width,top+43);
    context.lineTo(x-width,surface);
    context.lineTo(x+width,surface);
    context.lineTo(x+width,top+43);
    context.quadraticCurveTo(x+width,top+17,x+17,top);
    context.closePath();
    context.fill();
    context.restore();
  }
  context.stroke(artwork.cup);
  context.strokeStyle='#e8efe780';
  context.lineWidth=1.2;
  context.stroke(cupInterior);
}
function updateClock(text){
  if(clockDisplay.getAttribute('aria-label')===text)return;
  if(clockDisplay.children.length!==text.length){
    const slots=Array.from(text,(character,index)=>{
      const slot=document.createElement('span');
      slot.className=/\d/.test(character)?'timer-digit':'timer-separator';
      if(text.includes('.')&&index===text.length-1)slot.classList.add('timer-fraction');
      slot.setAttribute('aria-hidden','true');
      return slot;
    });
    clockDisplay.replaceChildren(...slots);
  }
  for(let index=0;index<text.length;index++){
    const slot=clockDisplay.children[index];
    if(slot.textContent!==text[index])slot.textContent=text[index];
  }
  clockDisplay.setAttribute('aria-label',text);
}

function clock(){updateBrewClock();saveDraft()}function pause(){if(ticker){elapsed+=Math.max(0,Date.now()-startedWall);clearInterval(ticker);ticker=null;flowStoppedAt=performance.now();$('#timer').classList.remove('running');if(!manualTime)$('#seconds').value=(Math.floor(elapsed/100)/10).toFixed(1);$('#timer-toggle').textContent='Resume';clock()}}document.addEventListener('click',e=>{let btn=e.target.closest('button');if(!btn)return;if(btn.dataset.page){if(btn.dataset.page==='editor')editId=null;show(btn.dataset.page)}else if(btn.dataset.method)setMethod(btn.dataset.method);else if(btn.dataset.filter){filter=btn.dataset.filter;render()}else if(btn.dataset.star){let c=coffee(btn.dataset.star);c.favorite=!c.favorite;persist();render();e.stopPropagation()}else if(btn.closest('[data-open]')){detailId=btn.closest('[data-open]').dataset.open;chooseCoffee(detailId);show('detail')}});document.addEventListener('click',e=>{let el=e.target.closest('[data-open]');if(el&&!e.target.closest('[data-star]')){detailId=el.dataset.open;chooseCoffee(detailId);show('detail')}});$('#hero-star').onclick=()=>{let c=active();if(c){c.favorite=!c.favorite;persist();render()}};$('#hero-detail').onclick=()=>{detailId=active()?.id;show('detail')};$('#detail-brew').onclick=()=>{db.active=detailId;persist();show('session')};$('#detail-star').onclick=()=>{let c=coffee(detailId);c.favorite=!c.favorite;persist();render()};$('#detail-edit').onclick=()=>{editId=detailId;show('editor')};$('#detail-newbag').onclick=()=>{
  $('#new-bag-date').value=today();
  $('#new-bag-dialog').showModal();
};$('#brew-coffee').onchange=()=>{renderBagSelect();const preferred=coffee($('#brew-coffee').value)?.brewMethod;if(preferred==='espresso'||preferred==='filter')setMethod(preferred)};$('#brew-bag').onchange=updatePrevious;$('#timer-toggle').onclick=()=>{
  if(ticker){pause();return}
  if(method==='filter'&&filterState.pourNumber===0){startFilterPour();return}
  startTimer();
};let manualTime=false;$('#seconds').oninput=()=>{manualTime=true};$('#timer-reset').onclick=()=>{pause();elapsed=0;flowStoppedAt=null;manualTime=false;resetFilter();$('#seconds').value='';$('#timer-toggle').textContent='Start';try{localStorage.removeItem(storageKey+'-brew-draft')}catch{}clock()};$('#use-previous').onclick=()=>{
  const previous=db.brews.filter(brew=>brew.coffeeId===$('#brew-coffee').value&&brew.method===method).at(-1);
  if(!previous){toast('No previous brew');return}
  if(method==='filter'&&filterState.pourNumber===0&&previous.filterRecipe){
    filterState.recipeId=filterRecipes[previous.filterRecipe]?previous.filterRecipe:'manual';
    filterState.style=chosenRecipe()?.style||previous.filterStyle||'hybrid';
    resetFilter();
    renderRecipePlan();
  }
  for(const key of ['grind','dose','yield','seconds','brewer','temp']){
    if(previous[key]!==undefined&&previous[key]!==null&&$('#'+key))$('#'+key).value=previous[key];
  }
  if(previous.seconds!=null)manualTime=true;
  clock();
  toast('Settings loaded');
};$('#brew-form').onsubmit=e=>{e.preventDefault();if(method==='filter'&&filterState.pouring&&!finishPour())return;if(!$('#brew-coffee').value){toast('Add a coffee first');return}pause();if(method==='filter'&&filterState.pourNumber>0&&!filterState.complete){filterState.complete=true;filterState.events.push({type:'finish',seconds:Math.round(sessionMs()/100)/10})}let s={id:uid(),date:new Date().toISOString(),coffeeId:$('#brew-coffee').value,bagId:$('#brew-bag').value,method,grind:$('#grind').value.trim(),dose:Number($('#dose').value),yield:$('#yield').value?Number($('#yield').value):null,seconds:$('#seconds').value?Number($('#seconds').value):null,brewer:method==='filter'?$('#brewer').value:null,filterStyle:method==='filter'?filterState.style:null,filterRecipe:method==='filter'?filterState.recipeId:null,recipeSnapshot:method==='filter'&&chosenRecipe()?JSON.parse(JSON.stringify(chosenRecipe())):null,steps:method==='filter'?filterState.events.map(event=>({...event})):[],temp:method==='filter'?Number($('#temp').value):null,taste:$('#taste').value,notes:$('#notes').value.trim()};db.brews.push(s);db.active=s.coffeeId;persist();$('#brew-form').reset();$('#timer-reset').click();$('#dose').value=method==='filter'?'15':'18';if(method==='filter')applyRecipeDefaults();toast('Brew saved');show('history')};$('#photo').onchange=async e=>{let file=e.target.files[0];if(!file)return;try{let img=new Image(),url=URL.createObjectURL(file);await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url});let cv=document.createElement('canvas'),scale=Math.min(1,700/Math.max(img.width,img.height));cv.width=Math.round(img.width*scale);cv.height=Math.round(img.height*scale);cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);photoData=cv.toDataURL('image/webp',.75);URL.revokeObjectURL(url);toast('Photo added')}catch{toast('Could not read photo')}};$('#coffee-form').onsubmit=e=>{e.preventDefault();let c=editId?coffee(editId):{id:uid(),favorite:false};for(let k of ['name','roaster','origin','process','serve'])c[k]=$('#'+k).value.trim();const imageUrl=$('#bag-image-url').value.trim();if(imageUrl&&!imageUrl.startsWith('https://')){toast('Use an HTTPS image URL');return}c.tone=$('#tone').value;c.collections=$('#collections').value.split(',').map(s=>s.trim()).filter(Boolean);c.brewMethod=$('#coffee-method').value;c.imageUrl=$('#bag-image-url').value.trim();c.notes=$('#coffee-notes').value.trim();c.tastingNotes=$('#tasting-notes').value.trim();if(photoData){c.photo=photoData;c.photoFramed=photoFramed;}if(c.imageUrl&&c.imageUrl!==savedImageUrl){delete c.photo;delete c.photoPath;delete c.photoFramed;}if(editId&&bag(c.id)){bag(c.id).roastDate=$('#roast-date').value;bag(c.id).weight=Number($('#weight').value)||null}if(!editId){db.coffees.push(c);db.bags.push({id:uid(),coffeeId:c.id,roastDate:$('#roast-date').value,weight:Number($('#weight').value)||null})}db.active=c.id;detailId=c.id;persist();toast('Coffee saved');show('detail')};$('#export').onclick=()=>{let blob=new Blob([JSON.stringify(db,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='dialled-backup-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};$('#import').onchange=async e=>{try{let data=validateLibrary(JSON.parse(await e.target.files[0].text()));if(!Array.isArray(data.coffees)||!Array.isArray(data.bags)||!Array.isArray(data.brews))throw Error('Invalid');if(!confirm('Replace data on this device?'))return;db=data;refreshRecipeOptions();persist();show('brew');toast('Backup imported')}catch{toast('Could not import backup')}e.target.value=''};const filterState={
  style:'hybrid',recipeId:'emi-switch',recipeStage:-1,visualInput:0,valveOpen:false,pouring:false,water:0,
  held:0,output:0,lastMs:0,events:[],pourNumber:0,complete:false
};

function filterPhase(nowMs){
  const state=filterState;
  if(!state.pourNumber)return {label:'Ready',elapsed:0};
  const events=state.events;
  const last=events.filter(event=>event.type!=='finish').at(-1);
  const pour=events.filter(event=>event.type==='pour-start').at(-1);
  const finish=events.find(event=>event.type==='finish');
  const now=finish?finish.seconds*1000:nowMs;
  if(!last)return {label:'Ready',elapsed:0};
  if(state.pouring){
    const label=state.pourNumber===1&&state.style!=='immersion'?'Bloom':
      state.style==='immersion'&&state.pourNumber===1?'Filling':'Pour '+state.pourNumber;
    return {label,elapsed:Math.max(0,now-(pour?.seconds||0)*1000)};
  }
  if(state.pourNumber===1&&state.style!=='immersion'&&last.type==='pour-end'){
    return {label:'Bloom',elapsed:Math.max(0,now-(pour?.seconds||0)*1000)};
  }
  return {label:state.valveOpen?'Drawdown':'Steeping',
    elapsed:Math.max(0,now-last.seconds*1000)};
}
function updatePhaseClock(nowMs){
  const visible=method==='filter';
  $('#timer-total-label').hidden=!visible;
  $('#phase-clock').hidden=!visible||!!chosenRecipe()&&filterState.complete;
  if(visible&&!chosenRecipe())$('#timer-total-label').textContent='Total brew time';
  if(!visible)return;
  const phase=chosenRecipe()?{label:'Total',elapsed:nowMs}:filterPhase(nowMs);
  const seconds=Math.floor(phase.elapsed/1000);
  const text=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
  if($('#phase-clock-label').textContent!==phase.label)$('#phase-clock-label').textContent=phase.label;
  const display=$('#phase-clock-time');
  if(display.getAttribute('aria-label')===text&&display.children.length)return;
  if(display.children.length!==text.length){
    display.replaceChildren(...Array.from(text,character=>{
      const digit=document.createElement('span');
      digit.className=character===':'?'separator':'';
      digit.setAttribute('aria-hidden','true');
      return digit;
    }));
  }
  Array.from(text,(character,index)=>display.children[index].textContent=character);
  display.setAttribute('aria-label',text);
}

function sessionMs(){return elapsed+(ticker?Math.max(0,Date.now()-startedWall):0)}
function startTimer(){
  if(ticker)return;
  if(elapsed===0){
    manualTime=false;
    $('#seconds').value='';
  }
  startAt=performance.now();
  startedWall=Date.now();
  flowStartedAt=startAt;
  flowStoppedAt=null;
  ticker=setInterval(clock,80);
  $('#timer').classList.add('running');
  $('#timer-toggle').textContent='Pause';
  paintTimer();
}
function startFilterPour(){
  if(chosenRecipe()){startGuidedRecipe();return}
  if(filterState.complete||filterState.pouring)return;
  if(!$('#brew-coffee').value){toast('Choose a coffee first');return}
  startTimer();
  filterState.pouring=true;
  filterState.pourNumber++;
  filterEvent('pour-start',{pour:filterState.pourNumber,valveOpen:filterState.valveOpen});
}
function resetFilter(){
  filterStreams.inlet={};filterStreams.outlet={};
  Object.assign(filterState,{pouring:false,water:0,held:0,output:0,lastMs:0,
    events:[],pourNumber:0,recipeStage:-1,visualInput:0,complete:false,valveOpen:filterState.style==='pourover'});
  $('#pour-water').value='';
  renderFilter();
}
function filterEvent(type,extra={}){
  filterState.events.push({type,seconds:Math.round(sessionMs()/100)/10,...extra});
  renderFilter();
  updatePhaseClock(sessionMs());
}
function renderFilter(){
  const state=filterState;
  $('#filter-controls').hidden=method!=='filter'||!!chosenRecipe();
  renderRecipePlan();
  updatePhaseClock(sessionMs());
  $('#timer-phase').hidden=method!=='filter';
  $('#filter-style').value=state.style;
  $('#valve-toggle').hidden=state.style==='pourover';
  $('#valve-toggle').textContent=state.valveOpen?'Close Switch valve':'Open Switch valve';
  $('#valve-toggle').setAttribute('aria-pressed',String(state.valveOpen));
  $('#pour-toggle').textContent=state.pouring?'Finish this pour':
    state.pourNumber===0?(state.style==='immersion'?'Start filling':'Start bloom pour'):'Start pour '+(state.pourNumber+1);
  $('#pour-toggle').disabled=state.complete;
  $('#finish-filter').disabled=state.complete||state.pouring||!state.pourNumber;
  $('#filter-style').disabled=state.pourNumber>0;
  $('#filter-phase').textContent=state.complete?'Brew finished':state.pouring?'Pouring':
    !state.pourNumber?'Ready to brew':state.valveOpen?'Drawing down':'Steeping · valve closed';
  $('#timer-phase').textContent=state.complete?'Brew finished':
    state.pouring?(state.valveOpen?'Pouring · draining into cup':'Pouring · filling dripper'):
    state.pourNumber?(state.valveOpen?'Drawing down into cup':'Steeping · open valve when ready'):
    'Start begins your first pour';
  $('#valve-toggle').disabled=state.complete;
  $('#timer-toggle').disabled=method==='filter'&&state.complete;
  $('#filter-water-total').textContent=state.water+' g recorded';
  $('#filter-step-list').innerHTML=state.events.map(event=>{
    const time=Math.floor(event.seconds/60)+':'+String(Math.floor(event.seconds%60)).padStart(2,'0');
    const label=event.type==='recipe-stage'?'Recipe cue · '+safe(event.stage):event.type==='pour-start'?
      (event.pour===1&&state.style!=='immersion'?'Bloom started':'Pour '+event.pour+' started'):
      event.type==='pour-end'?'Added '+event.amount+' g · '+event.totalWater+' g total':
      event.type==='valve-open'?'Switch opened':
      event.type==='valve-close'?'Switch closed':'Brew finished';
    return '<li><time>'+time+'</time><span>'+label+'</span></li>';
  }).join('');
  renderGuidedRecipe(sessionMs());
}
function finishPour(){
  const input=$('#pour-water');
  const value=Number(input.value);
  if(!input.value||!Number.isFinite(value)||value<=filterState.water){
    input.setCustomValidity('Enter the new total water weight from your scale.');
    input.reportValidity();
    return false;
  }
  input.setCustomValidity('');
  const added=value-filterState.water;
  filterState.water=value;
  filterState.held=Math.max(0,value-filterState.output);
  filterState.pouring=false;
  $('#yield').value=value;
  filterEvent('pour-end',{pour:filterState.pourNumber,amount:added,totalWater:value});
  return true;
}
$('#pour-water').oninput=()=>$('#pour-water').setCustomValidity('');
$('#filter-style').onchange=event=>{
  filterState.style=event.target.value;
  resetFilter();
  $('#brewer').value=filterState.style==='pourover'?'V60':'Hario Switch';
  clock();
};
$('#pour-toggle').onclick=()=>{
  if(filterState.complete)return;
  if(filterState.pouring){finishPour();return}
  startFilterPour();
};
$('#valve-toggle').onclick=()=>{
  if(filterState.complete)return;
  if(filterState.pourNumber>0)startTimer();
  filterState.valveOpen=!filterState.valveOpen;
  filterEvent(filterState.valveOpen?'valve-open':'valve-close');
};
$('#finish-filter').onclick=()=>{
  pause();
  filterState.complete=true;
  filterState.pouring=false;
  filterEvent('finish');
  clock();
};
function illustratedValveOpen(ms){
  const recipe=chosenRecipe();
  // Recipe artwork demonstrates the planned flow. Confirmation events record
  // the user's physical actions independently and never gate the illustration.
  return recipe?recipeStatusFor(recipe,ms).stage.valveOpen:filterState.valveOpen;
}
function advanceFilter(ms){
  const dt=Math.max(0,Math.min(.25,(ms-filterState.lastMs)/1000));
  filterState.lastMs=ms;
  if(!dt||filterState.complete)return;
  const recipe=chosenRecipe();
  if(recipe){
    const input=recipeWaterAt(recipe,ms);
    const added=Math.max(0,input-filterState.visualInput);
    filterState.visualInput=input;
    filterState.held=Math.min(250,filterState.held+added);
  }else if(filterState.pouring){
    filterState.held=Math.min(250,filterState.held+dt*5);
  }
  if(illustratedValveOpen(ms)){
    const drained=Math.min(filterState.held,dt*(2+filterState.held*.045));
    filterState.held-=drained;
    filterState.output=Math.min(300,filterState.output+drained);
  }
}
function chooseCoffee(id){
  if(!coffee(id))return;
  if((ticker||elapsed>0)&&page==='session'){
    if(!confirm('Start a new session with this coffee? The current unsaved timer and steps will be reset.'))return;
    $('#timer-reset').click();
  }
  db.active=id;
  db.activeBag=bag(id)?.id||'';
  persist();
  render();
}
$('#home-coffee').onchange=event=>chooseCoffee(event.target.value);
$('#brew-coffee').onchange=event=>{
  const previous=db.active;
  chooseCoffee(event.target.value);
  if(db.active===previous&&event.target.value!==previous){event.target.value=previous;return}
  renderBagSelect();
  const preferred=coffee(db.active)?.brewMethod;
  if(preferred==='espresso'||preferred==='filter')setMethod(preferred);
};
$('#brew-bag').onchange=event=>{
  db.activeBag=event.target.value;
  persist();
  updatePrevious();
};
$('#hero-change-bag').onclick=()=>show('session');
document.addEventListener('keydown',event=>{
  if((event.key==='Enter'||event.key===' ')&&event.target.matches('[data-open]')){
    event.preventDefault();
    event.target.click();
  }
});
function relativeLuminance(hex){
  const rgb=hex.slice(1).match(/../g).map(value=>parseInt(value,16)/255)
    .map(value=>value<=.04045?value/12.92:Math.pow((value+.055)/1.055,2.4));
  return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
}
function colourFor(tone){
  const surface=relativeLuminance(tone);
  const dark=relativeLuminance('#352208');
  const light=relativeLuminance('#fbf5e9');
  const darkContrast=(Math.max(surface,dark)+.05)/(Math.min(surface,dark)+.05);
  const lightContrast=(Math.max(surface,light)+.05)/(Math.min(surface,light)+.05);
  if(Math.max(darkContrast,lightContrast)<4.5)return '#11170d';
  return darkContrast>lightContrast?'#352208':'#fbf5e9';
}
function drawFilterActivity(ms){
  const state=filterState;
  const phase=reducedMotion.matches?0:ms/700;
  context.save();
  context.strokeStyle=crema;
  context.lineWidth=1;
  if(state.held>0){
    const inside=new Path2D('M202 145H320L290 228H235Z');
    context.save();
    context.clip(inside);
    const level=224-Math.min(73,2+state.held*.35);
    context.fillStyle='#fbf5e933';
    context.fillRect(200,level,125,85);
    context.fillStyle=crema;
    for(let index=0;index<700;index++){
      const x=202+(index*.61803398875%1)*118;
      const y=level+(index*.754877666%1)*(230-level);
      context.globalAlpha=.3+(index*.414213562%1)*.4;
      context.fillRect(x,y,.8,.8);
    }
    context.globalAlpha=.8;
    context.strokeStyle=crema;
    context.beginPath();
    context.moveTo(200,level);
    context.quadraticCurveTo(260,level+(reducedMotion.matches?0:Math.sin(phase)*1.4),326,level);
    context.stroke();
    context.restore();
  }
  const recipe=chosenRecipe();
  const visualPour=recipe?(()=>{
    const status=recipeStatusFor(recipe,ms);
    return status.stage.pourEnd!==undefined&&ms/1000<status.stage.pourEnd&&!!state.pourNumber;
  })():state.pouring;
  const pour=streamEnvelope(filterStreams.inlet,visualPour&&ticker!==null,performance.now(),reducedMotion.matches);
  if(pour.head>pour.tail){
    context.save();
    context.beginPath();
    context.rect(180,75+85*pour.tail,110,85*(pour.head-pour.tail));
    context.clip();
    context.beginPath();
    context.moveTo(188,75);
    context.quadraticCurveTo(235,90,263+Math.sin(phase)*12,160);
    context.stroke();
    context.beginPath();
    context.moveTo(188,78);
    context.quadraticCurveTo(233,92,265+Math.sin(phase)*12,160);
    context.stroke();
    context.restore();
  }
  if(state.events.length){
    for(let index=0;index<3;index++){
      const rise=(phase*.16+index/3)%1;
      context.globalAlpha=Math.sin(rise*Math.PI)*.45;
      const x=245+index*16+Math.sin(phase+index)*3;
      const y=130-rise*65;
      context.beginPath();
      context.moveTo(x,y+22);
      context.bezierCurveTo(x-7,y+12,x+7,y+5,x,y);
      context.stroke();
    }
  }
  context.globalAlpha=1;
  if(state.style==='pourover'){context.restore();return}
  const valveOpen=illustratedValveOpen(ms);
  context.strokeStyle=valveOpen?'#fbf5e9':'#e1bb80';
  context.lineWidth=2;
  context.beginPath();
  context.moveTo(282,246);
  context.lineTo(300,valveOpen?253:239);
  context.stroke();
  context.restore();
}


$('#cancel-bag').onclick=()=>$('#new-bag-dialog').close();
$('#new-bag-form').onsubmit=event=>{
  event.preventDefault();
  const newBag={id:uid(),coffeeId:detailId,roastDate:$('#new-bag-date').value,weight:Number($('#new-bag-weight').value)||null};
  db.bags.push(newBag);
  db.active=detailId;
  db.activeBag=newBag.id;
  persist();
  $('#new-bag-dialog').close();
  render();
  toast('Bag added');
};

function chosenRecipe(){return filterRecipes[filterState.recipeId]||null}
function shortTime(seconds){
  const value=Math.max(0,Math.floor(seconds));
  return Math.floor(value/60)+':'+String(value%60).padStart(2,'0');
}
function timerText(seconds){
  const value=Math.max(0,Math.ceil(seconds));
  return String(Math.floor(value/60)).padStart(2,'0')+':'+String(value%60).padStart(2,'0');
}
function applyRecipeDefaults(){
  const recipe=chosenRecipe();
  if(!recipe)return;
  filterState.style=recipe.style;
  $('#dose').value=recipe.dose;
  $('#yield').value='';
  $('#yield').placeholder=recipe.water;
  $('#temp').value=recipe.temp;
  $('#brewer').value=recipe.brewer||'Hario Switch';
}
function renderRecipePlan(){
  const recipe=chosenRecipe();
  $('#recipe-picker').hidden=method!=='filter';
  $('#filter-recipe').value=filterState.recipeId;
  $('#filter-recipe').disabled=filterState.pourNumber>0;
  $('#recipe-customise').disabled=filterState.pourNumber>0;
  $('#recipe-new').disabled=filterState.pourNumber>0;
  if(filterState.pourNumber>0)$('#recipe-editor').hidden=true;
  $('#recipe-plan').hidden=!recipe;
  if(!recipe)return;
  $('#recipe-plan-title').textContent=recipe.dose+' g coffee · '+recipe.water+' g water · '+recipe.temp+'°C';
  $('#recipe-plan-steps').innerHTML=recipe.stages.map(stage=>
    '<li><strong>'+shortTime(stage.at)+' · '+safe(stage.label)+'</strong><br>'+safe(stage.instruction)+'</li>'
  ).join('');
  $('#recipe-source').hidden=!recipe.source;
  $('#recipe-source').textContent=recipe.credit;
  $('#recipe-source').href=recipe.source;
}
function renderGuidedRecipe(milliseconds){
  const recipe=chosenRecipe();
  const guided=method==='filter'&&!!recipe;
  $('.session-layout').classList.toggle('guided',guided);
  $('#recipe-instruction').hidden=!guided;
  $('#recipe-next').hidden=!guided;
  $('#recipe-action').hidden=true;
  $('#recipe-finish').hidden=true;
  if(!guided)return;
  const status=recipeStatusFor(recipe,milliseconds);
  const complete=filterState.complete;
  $('#timer-phase').textContent=complete?'Brew finished':status.stage.label;
  $('#timer-total-label').textContent=complete?'Total brew time':
    status.end===null?'Stage time':'Stage '+(status.index+1)+' of '+recipe.stages.length;
  if(complete)$('#timer-toggle').textContent='Finished';
  $('#recipe-instruction').textContent=complete?'Record your brew below.':
    status.overdue>0?'The target time has passed. Finish when the dripper has drained.':
    status.stage.instruction;
  const next=recipe.stages[status.index+1];
  $('#recipe-next').textContent=next?'Next · '+next.label+' at '+shortTime(next.at):
    recipe.targetEnd===null?'Finish when drained':'Target finish · '+shortTime(recipe.targetEnd);
  const needsValve=filterState.valveOpen!==status.stage.valveOpen;
  $('#recipe-action').hidden=complete||!needsValve;
  $('#recipe-action').textContent=status.stage.valveOpen?'Confirm valve open':'Confirm valve closed';
  $('#recipe-finish').hidden=complete||filterState.pourNumber===0||status.index!==recipe.stages.length-1;
}
function syncRecipeStages(milliseconds){
  const recipe=chosenRecipe();
  if(method!=='filter'||!recipe||!filterState.pourNumber||filterState.complete)return;
  const status=recipeStatusFor(recipe,milliseconds);
  if(filterState.recipeStage===status.index)return;
  for(let index=filterState.recipeStage+1;index<=status.index;index++){
    const stage=recipe.stages[index];
    filterState.events.push({
      type:'recipe-stage',seconds:stage.at,stage:stage.label,
      targetWater:stage.water,planned:true
    });
  }
  filterState.events.sort((a,b)=>a.seconds-b.seconds);
  filterState.recipeStage=status.index;
  renderGuidedRecipe(milliseconds);
}
function startGuidedRecipe(){
  if(filterState.complete)return;
  if(!$('#brew-coffee').value){toast('Choose a coffee first');return}
  filterState.pourNumber=1;
  filterState.pouring=false;
  syncRecipeStages(sessionMs());
  startTimer();
  renderFilter();
}
function recipeMainClock(milliseconds){
  if(filterState.complete)return timerText(Math.floor(milliseconds/1000));
  const status=recipeStatusFor(chosenRecipe(),milliseconds);
  if(status.end===null)return timerText(Math.floor(status.elapsed));
  if(status.overdue>0)return '+'+timerText(Math.floor(status.overdue));
  return timerText(status.remaining);
}
function updateBrewClock(){
  const ms=sessionMs();
  const seconds=Math.floor(ms/1000);
  syncRecipeStages(ms);
  updatePhaseClock(ms);
  const guided=method==='filter'&&!!chosenRecipe();
  updateClock(guided?recipeMainClock(ms):
    String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0')+'.'+Math.floor(ms/100)%10);
  paintTimer();
}
$('#filter-recipe').onchange=event=>{
  filterState.recipeId=event.target.value;
  db.preferredRecipe=filterState.recipeId;persist();
  $('#recipe-editor').hidden=true;
  const recipe=chosenRecipe();
  if(recipe)filterState.style=recipe.style;
  resetFilter();
  applyRecipeDefaults();
  renderRecipePlan();
  clock();
};
$('#recipe-action').onclick=()=>{
  const recipe=chosenRecipe();
  if(!recipe||filterState.complete)return;
  const status=recipeStatusFor(recipe,sessionMs());
  filterState.valveOpen=status.stage.valveOpen;
  filterEvent(filterState.valveOpen?'valve-open':'valve-close');
};
$('#recipe-finish').onclick=()=>$('#finish-filter').onclick();

let editingRecipeId=null;
function refreshRecipeOptions(){
  for(const id of Object.keys(filterRecipes))if(id.startsWith('custom-')&&!db.recipes?.[id])delete filterRecipes[id];
  for(const [id,recipe] of Object.entries(db.recipes||{}))filterRecipes[id]=recipe;
  $('#filter-recipe').innerHTML=Object.entries(filterRecipes).map(([id,recipe])=>
    '<option value="'+safe(id)+'">'+safe(recipe.name)+'</option>').join('')+
    '<option value="manual">Free brew · manual stages</option>';
}
function stageEditorRow(stage={label:'Pour',duration:30,water:250,pour:20,valveOpen:true,instruction:''}){
  const row=document.createElement('fieldset');
  row.className='recipe-stage-editor';
  row.innerHTML='<legend>Stage</legend><div class="stage-fields">'+
    '<label class="stage-name">Stage name<input data-key="label" maxlength="40" value="'+safe(stage.label)+'"></label>'+
    '<label>Duration (seconds)<input data-key="duration" type="number" min="1" max="3600" step="1" value="'+stage.duration+'"></label>'+
    '<label>Total water (g)<input data-key="water" type="number" min="0" max="3000" value="'+stage.water+'"></label>'+
    '<label>Pour for (seconds)<input data-key="pour" type="number" min="0" max="3600" value="'+stage.pour+'"></label>'+
    '<label>Switch valve<select data-key="valveOpen"><option value="false">Closed · immersion</option><option value="true">Open · draining</option></select></label>'+
    '<label class="stage-name">Instructions (optional)<input data-key="instruction" maxlength="240" value="'+safe(stage.instruction)+'"></label></div>'+
    '<div class="stage-edit-actions"><button type="button" data-move="-1" aria-label="Move stage earlier">Move up</button><button type="button" data-move="1" aria-label="Move stage later">Move down</button><button type="button" data-remove>Remove</button></div>';
  row.querySelector('[data-key="valveOpen"]').value=String(stage.valveOpen);
  row.addEventListener('click',event=>{
    const button=event.target.closest('button');if(!button)return;
    if(button.hasAttribute('data-remove'))row.remove();
    else if(button.dataset.move==='-1'&&row.previousElementSibling)row.previousElementSibling.before(row);
    else if(button.dataset.move==='1'&&row.nextElementSibling)row.nextElementSibling.after(row);
    numberEditorStages();
  });
  return row;
}
function numberEditorStages(){
  const rows=[...$('#recipe-editor-stages').children];
  rows.forEach((row,index)=>{
    row.querySelector('legend').textContent='Stage '+(index+1);
    row.querySelector('[data-move="-1"]').disabled=index===0;
    row.querySelector('[data-move="1"]').disabled=index===rows.length-1;
    row.querySelector('[data-remove]').disabled=rows.length===1;
    row.querySelector('[data-key="duration"]').disabled=index===rows.length-1&&$('#recipe-open-end').checked;
    const valve=row.querySelector('[data-key="valveOpen"]');
    valve.disabled=$('#recipe-edit-style').value==='pourover';
    if(valve.disabled)valve.value='true';
  });
  $('#recipe-add-stage').disabled=rows.length>=16;
}
function openRecipeEditor(blank=false){
  if(filterState.pourNumber>0)return;
  const recipe=blank?null:chosenRecipe();
  editingRecipeId=!blank&&db.recipes?.[filterState.recipeId]?filterState.recipeId:null;
  $('#recipe-edit-name').value=recipe?(editingRecipeId?recipe.name:recipe.name+' · my version'):'My filter recipe';
  $('#recipe-edit-style').value=recipe?.style||'hybrid';
  $('#recipe-edit-dose').value=recipe?.dose||15;
  $('#recipe-edit-temp').value=recipe?.temp||93;
  $('#recipe-open-end').checked=recipe?recipe.targetEnd===null:true;
  const rows=recipe?recipe.stages.map((stage,index)=>({...stage,
    duration:(recipe.stages[index+1]?.at??recipe.targetEnd??stage.at+60)-stage.at,
    pour:stage.pourEnd?stage.pourEnd-stage.at:0,
    instruction:stage.note??(recipe.source?'':stage.instruction)
  })):[{label:'Bloom',duration:30,water:45,pour:10,valveOpen:false,instruction:''},
    {label:'Pour',duration:30,water:250,pour:30,valveOpen:true,instruction:''},
    {label:'Drawdown',duration:60,water:250,pour:0,valveOpen:true,instruction:''}];
  $('#recipe-editor-stages').replaceChildren(...rows.map(stageEditorRow));
  $('#recipe-editor-error').textContent='';
  $('#recipe-editor').hidden=false;
  $('#recipe-editor').open=true;
  numberEditorStages();
}
$('#recipe-customise').onclick=()=>openRecipeEditor();
$('#recipe-new').onclick=()=>openRecipeEditor(true);
$('#recipe-add-stage').onclick=()=>{
  const last=$('#recipe-editor-stages').lastElementChild;
  const water=Number(last?.querySelector('[data-key="water"]').value)||0;
  $('#recipe-editor-stages').append(stageEditorRow({label:'New stage',duration:30,water,pour:0,valveOpen:true,instruction:''}));
  numberEditorStages();
};
$('#recipe-open-end').onchange=numberEditorStages;
$('#recipe-edit-style').onchange=numberEditorStages;
$('#recipe-cancel').onclick=()=>{$('#recipe-editor').hidden=true};
$('#recipe-save').onclick=()=>{
  try{
    const draft={name:$('#recipe-edit-name').value,style:$('#recipe-edit-style').value,
      dose:Number($('#recipe-edit-dose').value),temp:Number($('#recipe-edit-temp').value),
      openEnd:$('#recipe-open-end').checked,
      stages:[...$('#recipe-editor-stages').children].map(row=>{
        const get=key=>row.querySelector('[data-key="'+key+'"]').value;
        return {label:get('label'),duration:Number(get('duration')),water:Number(get('water')),
          pour:Number(get('pour')),valveOpen:get('valveOpen')==='true',instruction:get('instruction')};
      })};
    const recipe=compileRecipe(draft);
    const id=editingRecipeId||'custom-'+uid();
    db.recipes??={};db.recipes[id]=recipe;filterRecipes[id]=recipe;
    db.preferredRecipe=id;persist();
    filterState.recipeId=id;filterState.style=recipe.style;
    refreshRecipeOptions();resetFilter();applyRecipeDefaults();renderRecipePlan();clock();
    $('#recipe-editor').hidden=true;toast('Recipe saved');
  }catch(error){$('#recipe-editor-error').textContent=error.message;}
};
refreshRecipeOptions();
if(filterRecipes[db.preferredRecipe]||db.preferredRecipe==='manual')filterState.recipeId=db.preferredRecipe;

function emptyLibrary(){return {schemaVersion:1,coffees:[],bags:[],brews:[],recipes:{},active:null};}
function readLibrary(key){try{return validateLibrary(JSON.parse(localStorage.getItem(key)))}catch{return null}}
let storageKey='dialled-v3',cloud=null,account=null,cloudRevision=0,cloudReady=false,cloudBusy=false,cloudDirty=false,cloudConflict=false,cloudTimer=null,cloudStatus='Saved on this device.';
const guestLibrary=()=>readLibrary('dialled-v3');
function cacheLibrary(){
  try{localStorage.setItem(storageKey,JSON.stringify(db));return true}
  catch{toast('Device storage is full. Download a backup or try a smaller photo.');return false}
}
function queueCloudSave(){
  if(!account)return;
  cloudDirty=true;
  try{localStorage.setItem(storageKey+'-sync',JSON.stringify({revision:cloudRevision,pending:true}))}catch{}
  if(!cloudReady||cloudConflict){cloudStatus=cloudConflict?'Changes need your review.':'Changes saved on this device. Waiting to sync.';renderAccount();return}
  cloudStatus='Saving your collection…';renderAccount();
  clearTimeout(cloudTimer);cloudTimer=setTimeout(flushCloud,650);
}
async function flushCloud(){
  if(!cloud||!account||!cloudReady||cloudBusy||!cloudDirty||cloudConflict)return;
  const owner=account.id;
  cloudBusy=true;cloudDirty=false;renderAccount();
  try{
    const result=await cloud.save(db,cloudRevision,owner);
    if(account?.id!==owner)return;
    cloudRevision=result.revision;
    for(const photo of result.resolvedPhotos){const current=db.coffees.find(item=>item.id===photo.id);if(current?.photo===photo.original)current.photoPath=photo.photoPath;}
    cacheLibrary();
    localStorage.setItem(storageKey+'-sync',JSON.stringify({revision:cloudRevision,pending:cloudDirty}));
    cloudStatus=cloudDirty?'Saving your collection…':'Your collection is up to date.';
  }catch(error){
    if(account?.id!==owner)return;
    cloudDirty=true;
    if(error.conflict){cloudConflict=true;cloudStatus='Changes need your review.';}
    else cloudStatus='Changes saved on this device. Waiting to sync.';
  }finally{cloudBusy=false;renderAccount();if(cloudDirty&&!cloudConflict&&cloudReady&&cloudStatus.startsWith('Saving'))queueCloudSave();}
}
function renderAccount(){
  if(!$('#account-state'))return;
  $('#account-state').textContent=cloudStatus;
  $('#account-note').textContent=account?'Signed in as '+account.email+'. Your collection belongs to this account.':cloud?'Sign in to keep your bags, recipes and brews together across devices. You can also keep using Dialled on this device.':'Your collection stays in this browser. Cloud sign-in is being prepared; download a backup before changing devices.';
  $('#cloud-signin').hidden=!cloud||!!account;
  $('#cloud-signout').hidden=!account;
  $('#cloud-signout').disabled=cloudBusy;
  $('#cloud-retry').hidden=!account||cloudConflict||cloudBusy||(!cloudDirty&&cloudReady);
  $('#cloud-conflict').hidden=!cloudConflict;
  const canMigrate=account&&cloudReady&&!db.coffees.length&&guestLibrary()?.coffees.length;
  $('#cloud-migration').hidden=!canMigrate;
  $('#migration-note').textContent=canMigrate?guestLibrary().coffees.length+' coffees and '+guestLibrary().brews.length+' brews are saved in this browser. Add them to your empty account.':'';
  $('#account-label').textContent=account?'Account':'Save & sync';
}
async function loadAccount(user){
  account=user;cloudReady=false;cloudConflict=false;clearTimeout(cloudTimer);
  storageKey='dialled-user-'+user.id;
  const cached=readLibrary(storageKey);
  let meta={};try{meta=JSON.parse(localStorage.getItem(storageKey+'-sync'))||{}}catch{}
  db=cached||emptyLibrary();cloudRevision=Number(meta.revision)||0;cloudDirty=!!meta.pending;
  cloudStatus='Opening your collection…';refreshRecipeOptions();render();renderHome();renderAccount();
  try{
    const remote=await cloud.load();
    if(account?.id!==user.id)return;
    if(meta.pending&&cached&&remote&&remote.revision!==cloudRevision){
      cloudConflict=true;cloudReady=true;cloudStatus='Changes need your review.';
    }else{
      if(!meta.pending){db=remote?.data||cached||emptyLibrary();cloudRevision=remote?.revision||0;}
      cloudReady=true;cloudStatus='Your collection is up to date.';
      cacheLibrary();refreshRecipeOptions();
      if(cloudDirty)queueCloudSave();
    }
  }catch{cloudStatus='Your account is offline. Changes will stay on this device until you reconnect.';}
  render();renderHome();renderAccount();
}
async function bootCloud(){
  try{
    cloud=await createCloud(session=>{
      if(session?.user){if(account?.id!==session.user.id)loadAccount(session.user);}
      else if(account){
        account=null;cloudReady=false;cloudDirty=false;cloudConflict=false;clearTimeout(cloudTimer);
        storageKey='dialled-v3';db=readLibrary(storageKey)||emptyLibrary();
        $('#timer-reset').click();cloudStatus='Saved on this device.';
        refreshRecipeOptions();render();renderHome();renderAccount();show('brew');
      }
    });
  }catch{cloud=null;}
  renderAccount();
}
$('#cloud-signin').onclick=async()=>{try{await cloud.signIn()}catch{$('#account-message').textContent='Sign-in could not start. Please try again.'}};
$('#cloud-signout').onclick=async()=>{
  if((elapsed>0||ticker)&&!confirm('Sign out and reset this unfinished brew?'))return;
  if(cloudDirty&&!confirm('Some changes have not synced. They will remain on this device. Sign out?'))return;
  try{await cloud.signOut()}catch{$('#account-message').textContent='Could not sign out. Please try again.'}
};
$('#cloud-retry').onclick=()=>{if(!cloudReady)loadAccount(account);else flushCloud()};
$('#cloud-migrate').onclick=()=>{if(!account||!cloudReady||db.coffees.length||!guestLibrary())return;db=structuredClone(guestLibrary());persist();refreshRecipeOptions();render();renderHome();renderAccount();show('brew');toast('Your collection is being saved to your account');};
$('#conflict-load').onclick=async()=>{
  try{
    const remote=await cloud.load();if(!remote)throw Error();
    localStorage.setItem(storageKey+'-before-reload',JSON.stringify(db));
    db=remote.data;cloudRevision=remote.revision;cloudConflict=false;cloudDirty=false;cloudReady=true;
    cacheLibrary();localStorage.setItem(storageKey+'-sync',JSON.stringify({revision:cloudRevision,pending:false}));
    cloudStatus='Your collection is up to date.';refreshRecipeOptions();render();renderHome();renderAccount();toast('Cloud copy loaded');
  }catch{$('#account-message').textContent='Could not load the cloud copy. Your device copy is unchanged.'}
};
window.addEventListener('online',()=>{if(account){if(cloudReady)flushCloud();else loadAccount(account)}});

async function exportLibrary(){
  try{
    const backup=structuredClone(db);
    for(const coffee of backup.coffees){
      if(coffee.photoPath){
        const response=await fetch(coffee.photo);if(!response.ok)throw Error();
        coffee.photo=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;response.blob().then(blob=>reader.readAsDataURL(blob)).catch(reject)});
        delete coffee.photoPath;
      }
    }
    const blob=new Blob([JSON.stringify(backup,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download='dialled-backup-'+today()+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    toast('Backup downloaded');
  }catch{toast('Could not include a bag photo. Reconnect and try the backup again.');}
}
$('#export').onclick=exportLibrary;$('#account-export').onclick=exportLibrary;$('#conflict-export').onclick=exportLibrary;

function renderHome(){
  const hasCoffee=db.coffees.length>0;
  $('.featured-coffee').hidden=!hasCoffee;
  $('.brew-selection').hidden=!hasCoffee;
  $('#home-empty').hidden=hasCoffee;
  $('#home-start').disabled=!hasCoffee;
  $('#home-start').textContent=hasCoffee&&(elapsed>0||ticker||readDraft())?'Resume brew':'Brew';
  const last=db.brews.at(-1);
  $('#home-last').hidden=!last;
  if(last){
    const bean=coffee(last.coffeeId);
    $('#home-last-coffee').textContent=bean?[bean.roaster,bean.name].filter(Boolean).join(' · '):'Previous coffee';
    $('#home-last-settings').textContent=[last.method==='filter'?'Filter':'Espresso',last.dose+' g coffee',last.yield==null?'':last.yield+' g '+(last.method==='filter'?'water':'yield'),last.seconds==null?'':last.seconds+' s',last.grind?'Grind '+last.grind:'',last.taste].filter(Boolean).join(' · ');
    $('#home-repeat').disabled=!bean;
    $('#home-compare').hidden=db.brews.filter(item=>item.coffeeId===last.coffeeId&&item.method===last.method).length<2;
  }
  $('#home-recipes').innerHTML=Object.entries(filterRecipes).map(([id,recipe])=>'<article class="recipe-row"><div><h2>'+safe(recipe.name)+'</h2><p>'+recipe.dose+' g coffee · '+recipe.water+' g water · '+recipe.stages.length+' stages</p></div><button class="btn ghost" data-use-recipe="'+safe(id)+'">Use recipe</button></article>').join('');
  renderAccount();
}
$('#home-start').onclick=()=>{if(elapsed>0||ticker){show('session');return}if(readDraft()){restoreDraft();return}show(db.coffees.length?'session':'editor')};
$('#home-repeat').onclick=()=>{
  const last=db.brews.at(-1);if(!last||!coffee(last.coffeeId))return;
  if(!prepareNewBrew())return;
  db.active=last.coffeeId;db.activeBag=last.bagId;persist();show('session');setMethod(last.method);$('#use-previous').click();
};
function prepareNewBrew(){
  if((elapsed>0||ticker||filterState.pourNumber>0)&&!confirm('Start a new brew and reset the unfinished session?'))return false;
  $('#timer-reset').click();return true;
}
function useRecipe(id,edit=false){
  if(!prepareNewBrew())return;
  show('session');setMethod('filter');
  filterState.recipeId=id;filterState.style=filterRecipes[id]?.style||'hybrid';resetFilter();applyRecipeDefaults();renderRecipePlan();clock();
  if(edit)openRecipeEditor(true);
}
$('#book-create').onclick=()=>useRecipe('emi-switch',true);
document.addEventListener('click',event=>{const button=event.target.closest('[data-use-recipe]');if(button)useRecipe(button.dataset.useRecipe)});
$('#home-compare').onclick=()=>{
  const latest=db.brews.at(-1);if(!latest)return;
  const entries=db.brews.filter(item=>item.coffeeId===latest.coffeeId&&item.method===latest.method).slice(-2);
  if(entries.length<2)return;
  const labels=[['dose','Coffee',' g'],['yield',latest.method==='filter'?'Water':'Yield',' g'],['seconds','Time',' s'],['grind','Grind',''],['taste','Taste',''],['notes','Notes','']];
  $('#comparison').innerHTML='<table><thead><tr><th>Setting</th><th>Previous</th><th>Latest</th></tr></thead><tbody>'+labels.map(([key,label,unit])=>'<tr><th>'+label+'</th>'+entries.map(item=>'<td>'+safe(item[key]==null||item[key]===''?'—':item[key])+(item[key]!=null&&item[key]!==''?unit:'')+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
  show('compare');
};
function updateGrinder(){
  const inputs=['grinder-time','grinder-measured','grinder-target'].map(id=>$('#'+id));
  const [seconds,measured,target]=inputs.map(input=>Number(input.value));
  const complete=inputs.every(input=>input.value.trim()!=='');
  const valid=complete&&inputs.every(input=>input.validity.valid)&&[seconds,measured,target].every(value=>Number.isFinite(value)&&value>0);
  const result=seconds*target/measured;
  const inRange=valid&&result>=0.1&&result<=300;
  $('#grinder-result').textContent=inRange?result.toFixed(1)+' s':'—';
  const change=result-seconds;
  $('#grinder-change').textContent=!complete?'Enter all three values to calculate your adjustment.':!valid?'Use a time from 0.1–300 s and weights from 0.1–200 g.':!inRange?'The suggested time is outside 0.1–300 s. Check your measurements.':Math.abs(change)<0.05?'Your measured dose already matches the target.':(change>0?'Increase':'Decrease')+' your timer by '+Math.abs(change).toFixed(1)+' s, from '+seconds.toFixed(1)+' s to '+result.toFixed(1)+' s.';
}
for(const id of ['grinder-time','grinder-measured','grinder-target'])$('#'+id).addEventListener('input',updateGrinder);
function updateCalculator(){
  const dose=Number($('#calc-dose').value),ratio=Number($('#calc-ratio').value);
  const valid=Number.isFinite(dose)&&Number.isFinite(ratio)&&dose>=1&&dose<=100&&ratio>=.5&&ratio<=30;
  $('#calc-result').textContent=valid?Number((dose*ratio).toFixed(1))+' g':'—';
  $('#calc-result-label').textContent=$('#calc-method').value==='filter'?'total water':'espresso yield';
  $('#calc-error').textContent=valid?'':'Use a dose from 1–100 g and a ratio from 0.5–30.';
  $('#calc-apply').disabled=!valid;return valid;
}
for(const id of ['calc-dose','calc-ratio','calc-method'])$('#'+id).addEventListener('input',updateCalculator);
$('#calc-apply').onclick=()=>{
  if(!updateCalculator())return;
  if(!db.coffees.length){toast('Add a coffee first');show('editor');return;}
  const type=$('#calc-method').value;
  if(!prepareNewBrew())return;
  if(type==='filter')useRecipe('manual');else{show('session');setMethod('espresso');}
  $('#dose').value=$('#calc-dose').value;$('#yield').value=Number((Number($('#calc-dose').value)*Number($('#calc-ratio').value)).toFixed(1));toast('Ratio loaded');
};
let lastDraftWrite=0;
function readDraft(){
  try{
    const draft=JSON.parse(localStorage.getItem(storageKey+'-brew-draft'));
    return draftElapsed(draft)!==null&&coffee(draft.coffeeId)&&['espresso','filter'].includes(draft.method)?draft:null;
  }catch{return null}
}
function saveDraft(force=false){
  if(!$('#brew-coffee').value||!(elapsed>0||ticker||filterState.pourNumber>0))return;
  if(!force&&Date.now()-lastDraftWrite<3000)return;
  lastDraftWrite=Date.now();
  const fields={};for(const key of ['dose','yield','seconds','grind','temp','taste','notes'])fields[key]=$('#'+key).value;
  try{localStorage.setItem(storageKey+'-brew-draft',JSON.stringify({
    savedAt:Date.now(),elapsed:sessionMs(),running:!!ticker,method,manualTime,
    coffeeId:$('#brew-coffee').value,bagId:$('#brew-bag').value,fields,filterState
  }))}catch{}
}
function restoreDraft(){
  const draft=readDraft();if(!draft)return;
  db.active=draft.coffeeId;db.activeBag=draft.bagId;show('session');setMethod(draft.method);
  Object.assign(filterState,draft.filterState);
  if(!filterRecipes[filterState.recipeId]&&filterState.recipeId!=='manual')filterState.recipeId='manual';
  elapsed=draftElapsed(draft);manualTime=!!draft.manualTime;
  for(const [key,value] of Object.entries(draft.fields||{}))if(['dose','yield','seconds','grind','temp','taste','notes'].includes(key))$('#'+key).value=value;
  renderFilter();clock();
  if(draft.running&&!filterState.complete)startTimer();else $('#timer-toggle').textContent=filterState.complete?'Finished':'Resume';
  toast('Unfinished brew restored');
}
window.addEventListener('pagehide',()=>saveDraft(true));
document.addEventListener('visibilitychange',()=>{saveDraft(true);if(!document.hidden){clock();renderHome()}});
initPhotoEditor({getPhoto:()=>photoData||$('#bag-image-url').value.trim(),onApply:value=>{photoData=value;photoFramed=true;savedImageUrl=$('#bag-image-url').value.trim();toast('Image framing updated');}});
initUIMotion();renderHome();updateCalculator();bootCloud();

render();clock();})();
