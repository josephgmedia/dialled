// Removes only background-coloured pixels connected to the outside edge.
export function isolatePlainBackground(data,width,height,tolerance=40){
  const output=new Uint8ClampedArray(data),seen=new Uint8Array(width*height),queue=new Uint32Array(width*height);
  const corners=[0,width-1,(height-1)*width,width*height-1].filter(p=>data[p*4+3]>240);
  const matches=p=>data[p*4+3]<12||corners.some(c=>Math.max(...[0,1,2].map(k=>Math.abs(data[p*4+k]-data[c*4+k])))<=tolerance);
  let head=0,tail=0;
  function add(p){if(seen[p])return;seen[p]=1;if(matches(p))queue[tail++]=p;}
  for(let x=0;x<width;x++){add(x);add((height-1)*width+x);}
  for(let y=0;y<height;y++){add(y*width);add(y*width+width-1);}
  while(head<tail){const p=queue[head++],x=p%width,y=Math.floor(p/width);output[p*4+3]=0;
    if(x)add(p-1);if(x<width-1)add(p+1);if(y)add(p-width);if(y<height-1)add(p+width);
  }
  return output;
}

export function initPhotoEditor({getPhoto,onApply}){
  const field=document.querySelector('#photo').closest('.field');
  const adjust=document.createElement('button');adjust.type='button';adjust.className='text-action photo-adjust';adjust.textContent='Crop & position image';
  const panel=document.createElement('div');panel.className='photo-editor';panel.hidden=true;
  panel.innerHTML=`<h3>Position your bag</h3><p>Drag the image or use the controls. The frame shows how your image will fit in a card.</p>
    <canvas width="420" height="560" aria-label="Bag crop preview. Use the position sliders to adjust without dragging."></canvas>
    <div class="photo-sliders"><label>Zoom <input data-crop="zoom" type="range" min="0.4" max="3" step="0.01" value="1"></label>
    <label>Horizontal position <input data-crop="x" type="range" min="-0.8" max="0.8" step="0.01" value="0"></label>
    <label>Vertical position <input data-crop="y" type="range" min="-0.8" max="0.8" step="0.01" value="0"></label></div>
    <details><summary>Remove a plain background</summary><p>Best for a bag against a single, even colour, with space around its edges. Busy photos may need a separate cutout tool. Everything is processed on your device.</p>
    <label>Background tolerance <input data-crop="tolerance" type="range" min="5" max="100" step="1" value="35"></label>
    <button type="button" class="btn ghost" data-crop-action="remove">Remove background</button></details>
    <p class="helper" role="status" data-crop-status></p><div class="button-row"><button type="button" class="btn" data-crop-action="apply">Use this image</button><button type="button" class="btn ghost" data-crop-action="reset">Reset image</button><button type="button" class="text-action" data-crop-action="cancel">Cancel</button></div>`;
  field.append(adjust,panel);
  const canvas=panel.querySelector('canvas'),ctx=canvas.getContext('2d'),status=panel.querySelector('[data-crop-status]');
  const sliders=Object.fromEntries([...panel.querySelectorAll('[data-crop]')].map(el=>[el.dataset.crop,el]));
  let original=null,image=null,generation=0,drag=null,working=false;
  function draw(){if(!image)return;ctx.clearRect(0,0,420,560);const s=Math.min(420/image.width,560/image.height)*Number(sliders.zoom.value);
    const w=image.width*s,h=image.height*s;ctx.drawImage(image,(420-w)/2+Number(sliders.x.value)*420,(560-h)/2+Number(sliders.y.value)*560,w,h);}
  function controls(){sliders.zoom.value='1';sliders.x.value=sliders.y.value='0';draw();}
  async function open(source){const run=++generation;if(!source){alert('Choose a photo or enter a direct image URL first.');return;}
    status.textContent='Loading image…';panel.hidden=false;working=true;canvas.style.backgroundColor=document.querySelector('#tone').value;
    try{const img=new Image();img.crossOrigin='anonymous';img.src=source;await img.decode();if(run!==generation)return;
      const resized=document.createElement('canvas'),scale=Math.min(1,1200/Math.max(img.naturalWidth,img.naturalHeight));
      resized.width=Math.round(img.naturalWidth*scale);resized.height=Math.round(img.naturalHeight*scale);resized.getContext('2d').drawImage(img,0,0,resized.width,resized.height);
      // Ensure external images can be exported before the user starts editing.
      resized.getContext('2d').getImageData(0,0,1,1);original=resized;image=resized;controls();status.textContent='Your image changes when you choose “Use this image”.';
    }catch{panel.hidden=true;alert('Could not open that image for editing. Download it and choose the image file instead.');}
    finally{if(run===generation)working=false;}
  }
  adjust.onclick=()=>open(getPhoto());
  document.querySelector('#photo').onchange=async event=>{const file=event.target.files[0];if(!file)return;const url=URL.createObjectURL(file);try{await open(url);}finally{URL.revokeObjectURL(url);event.target.value='';}};
  Object.values(sliders).forEach(el=>el.addEventListener('input',draw));
  canvas.addEventListener('pointerdown',e=>{if(!image||working)return;drag={x:e.clientX,y:e.clientY,ox:Number(sliders.x.value),oy:Number(sliders.y.value)};canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener('pointermove',e=>{if(!drag)return;const r=canvas.getBoundingClientRect();sliders.x.value=String(Math.max(-.8,Math.min(.8,drag.ox+(e.clientX-drag.x)/r.width)));sliders.y.value=String(Math.max(-.8,Math.min(.8,drag.oy+(e.clientY-drag.y)/r.height)));draw();});
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,()=>drag=null);
  panel.querySelector('[data-crop-action=reset]').onclick=()=>{if(!original||working)return;image=original;controls();status.textContent='Original image restored.';};
  panel.querySelector('[data-crop-action=cancel]').onclick=()=>{++generation;panel.hidden=true;};
  panel.querySelector('[data-crop-action=remove]').onclick=()=>{if(!original||working)return;const clean=document.createElement('canvas');clean.width=original.width;clean.height=original.height;const context=clean.getContext('2d');context.drawImage(original,0,0);const pixels=context.getImageData(0,0,clean.width,clean.height);pixels.data.set(isolatePlainBackground(pixels.data,clean.width,clean.height,Number(sliders.tolerance.value)));context.putImageData(pixels,0,0);image=clean;draw();status.textContent='Preview the edges. Reset image restores the background.';};
  panel.querySelector('[data-crop-action=apply]').onclick=()=>{if(!image||working)return;draw();const pixels=ctx.getImageData(0,0,420,560).data;if(!pixels.some((value,index)=>index%4===3&&value>12)){status.textContent='Move your bag back into the frame before saving.';return;}onApply(canvas.toDataURL('image/webp',.9));panel.hidden=true;};
  document.querySelector('#coffee-form').addEventListener('submit',event=>{if(!panel.hidden){event.preventDefault();event.stopImmediatePropagation();status.textContent='Choose “Use this image” or Cancel before saving your coffee.';panel.scrollIntoView({block:'center',behavior:'smooth'});}},true);
  document.querySelector('#coffee-form').addEventListener('reset',()=>{++generation;panel.hidden=true;working=false;original=image=null;});
}
