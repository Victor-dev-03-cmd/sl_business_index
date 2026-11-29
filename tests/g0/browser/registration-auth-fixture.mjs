// Local-only Supabase Auth fixture. Never runs on deployed application.
import http from 'node:http';
const id='00000000-0000-4000-8000-000000000012';
const user={id,aud:'authenticated',role:'authenticated',email:'qa@example.invalid',app_metadata:{provider:'email'},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};
http.createServer((req,res)=>{
 res.setHeader('Content-Type','application/json');
 if(req.url==='/health'){res.end('{}');return;}
 if(req.url==='/auth/v1/user'&&req.method==='GET'&&req.headers.authorization?.startsWith('Bearer ')){
  const token=req.headers.authorization.slice(7);
  try{
   const [header,payload,signature]=token.split('.');
   const h=JSON.parse(Buffer.from(header,'base64url').toString());
   const p=JSON.parse(Buffer.from(payload,'base64url').toString());
   if(h.alg==='HS256'&&p.sub===id&&p.exp>Math.floor(Date.now()/1000)&&signature==='synthetic-fixture-signature'){res.end(JSON.stringify(user));return;}
  }catch{}
 }
 res.statusCode=401;res.end(JSON.stringify({message:'fixture rejects this request'}));
}).listen(3097,'127.0.0.1');
