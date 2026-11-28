const test=require('node:test');const assert=require('node:assert/strict');
const express=require('express');const http=require('node:http');
const Attempt=require('../models/OAuthAttempt');const User=require('../models/User');
const router=require('../routes/auth');
test('OAuth binds state to a browser, consumes once, and rejects email auto-linking',async t=>{
 process.env.JWT_SECRET='test-only';process.env.GOOGLE_CLIENT_ID='fake';process.env.GOOGLE_CLIENT_SECRET='fake';
 const attempts=new Map();let tokenCalls=0;
 t.mock.method(Attempt,'create',async a=>attempts.set(a._id,a));
 t.mock.method(Attempt,'findOneAndDelete',async query=>{const a=attempts.get(query._id);if(!a||a.provider!==query.provider||a.binding!==query.binding||a.expiresAt<=query.expiresAt.$gt)return null;attempts.delete(a._id);return a;});
 t.mock.method(User,'findOne',async query=>query.email?{oauthProviders:[]}:null);
 const realFetch=global.fetch;
 t.mock.method(global,'fetch',async(url,options)=>{
  if(String(url).startsWith('http://127.0.0.1'))return realFetch(url,options);
  if(String(url).includes('/token')){tokenCalls++;return {ok:true,json:async()=>({access_token:'fake'})};}
  return {ok:true,json:async()=>({sub:'provider-user',email:'existing@example.invalid',email_verified:true,name:'Example'})};
 });
 const app=express();app.use('/api/auth',router);const server=http.createServer(app);await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});t.after(()=>new Promise(r=>server.close(r)));
 const base=`http://127.0.0.1:${server.address().port}/api/auth/google`;
 const start=await fetch(base,{redirect:'manual'});const state=new URL(start.headers.get('location')).searchParams.get('state');
 const cookie=start.headers.get('set-cookie').split(';')[0];
 assert.match(start.headers.get('set-cookie'),/HttpOnly/);assert.match(start.headers.get('set-cookie'),/SameSite=Lax/);
 const callback=base+'/callback?code=fake&state='+encodeURIComponent(state);
 await fetch(callback,{redirect:'manual'});assert.equal(tokenCalls,0);
 await fetch(callback,{redirect:'manual',headers:{cookie:'sox_oauth_google='+'0'.repeat(64)}});assert.equal(tokenCalls,0);
 const valid=await fetch(callback,{redirect:'manual',headers:{cookie}});assert.equal(tokenCalls,1);assert.match(decodeURIComponent(valid.headers.get('location')),/existing method/);
 await fetch(callback,{redirect:'manual',headers:{cookie}});assert.equal(tokenCalls,1);
});
