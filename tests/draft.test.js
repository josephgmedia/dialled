import test from 'node:test';
import assert from 'node:assert/strict';
import {draftElapsed} from '../draft.js';
test('a running brew catches up after reload or screen lock',()=>{
  assert.equal(draftElapsed({elapsed:30000,running:true,savedAt:1000},11000),40000);
  assert.equal(draftElapsed({elapsed:30000,running:false,savedAt:1000},11000),30000);
  assert.equal(draftElapsed({elapsed:30000,running:true,savedAt:1000},0),30000);
  assert.equal(draftElapsed({elapsed:-1,savedAt:1000}),null);
});
