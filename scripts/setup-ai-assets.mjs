import {mkdir,copyFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
await mkdir('public/ai/ort',{recursive:true});
for(const name of ['ort.wasm.min.js','ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm']){
  await copyFile('node_modules/onnxruntime-web/dist/'+name,'public/ai/ort/'+name);
}
const model=await readFile('public/ai/u2netp.onnx');
if(createHash('sha256').update(model).digest('hex')!=='309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8')throw Error('Unexpected AI model checksum');
