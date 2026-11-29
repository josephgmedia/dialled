import test from 'node:test';
import assert from 'node:assert/strict';
import {filterRecipes,recipeStatusFor,recipeWaterAt,compileRecipe} from '../recipes.js';
import {streamEnvelope} from '../motion.js';
test('each recipe follows its exact stage deadlines',()=>{
  const recipe=filterRecipes['emi-switch'];
  for(const [at,label,remaining] of [[0,'Bloom',30],[29,'Bloom',1],[30,'Pour',40],[70,'Drawdown',70],[140,'Drawdown',0]]){
    const status=recipeStatusFor(recipe,at*1000);assert.equal(status.stage.label,label);assert.equal(status.remaining,remaining);
  }
  assert.equal(recipeStatusFor(recipe,30000).stage.valveOpen,true);
  assert.equal(recipeWaterAt(recipe,70000),200);
  assert.equal(recipeStatusFor(filterRecipes['kurasu-immersion'],135000).remaining,null);
});
test('editing a stage changes following deadlines and preserves open drawdown',()=>{
  const draft={name:'My recipe',style:'hybrid',dose:15,temp:93,openEnd:true,stages:[
    {label:'Bloom',duration:45,water:45,pour:10,valveOpen:false,instruction:''},
    {label:'Pour',duration:30,water:250,pour:25,valveOpen:true,instruction:''},
    {label:'Drain',duration:0,water:250,pour:0,valveOpen:true,instruction:''}
  ]};
  const recipe=compileRecipe(draft);assert.equal(recipe.stages[1].at,45);assert.equal(recipe.stages[2].at,75);assert.equal(recipeStatusFor(recipe,75000).remaining,null);
  draft.stages[1].water=10;assert.throws(()=>compileRecipe(draft));
});
test('streams grow progressively, release and restart independently',()=>{
  const state={};assert.equal(streamEnvelope(state,true,0).head,0);
  const half=streamEnvelope(state,true,275);assert(half.head>0&&half.head<1);
  assert.equal(streamEnvelope(state,true,550).head,1);
  assert.equal(streamEnvelope(state,false,600).tail,0);
  assert(streamEnvelope(state,false,760).tail>0);
  assert.equal(streamEnvelope(state,false,920).tail,1);
  assert.equal(streamEnvelope(state,true,1000).head,0);
  assert.equal(streamEnvelope({},true,0,true).head,1);
});
