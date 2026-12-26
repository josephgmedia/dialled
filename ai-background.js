// Inference runs in an expendable worker so cancel really stops CPU/memory use.
export function startBackgroundRemoval(pixels,onProgress=()=>{}){
  let worker,timer,settled=false,rejectTask;
  const finish=()=>{settled=true;clearTimeout(timer);worker?.terminate();};
  const promise=new Promise((resolve,reject)=>{
    rejectTask=reject;
    try{
      worker=new Worker('/ai/background-worker.js');
      worker.onmessage=event=>{
        const message=event.data;
        if(message.type==='progress')onProgress(message.text);
        if(message.type==='result'){finish();resolve(message.mask);}
        if(message.type==='error'){finish();reject(new Error(message.text));}
      };
      worker.onerror=()=>{finish();reject(new Error('AI removal could not run on this device. Try again or use a smaller photo.'));};
      timer=setTimeout(()=>{finish();reject(new Error('AI removal took too long. Try again with a closer photo of the bag.'));},180000);
      worker.postMessage({pixels},[pixels.buffer]);
    }catch(error){finish();reject(error);}
  });
  return {promise,cancel(){if(settled)return;finish();rejectTask(Object.assign(new Error('Cancelled'),{name:'AbortError'}));}};
}

export function applyMask(source,mask){
  if(mask.length!==320*320)throw Error('Invalid AI result.');
  const small=document.createElement('canvas');small.width=small.height=320;
  const brush=small.getContext('2d'),pixels=brush.createImageData(320,320);
  for(let i=0;i<mask.length;i++)pixels.data.set([255,255,255,mask[i]],i*4);
  brush.putImageData(pixels,0,0);
  const output=document.createElement('canvas');output.width=source.width;output.height=source.height;
  const context=output.getContext('2d');context.drawImage(source,0,0);
  context.globalCompositeOperation='destination-in';context.drawImage(small,0,0,output.width,output.height);
  return output;
}
