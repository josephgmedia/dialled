import test from 'node:test';
import assert from 'node:assert/strict';
import {validateLibrary} from '../library.js';
const valid=()=>({coffees:[{id:'coffee-1',name:'Test',roaster:'Roaster'}],bags:[{id:'bag-1',coffeeId:'coffee-1'}],brews:[]});
test('legacy device collections migrate without changing the source',()=>{
  const source=valid();const result=validateLibrary(source);
  assert.deepEqual(result.coffees[0].collections,[]);assert.equal(result.schemaVersion,1);assert.equal(source.schemaVersion,undefined);
});
test('malformed or unsafe backup records are rejected before rendering',()=>{
  const input=valid();input.coffees[0].id='x" onclick="bad';assert.throws(()=>validateLibrary(input));
  input.coffees[0].id='coffee-1';input.coffees.push({...input.coffees[0]});assert.throws(()=>validateLibrary(input));
  assert.throws(()=>validateLibrary({coffees:[],bags:[],brews:'wrong'}));
});
