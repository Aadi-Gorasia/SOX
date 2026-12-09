const {fork}=require('node:child_process');
const path=require('node:path');
const crypto=require('node:crypto');
const jwt=require('jsonwebtoken');
const {io}=require('socket.io-client');
const Session=require('../models/Session');
const secret='isolated-test-secret-never-production';
function receive(socket,event,predicate=()=>true){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{socket.off(event,handler);reject(Error('Timed out: '+event));},20000);const handler=data=>{if(predicate(data)){clearTimeout(timer);socket.off(event,handler);resolve(data);}};socket.on(event,handler);});}
function ack(s,event,data){return new Promise((resolve,reject)=>s.timeout(20000).emit(event,data,(err,value)=>err?reject(err):value?.error?reject(Error(value.error)):resolve(value)));}
async function backend(uri){
 const child=fork(path.join(__dirname,'../index.js'),[],{cwd:path.join(__dirname,'..'),env:{...process.env,MONGO_URI:uri,JWT_SECRET:secret,PORT:'0',NODE_ENV:'test'},silent:true});
 let output='';const capture=chunk=>{output=(output+chunk).slice(-8000);};child.stderr.on('data',capture);child.stdout.on('data',capture);
 let url;
 try { url=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error(`Server start timeout (pid ${child.pid})\n${output}`)),120000);child.on('message',m=>{if(m.type==='ready'){clearTimeout(timer);resolve('http://127.0.0.1:'+m.port)}});child.once('exit',code=>{clearTimeout(timer);reject(Error(`Server exited ${code}\n${output}`));});});
 } catch(error) { child.kill('SIGKILL');throw error; }
 return {child,url,stop:async()=>{if(child.exitCode!==null||child.signalCode)return;const stopped=new Promise(r=>child.once('exit',r));child.kill('SIGKILL');await stopped;}};
}
async function socket(url,user){
 const session=await Session.create({user:user._id,refreshTokenHash:crypto.randomBytes(32).toString('hex'),expiresAt:new Date(Date.now()+30*24*60*60*1000)});
 const token=jwt.sign({user:{id:String(user._id)},sid:String(session._id),type:'access'},secret,{expiresIn:'15m'});
 const s=io(url,{auth:{token},transports:['websocket'],reconnection:false,autoConnect:false});
 try{
  await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>{s.off('connect',onConnect);s.off('connect_error',onError);reject(Error(`Socket connection timeout for user ${user._id}`));},30000);
   const onConnect=()=>{clearTimeout(timer);resolve();};
   const onError=error=>{clearTimeout(timer);reject(error);};
   s.once('connect',onConnect);
   s.once('connect_error',onError);
   s.connect();
  });
  return s;
 }catch(error){s.close();throw error;}
}

module.exports={backend,socket,receive,ack};
