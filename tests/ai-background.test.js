import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/ai/mask-utils.js';
import {startBackgroundRemoval} from '../ai-background.js';
test('AI matte cleanup keeps the main subject and soft edges, removing detached objects',()=>{
 const mask=new Uint8ClampedArray(30*20);
 for(let y=3;y<15;y++)for(let x=3;x<12;x++)mask[y*30+x]=255;
 mask[5*30+2]=70;
 for(let y=4;y<8;y++)for(let x=22;x<26;x++)mask[y*30+x]=255;
 const clean=globalThis.keepMainSubject(mask,30,20);
 assert.equal(clean[5*30+5],255);assert.equal(clean[5*30+2],70);assert.equal(clean[5*30+23],0);
 assert.equal(mask[5*30+23],255);
});
test('cancelling AI stops its worker and rejects the pending result',async()=>{
 const previous=globalThis.Worker;let terminated=false;
 globalThis.Worker=class{postMessage(){}terminate(){terminated=true;}};
 try{const job=startBackgroundRemoval(new Uint8ClampedArray(4));const rejection=assert.rejects(job.promise,{name:'AbortError'});job.cancel();await rejection;assert.equal(terminated,true);}finally{globalThis.Worker=previous;}
});
