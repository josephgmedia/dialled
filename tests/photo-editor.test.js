import test from 'node:test';
import assert from 'node:assert/strict';
import {isolatePlainBackground} from '../photo-editor.js';
test('background isolation removes only matching pixels connected to the edge',()=>{
 const pixels=new Uint8ClampedArray(5*5*4).fill(255);
 for(let y=1;y<4;y++)for(let x=1;x<4;x++){const p=(y*5+x)*4;pixels[p]=80;pixels[p+1]=30;pixels[p+2]=10;}
 // A white label enclosed inside the bag must remain opaque.
 pixels.set([255,255,255,255],(2*5+2)*4);
 const result=isolatePlainBackground(pixels,5,5,20);
 assert.equal(result[3],0);assert.equal(result[(1*5+1)*4+3],255);assert.equal(result[(2*5+2)*4+3],255);
 assert.equal(pixels[3],255,'original is unchanged');
});
