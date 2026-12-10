import test from 'node:test';
import assert from 'node:assert/strict';
import {visibleBounds} from '../bag-images.js';
test('bag bounds ignore transparent padding and preserve the complete visible object',()=>{
  const pixels=new Uint8ClampedArray(8*10*4);
  for(let y=2;y<9;y++)for(let x=1;x<6;x++)pixels[(y*8+x)*4+3]=255;
  assert.deepEqual(visibleBounds(pixels,8,10),{left:1,top:2,width:5,height:7});
  assert.equal(visibleBounds(new Uint8ClampedArray(16),2,2),null);
  const opaque=new Uint8ClampedArray(16).fill(255);
  assert.deepEqual(visibleBounds(opaque,2,2),{left:0,top:0,width:2,height:2});
});
