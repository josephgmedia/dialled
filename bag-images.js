// Display-only trimming: saved originals and cloud photos remain unchanged.
export function visibleBounds(pixels, width, height) {
  let left=width, top=height, right=-1, bottom=-1;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    if(pixels[(y*width+x)*4+3]<12)continue;
    left=Math.min(left,x);right=Math.max(right,x);
    top=Math.min(top,y);bottom=Math.max(bottom,y);
  }
  if(right<left)return null;
  return {left,top,width:right-left+1,height:bottom-top+1};
}

export function initBagImages() {
  const cache=new Map();
  function trimmed(source){
    if(cache.has(source))return cache.get(source);
    const task=(async()=>{
      const image=new Image();image.crossOrigin='anonymous';image.referrerPolicy='no-referrer';
      image.src=source;
      try{
        await image.decode();
        const scale=Math.min(1,1000/Math.max(image.naturalWidth,image.naturalHeight));
        const canvas=document.createElement('canvas');
        canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
        canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
        const ctx=canvas.getContext('2d',{willReadFrequently:true});
        ctx.drawImage(image,0,0,canvas.width,canvas.height);
        const bounds=visibleBounds(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height);
        if(!bounds||(bounds.width===canvas.width&&bounds.height===canvas.height))return source;
        const crop=document.createElement('canvas');crop.width=bounds.width;crop.height=bounds.height;
        crop.getContext('2d').drawImage(canvas,bounds.left,bounds.top,bounds.width,bounds.height,0,0,bounds.width,bounds.height);
        return crop.toDataURL('image/png');
      }catch{return source;} // External images without CORS still fit the shared frame.
    })();
    if(cache.size>=48)cache.delete(cache.keys().next().value);
    cache.set(source,task);return task;
  }
  function prepare(img){
    if(img.dataset.bagPrepared||img.dataset.bagFramed==='true')return;
    img.dataset.bagPrepared='true';const source=img.src;
    trimmed(source).then(result=>{if(img.isConnected&&img.src===source)img.src=result;});
  }
  function scan(root){
    if(root.nodeType!==1)return;
    if(root.matches('.bag-object img'))prepare(root);
    root.querySelectorAll('.bag-object img').forEach(prepare);
  }
  scan(document.documentElement);
  new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(scan)))
    .observe(document.body,{childList:true,subtree:true});
}
