/* U2Netp (Apache-2.0) + ONNX Runtime Web (MIT). See THIRD-PARTY.txt. */
let session;
importScripts('/ai/mask-utils.js');
async function initialise(){
  importScripts('/ai/ort/ort.wasm.min.js');
  ort.env.wasm.numThreads=1;
  ort.env.wasm.wasmPaths='/ai/ort/';
  const response=await fetch('/ai/u2netp.onnx');
  if(!response.ok)throw Error('Could not download the AI model.');
  const reader=response.body.getReader(),chunks=[];let loaded=0;
  const total=Number(response.headers.get('content-length'))||4574861;
  for(;;){const {done,value}=await reader.read();if(done)break;chunks.push(value);loaded+=value.length;postMessage({type:'progress',text:'Downloading AI model… '+Math.min(100,Math.round(loaded/total*100))+'%'});}
  const bytes=new Uint8Array(loaded);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  postMessage({type:'progress',text:'Preparing AI…'});
  return ort.InferenceSession.create(bytes,{executionProviders:['wasm'],graphOptimizationLevel:'all'});
}
onmessage=async event=>{
  try{
    if(!session)session=await initialise();
    const {pixels}=event.data,size=320*320,input=new Float32Array(size*3);
    let maximum=0;for(let p=0;p<size;p++)for(let c=0;c<3;c++)maximum=Math.max(maximum,pixels[p*4+c]);
    maximum=Math.max(maximum,1);const mean=[.485,.456,.406],std=[.229,.224,.225];
    for(let p=0;p<size;p++)for(let c=0;c<3;c++)input[c*size+p]=(pixels[p*4+c]/maximum-mean[c])/std[c];
    postMessage({type:'progress',text:'Finding your coffee bag…'});
    const result=await session.run({[session.inputNames[0]]:new ort.Tensor('float32',input,[1,3,320,320])});
    const values=result[session.outputNames[0]].data;
    let min=Infinity,max=-Infinity;for(const value of values){min=Math.min(min,value);max=Math.max(max,value);}
    if(!Number.isFinite(min)||max-min<.00001)throw Error('Could not identify a clear subject. Try a closer photo of the bag.');
    let mask=new Uint8ClampedArray(size);
    for(let i=0;i<size;i++)mask[i]=Math.round(Math.max(0,Math.min(1,((values[i]-min)/(max-min)-.04)/.92))*255);
    mask=keepMainSubject(mask,320,320);
    for(const tensor of Object.values(result))tensor.dispose();
    postMessage({type:'result',mask},[mask.buffer]);
  }catch(error){postMessage({type:'error',text:error.message||'Background removal failed.'});}
};
