// Keep the largest connected subject; exclude unrelated detached objects.
globalThis.keepMainSubject=function(mask,width,height){
  const labels=new Int32Array(mask.length),queue=new Uint32Array(mask.length);let label=0,best=0,bestSize=0;
  for(let start=0;start<mask.length;start++){
    if(mask[start]<128||labels[start])continue;
    label++;let head=0,tail=1;queue[0]=start;labels[start]=label;
    function add(p){if(!labels[p]&&mask[p]>=128){labels[p]=label;queue[tail++]=p;}}
    while(head<tail){const p=queue[head++],x=p%width,y=Math.floor(p/width);if(x)add(p-1);if(x<width-1)add(p+1);if(y)add(p-width);if(y<height-1)add(p+width);}
    if(tail>bestSize){bestSize=tail;best=label;}
  }
  if(bestSize<32)throw Error('Could not identify a clear bag. Try a closer photo.');
  const keep=new Uint8Array(mask.length);
  for(let p=0;p<labels.length;p++)if(labels[p]===best)keep[p]=1;
  // Retain the soft edge surrounding that subject for a natural alpha matte.
  for(let step=0;step<3;step++){
    const next=keep.slice();for(let p=0;p<keep.length;p++){if(keep[p]||mask[p]===0)continue;const x=p%width,y=Math.floor(p/width);if((x&&keep[p-1])||(x<width-1&&keep[p+1])||(y&&keep[p-width])||(y<height-1&&keep[p+width]))next[p]=1;}keep.set(next);
  }
  return mask.map((value,p)=>keep[p]?value:0);
};
