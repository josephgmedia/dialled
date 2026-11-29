export default function handler(request,response){
  response.setHeader('Cache-Control','no-store');
  if(request.method!=='GET')return response.status(405).json({error:'Method not allowed'});
  const url=process.env.SUPABASE_URL;
  const publishableKey=process.env.SUPABASE_PUBLISHABLE_KEY;
  if(!url||!publishableKey)return response.status(200).json({configured:false});
  if(publishableKey.startsWith('sb_secret_'))return response.status(503).json({configured:false});
  if(!publishableKey.startsWith('sb_publishable_')){
    try{
      const payload=JSON.parse(Buffer.from(publishableKey.split('.')[1],'base64url').toString());
      if(payload.role!=='anon')return response.status(503).json({configured:false});
    }catch{return response.status(503).json({configured:false});}
  }
  return response.status(200).json({configured:true,url,publishableKey});
}
