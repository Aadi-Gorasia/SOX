const test=require('node:test');
const assert=require('node:assert/strict');
const mongoose=require('mongoose');
const {MongoMemoryReplSet}=require('mongodb-memory-server');
const {fork}=require('node:child_process');
const path=require('node:path');
const jwt=require('jsonwebtoken');
const {io}=require('socket.io-client');
const User=require('../models/User');
const Game=require('../models/Game');
const {settleGame}=require('../services/settlementService');
const {World}=require('../classes/LiveCoordinator');
const secret='isolated-test-secret-never-production';
const {backend,socket,receive,ack}=require('./helpers');

test('replica-set transactions, multi-instance play and killed-backend recovery', {timeout:180000},async t=>{
 const repl=await MongoMemoryReplSet.create({binary:{version:'7.0.14'},replSet:{count:1,args:['--nounixsocket']}});
 const uri=repl.getUri('sox_isolated_test');const servers=[],sockets=[];
 t.after(async()=>{sockets.forEach(s=>s.close());await Promise.all(servers.map(s=>s.stop()));await mongoose.disconnect();await repl.stop();});
 await mongoose.connect(uri);await Promise.all([User.init(),Game.init()]);
 const users=await User.create([{username:'Alpha',email:'alpha@example.invalid',password:'unused'},{username:'Beta',email:'beta@example.invalid',password:'unused'}]);
 const a=await backend(uri),b=await backend(uri);servers.push(a,b);
 const x=await socket(a.url,users[0]),o=await socket(b.url,users[1]);sockets.push(x,o);
 const {gameId}=await ack(x,'createFriendGame',{timeControl:'5+0',preferredSymbol:'X'});
 const joined=receive(x,'updateGame',g=>g.id===gameId&&!g.waitingForOpponent);await ack(o,'joinGame',gameId);await joined;
 const moved=receive(o,'updateGame',g=>g.id===gameId&&g.moves.length===1);await ack(x,'makeMove',{gameId,boardIndex:4,cellIndex:4});await moved;
 await a.stop();const c=await backend(uri);servers.push(c);
 const fresh=await socket(c.url,users[0]);sockets.push(fresh);
 const restored=receive(fresh,'updateGame',g=>g.id===gameId&&g.players[0]===fresh.id);await ack(fresh,'joinGame',gameId);assert.equal((await restored).moves.length,1);
 const next=receive(fresh,'updateGame',g=>g.id===gameId&&g.moves.length===2);await ack(o,'makeMove',{gameId,boardIndex:4,cellIndex:0});await next;
 const end=receive(fresh,'gameEnded');await ack(o,'resign',{gameId});const result=await end;assert.ok(result.savedGameId);
 assert.equal(await Game.countDocuments({liveMatchId:gameId}),1);
 const ranked={id:'fault-injection',playerDetails:users.map(u=>({id:String(u._id)})),timeControl:{base:300000,increment:0},engineMoves:[]};
 const before=await User.findById(users[0]._id).lean();
 await mongoose.connection.db.command({collMod:'users',validator:{$or:[{username:{$ne:'Beta'}},{elo:1200}]},validationLevel:'strict'});
 await assert.rejects(settleGame(ranked,{winner:'X'}));
 assert.equal((await User.findById(users[0]._id)).elo,before.elo);assert.equal(await Game.countDocuments({liveMatchId:ranked.id}),0);
 await mongoose.connection.db.command({collMod:'users',validator:{}});
 const results=await Promise.all([settleGame(ranked,{winner:'X'}),settleGame(ranked,{winner:'X'})]);
 assert.equal(results[0].savedGameId,results[1].savedGameId);assert.equal(await Game.countDocuments({liveMatchId:ranked.id}),1);
 assert.equal((await User.findById(users[0]._id)).wins,before.wins+1);

 // Tournament queue survives a process kill, rebinds sockets, and creates shared brackets.
 const entrants=await User.create(Array.from({length:4},(_,i)=>({username:'Tour'+i,email:`tour${i}@example.invalid`,password:'unused'})));
 let ts=[];for(let i=0;i<4;i++){const sock=await socket(i%2?b.url:c.url,entrants[i]);sockets.push(sock);ts.push(sock);}
 for(let i=0;i<3;i++)await ack(ts[i],'joinTournamentQueue',{});
 await c.stop();const d=await backend(uri);servers.push(d);
 for(const i of [0,2]){ts[i]=await socket(d.url,entrants[i]);sockets.push(ts[i]);}
 const tournamentStarted=receive(ts[3],'tournamentStarted');await ack(ts[3],'joinTournamentQueue',{});const tournamentId=await tournamentStarted;
 const bracketEvent=receive(ts[3],'tournamentState',v=>v.id===tournamentId);await ack(ts[3],'requestTournamentState',tournamentId);const bracket=await bracketEvent;
 assert.equal(bracket.rounds[0].filter(m=>m.gameId).length,2);
 await d.stop();const e=await backend(uri);servers.push(e);
 const restoredEntrant=await socket(e.url,entrants[0]);sockets.push(restoredEntrant);
 const savedBracket=receive(restoredEntrant,'tournamentState',v=>v.id===tournamentId);await ack(restoredEntrant,'requestTournamentState',tournamentId);
 assert.deepEqual((await savedBracket).rounds[0].map(m=>m.gameId),bracket.rounds[0].map(m=>m.gameId));
 // A replacement transport must not allow the old socket to act as the new one.
 const replacement=await socket(b.url,entrants[0]);sockets.push(replacement);
 await ack(replacement,'requestTournamentState',tournamentId);
 await assert.rejects(ack(restoredEntrant,'requestTournamentState',tournamentId));
 const world=await World.findById('world').lean();assert.ok(world.state.games.some(([id])=>id===gameId));

});
