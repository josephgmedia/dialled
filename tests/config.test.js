import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/config.js';
function request(){let result;const response={setHeader(){},status(status){this.statusCode=status;return this},json(body){result={status:this.statusCode,body};return result}};handler({method:'GET'},response);return result;}
test('configuration never exposes a secret or service-role key',()=>{
  const original={url:process.env.SUPABASE_URL,key:process.env.SUPABASE_PUBLISHABLE_KEY};
  try{
    process.env.SUPABASE_URL='https://example.supabase.co';
    process.env.SUPABASE_PUBLISHABLE_KEY='sb_secret_test';assert.equal(request().status,503);
    process.env.SUPABASE_PUBLISHABLE_KEY='header.'+Buffer.from(JSON.stringify({role:'service_role'})).toString('base64url')+'.signature';assert.equal(request().status,503);
    process.env.SUPABASE_PUBLISHABLE_KEY='sb_publishable_test';assert.equal(request().body.configured,true);
    delete process.env.SUPABASE_PUBLISHABLE_KEY;assert.equal(request().body.configured,false);
  }finally{
    if(original.url===undefined)delete process.env.SUPABASE_URL;else process.env.SUPABASE_URL=original.url;
    if(original.key===undefined)delete process.env.SUPABASE_PUBLISHABLE_KEY;else process.env.SUPABASE_PUBLISHABLE_KEY=original.key;
  }
});
