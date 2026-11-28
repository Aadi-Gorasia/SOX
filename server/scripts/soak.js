// Always provisions its own disposable database; never reads MONGO_URI.
const {MongoMemoryReplSet}=require('mongodb-memory-server');
const mongoose=require('mongoose');
const os=require('node:os');
const {performance}=require('node:perf_hooks');
const User=require('../models/User');
const Game=require('../models/Game');
const engine=require('../engine');
const {backend,socket,receive,ack}=require('../integration/helpers');
const pairs=Number(process.env.SOX_LOAD_PAIRS||10),seconds=Number(process.env.SOX_SOAK_SECONDS||60);
if(!Number.isInteger(pairs)||pairs<1||pairs>100||!Number.isFinite(seconds)||seconds<5||seconds>86400)throw Error('Use 1–100 pairs and 5–86400 seconds');
(async()=>{
 let repl;const servers=[],sockets=[],samples=[],latencies=[];let moves=0,matches=0,errors=0;
 try{
  repl=await MongoMemoryReplSet.create({binary:{version:'7.0.14'},replSet:{count:1,args:['--nounixsocket']}});
  const uri=repl.getUri('sox_load_isolated');await mongoose.connect(uri);await Promise.all([User.init(),Game.init()]);
  for(let i=0;i<2;i++){const server=await backend(uri);servers.push(server);server.child.on('message',m=>{if(m.type==='metrics')samples.push({node:i,at:performance.now(),...m});});}
  const users=await User.create(Array.from({length:pairs*2},(_,i)=>({username:'Load'+i,email:`load${i}@example.invalid`,password:'unused'})));
  for(let i=0;i<users.length;i++)sockets.push(await socket(servers[i%2].url,users[i]));
  const started=performance.now(),deadline=started+seconds*1000;
  let pairing=Promise.resolve();
  await Promise.all(Array.from({length:pairs},async(_,i)=>{
   const [x,o]=sockets.slice(i*2,i*2+2);
   while(performance.now()<deadline){
    try{
     const paired=pairing.then(async()=>{
       const gx=receive(x,'gameStarted'),go=receive(o,'gameStarted');
       await ack(x,'findGame',{timeControl:'5+0',preferredSymbol:'X'});await ack(o,'findGame',{timeControl:'5+0',preferredSymbol:'O'});
       const game=await gx;await go;return game;
     });
     pairing=paired.then(()=>{});const {gameId}=await paired;
     const state=engine.emptyState();
     while(!state.gameWinner&&performance.now()<deadline){
      const legal=engine.legalMoves(state),idx=legal[Math.floor(Math.random()*legal.length)];
      const active=state.turn==='X'?x:o,other=active===x?o:x;
      const observed=receive(other,'updateGame',g=>g.id===gameId&&g.engineMoves.length===state.historyLength);
      // Predicate must use this game's move count, not global load count.
      state.historyLength=(state.historyLength||0)+1;
      const start=performance.now();await ack(active,'makeMove',{gameId,boardIndex:Math.floor(idx/9),cellIndex:idx%9});await observed;
      latencies.push(performance.now()-start);moves++;engine.makeMove(state,idx);
      await new Promise(r=>setTimeout(r,50));
     }
     if(!state.gameWinner){const ended=receive(x,'gameEnded');await ack(o,'resign',{gameId});await ended;}
     matches++;
    }catch(error){errors++;throw error;}
   }
  }));
  const elapsedMs=performance.now()-started;latencies.sort((a,b)=>a-b);
  const q=p=>latencies[Math.min(latencies.length-1,Math.floor(latencies.length*p))]||0;
  const metrics=servers.map((_,node)=>{const s=samples.filter(x=>x.node===node),a=s[0],b=s.at(-1);return {node,samples:s.length,peakRssMiB:Math.max(0,...s.map(x=>x.memory.rss))/2**20,peakEventLoopP99Ms:Math.max(0,...s.map(x=>x.eventLoopP99Ms)),cpuPercent:a&&b?100*((b.cpu.user+b.cpu.system)-(a.cpu.user+a.cpu.system))/1000/(b.at-a.at):null};});
  const records=await Game.countDocuments({gameType:'multiplayer'});
  console.log(JSON.stringify({scope:'Local isolated replica set, two backend processes, real authenticated WebSockets; not hosted capacity',runtime:process.version,platform:os.platform(),cpu:os.cpus()[0]?.model,logicalCpus:os.cpus().length,pairs,clients:sockets.length,elapsedMs,matches,records,moves,errors,moveObservationMs:{p50:q(.5),p95:q(.95),p99:q(.99)},metrics},null,2));
  if(records!==matches||errors)throw Error('Settlement reconciliation failed');
 }finally{sockets.forEach(s=>s.close());await Promise.all(servers.map(s=>s.stop()));await mongoose.disconnect();if(repl)await repl.stop();}
})().catch(error=>{console.error(error);process.exitCode=1});
