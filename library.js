const idPattern=/^[a-z0-9_-]{1,100}$/i;
const reserved=new Set(['__proto__','constructor','prototype']);
function validId(value){return typeof value==='string'&&idPattern.test(value)&&!reserved.has(value);}
function optionalText(value,max=20000){return value==null||typeof value==='string'&&value.length<=max;}
function validRecipe(recipe){
  if(!recipe||typeof recipe!=='object'||!['hybrid','immersion','pourover'].includes(recipe.style)||!optionalText(recipe.name,100)||!recipe.name)return false;
  if(![recipe.dose,recipe.water,recipe.temp].every(Number.isFinite)||recipe.dose<=0||recipe.dose>100||recipe.water<=0||recipe.water>3000||recipe.temp<60||recipe.temp>100)return false;
  if(recipe.source&&!/^https:\/\//.test(recipe.source))return false;
  if(!Array.isArray(recipe.stages)||!recipe.stages.length||recipe.stages.length>16)return false;
  let at=-1,water=0;
  for(const stage of recipe.stages){
    if(!stage||!Number.isFinite(stage.at)||stage.at<=at||stage.at<0||!Number.isFinite(stage.water)||stage.water<water||stage.water>3000)return false;
    if(!optionalText(stage.label,100)||!stage.label||!optionalText(stage.instruction,20000)||typeof stage.valveOpen!=='boolean')return false;
    if(stage.pourEnd!=null&&(!Number.isFinite(stage.pourEnd)||stage.pourEnd<=stage.at))return false;
    at=stage.at;water=stage.water;
  }
  return recipe.stages[0].at===0&&(recipe.targetEnd===null||Number.isFinite(recipe.targetEnd)&&recipe.targetEnd>at);
}
export function validateLibrary(input){
  const fail=()=>{throw new Error('This backup does not contain a valid Dialled collection.');};
  if(!input||typeof input!=='object'||!['coffees','bags','brews'].every(key=>Array.isArray(input[key])&&input[key].length<=10000))fail();
  const data=structuredClone(input);
  const ids=new Set();
  for(const coffee of data.coffees){
    if(!coffee||!validId(coffee.id)||ids.has(coffee.id)||typeof coffee.name!=='string'||!coffee.name.trim()||!optionalText(coffee.name,300)||!optionalText(coffee.roaster,300))fail();
    ids.add(coffee.id);
    if(coffee.collections!=null&&(!Array.isArray(coffee.collections)||!coffee.collections.every(item=>optionalText(item,100)&&typeof item==='string')))fail();
    if(!optionalText(coffee.notes)||!optionalText(coffee.tastingNotes)||!optionalText(coffee.photo,3000000))fail();
    coffee.collections??=[];
  }
  const bagIds=new Set();
  for(const bag of data.bags){
    if(!bag||!validId(bag.id)||bagIds.has(bag.id)||!validId(bag.coffeeId))fail();
    bagIds.add(bag.id);
  }
  const brewIds=new Set();
  for(const brew of data.brews){
    if(!brew||!validId(brew.id)||brewIds.has(brew.id)||!validId(brew.coffeeId)||!['espresso','filter'].includes(brew.method))fail();
    brewIds.add(brew.id);
    for(const key of ['dose','yield','seconds','temp'])if(brew[key]!=null&&(!Number.isFinite(brew[key])||brew[key]<0))fail();
    if(brew.recipeSnapshot&&!validRecipe(brew.recipeSnapshot))fail();
  }
  if(data.recipes!=null&&(typeof data.recipes!=='object'||Array.isArray(data.recipes)))fail();
  for(const [id,recipe] of Object.entries(data.recipes||{}))if(!validId(id)||!id.startsWith('custom-')||!validRecipe(recipe))fail();
  data.recipes??={};data.schemaVersion=1;
  return data;
}
