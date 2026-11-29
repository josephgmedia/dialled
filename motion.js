// A travelling stream head, followed by a shorter release from the source.
// Wall time keeps the animation independent of recipe/stage clock changes.
function streamEnvelope(state,active,now,reduced=false){
  const ease=value=>1-Math.pow(1-Math.max(0,Math.min(1,value)),3);
  if(reduced){state.active=active;state.moving=false;return {head:active?1:0,tail:0};}
  if(active&&!state.active){state.started=now;state.stopped=null;}
  if(!active&&state.active)state.stopped=now;
  state.active=active;
  if(state.started==null){state.moving=false;return {head:0,tail:0};}
  const head=ease(((active?now:state.stopped??now)-state.started)/550);
  const tail=active?0:head*ease((now-(state.stopped??now))/320);
  state.moving=active?head<1:tail<head;
  return {head,tail};
}

export {streamEnvelope};

const uiAnimations=new Set();
const reducedUI=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const easing='cubic-bezier(.16,1,.3,1)';
export function transitionPage(update){
  for(const animation of uiAnimations)animation.cancel();
  uiAnimations.clear();
  const source=document.querySelector('.screen.active .transition-source img')||document.querySelector('.screen.active .featured-art img,.screen.active .detail-hero img');
  const before=source?.getBoundingClientRect();
  const image=source?.cloneNode(true);
  update();
  if(reducedUI())return;
  const screen=document.querySelector('.screen.active');
  const arrival=screen.animate([
    {opacity:.5,clipPath:'inset(0 0 0 12px)',transform:'translateX(10px)'},
    {opacity:1,clipPath:'inset(0)',transform:'translateX(0)'}
  ],{duration:320,easing});
  uiAnimations.add(arrival);arrival.finished.catch(()=>{}).finally(()=>uiAnimations.delete(arrival));
  const target=document.querySelector('.screen.active .detail-hero img,.screen.active .featured-art img');
  if(!source||!target||source.src!==target.src||!before?.width||before.bottom<0||before.top>innerHeight)return;
  const after=target.getBoundingClientRect();
  if(!after.width)return;
  Object.assign(image.style,{left:before.left+'px',top:before.top+'px',width:before.width+'px',height:before.height+'px'});
  image.className='transition-image';image.alt='';image.setAttribute('aria-hidden','true');
  document.body.append(image);target.style.visibility='hidden';
  const travel=image.animate([
    {transform:'translate(0,0) scale(1,1)'},
    {transform:`translate(${after.left-before.left}px,${after.top-before.top}px) scale(${after.width/before.width},${after.height/before.height})`}
  ],{duration:440,easing,fill:'forwards'});
  uiAnimations.add(travel);
  travel.finished.catch(()=>{}).finally(()=>{target.style.visibility='';image.remove();uiAnimations.delete(travel);});
}
export function initUIMotion(){
  const disclosures=new WeakMap();
  document.addEventListener('click',event=>{
    const card=event.target.closest('[data-open]');
    document.querySelectorAll('.transition-source').forEach(node=>node.classList.remove('transition-source'));
    if(card&&!event.target.closest('[data-star]'))card.classList.add('transition-source');
    const summary=event.target.closest('summary');
    if(!summary||reducedUI()||event.target.closest('button,input,select,a'))return;
    const details=summary.parentElement;
    if(details.tagName!=='DETAILS')return;
    event.preventDefault();
    const previous=disclosures.get(details);
    const from=details.getBoundingClientRect().height;
    const opening=!(previous?.opening??details.open);
    previous?.animation.cancel();
    details.open=true;
    details.style.overflow='hidden';
    const css=getComputedStyle(details);
    const collapsed=summary.getBoundingClientRect().height+parseFloat(css.paddingTop)+parseFloat(css.paddingBottom)+parseFloat(css.borderTopWidth)+parseFloat(css.borderBottomWidth);
    const to=opening?details.getBoundingClientRect().height:collapsed;
    const animation=details.animate([{height:from+'px'},{height:to+'px'}],{duration:opening?260:180,easing});
    const state={animation,opening};disclosures.set(details,state);
    animation.finished.then(()=>{
      if(disclosures.get(details)!==state)return;
      details.open=opening;details.style.overflow='';disclosures.delete(details);
    }).catch(()=>{});
  },true);
}
