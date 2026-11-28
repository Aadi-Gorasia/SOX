const mongoose = require('mongoose');
const { randomUUID } = require('node:crypto');
const GameManager = require('./GameManager');
const TournamentManager = require('./TournamentManager');
const Game = require('../models/Game');
const { preparePresence } = require('../services/livePresence');
const clone = value => JSON.parse(JSON.stringify(value));
const World = mongoose.model('LiveWorld', new mongoose.Schema({
  _id: String, revision: {type:Number,default:0}, state: mongoose.Schema.Types.Mixed
}, { minimize:false }));
const Event = mongoose.model('LiveEvent', new mongoose.Schema({
  _id:Number, effects:[mongoose.Schema.Types.Mixed], expiresAt:Date
}));
Event.schema.index({expiresAt:1},{expireAfterSeconds:0});
const Node = mongoose.model('LiveNode', new mongoose.Schema({_id:String, seenAt:Date}));
Node.schema.index({seenAt:1},{expireAfterSeconds:60});

// A deliberately serialized world: correctness across processes before sharding.
// Transactions lock the world revision before reading or emitting anything.
class LiveCoordinator {
  constructor(io) { this.io=io; this.nodeId=randomUUID(); this.cursor=0; this.tail=Promise.resolve(); this.healthy=false; }
  async start() {
    const hello=await mongoose.connection.db.admin().command({hello:1});
    if (!hello.setName && hello.msg!=='isdbgrid') throw Error('Live games require a MongoDB replica set or mongos');
    await Promise.all([World.init(),Event.init(),Node.init(),Game.init()]);
    await World.updateOne({_id:'world'},{$setOnInsert:{revision:0,state:{}}},{upsert:true}).catch(error=>{if(error.code!==11000)throw error;});
    this.cursor=(await World.findById('world').lean()).revision;
    await this.heartbeat();
    // Prove transaction support before declaring readiness.
    await this.run(null,'tick');
    this.pollTimer=setInterval(()=>this.poll().catch(()=>{this.healthy=false;}),100);
    this.tickTimer=setInterval(()=>this.run(null,'tick').catch(()=>{this.healthy=false;}),1000);
    this.heartbeatTimer=setInterval(()=>this.heartbeat().catch(()=>{this.healthy=false;}),5000);
  }
  async heartbeat() { await Node.updateOne({_id:this.nodeId},{$set:{seenAt:new Date()}},{upsert:true}); }
  async close() {
    clearInterval(this.pollTimer);clearInterval(this.tickTimer);clearInterval(this.heartbeatTimer);
    await this.tail.catch(()=>{}); await Node.deleteOne({_id:this.nodeId}); this.healthy=false;
  }
  run(socket,event,payload) {
    const task=this.tail.then(()=>this.execute(socket,event,payload));
    this.tail=task.catch(()=>{});return task;
  }
  async poll() {
    if(this.polling)return this.polling;
    this.polling=(async()=>{
      const batches=await Event.find({_id:{$gt:this.cursor}}).sort({_id:1}).limit(100).lean();
      for(const batch of batches){
        for(const effect of batch.effects){
          if(effect.kind==='join') this.io.sockets.sockets.get(effect.socketId)?.join(effect.room);
          else this.io.to(effect.room).emit(effect.event,effect.data);
        }
        this.cursor=batch._id;
      }
    })();
    try{await this.polling;}finally{this.polling=null;}
  }
  async execute(socket,event,payload) {
    let response;
    try {
      await mongoose.connection.transaction(async session=>{
        const world=await World.findOneAndUpdate({_id:'world'},{$inc:{revision:1}},{new:true,session});
        const state=world.state||{}, effects=[];
        const liveNodes=new Set((await Node.find({seenAt:{$gt:new Date(Date.now()-20000)}}).session(session).lean()).map(n=>n._id));
        preparePresence(state,{socket,event,nodeId:this.nodeId,liveNodes,now:Date.now()});
        const online=p=>p && liveNodes.has(p.nodeId);
        const emit=(room,event,data)=>effects.push({kind:'emit',room,event,data:data===undefined?null:clone(data)});
        const proxy=p=>({id:p.id,userId:p.userId,disconnected:!online(p),
          join:room=>effects.push({kind:'join',socketId:p.id,room}),emit:(event,data)=>emit(p.id,event,data)});
        const lookup=id=>{
          let p=state.presence[id];
          if(p?.replacedBy)p=state.presence[p.replacedBy];
          return proxy(p||{id,userId:null,nodeId:null});
        };
        const fakeIo={to:room=>({emit:(event,data)=>emit(room,event,data)}),sockets:{sockets:new Map(Object.values(state.presence).filter(p=>!p.replacedBy&&online(p)).map(p=>[p.id,proxy(p)]))}};
        const gm=new GameManager(fakeIo),tm=new TournamentManager(fakeIo,gm);
        gm.session=session;gm.maxLiveGames=100;gm.startGameTimer=()=>{};
        gm.games=new Map(state.games||[]);gm.activeUserGames=new Map(state.activeUserGames||[]);
        gm.waitingPlayers=new Map((state.waitingPlayers||[]).map(([key,queue])=>[key,queue.map(p=>({...p,socket:lookup(p.socketId)}))]));
        tm.tournaments=new Map(state.tournaments||[]);
        tm.queue=(state.tournamentQueue||[]).map(p=>({...p,socket:lookup(p.socketId)}));
        if(socket && event!=='disconnect' && event!=='connect' && (!state.presence[socket.id]||state.presence[socket.id].replacedBy))throw Error('Socket was replaced');
        const s=socket?proxy({id:socket.id,userId:socket.userId,nodeId:this.nodeId}):null;
        const participant=game=>game?.playerDetails?.some(p=>p&&String(p.id)===String(s?.userId));
        const data=payload||{};
        // Reserve entrants between rounds as well as while a match is running.
        // Otherwise a final can fail to start and roll back the semifinal result.
        const newGame = event==='findGame' || event==='createFriendGame' ||
          (event==='joinGame' && gm.getGame(payload)?.waitingForOpponent && !participant(gm.getGame(payload)));
        if(newGame){tm.assertAvailable(s.userId);tm.leaveQueue(s);}
        switch(event){
          case 'connect':
            tm.broadcastQueueUpdate();
            await tm.startTournament();
            for(const [id,t] of tm.tournaments) if(t.status==='ACTIVE'&&t.players.some(p=>String(p.id)===String(s.userId))){
              s.join(id);for(let i=0;i<t.rounds.length;i++)await tm.generateMatchesForRound(id,i);
            }
            break;
          case 'findGame': response=await gm.findMatch(s,data.timeControl,data.preferredSymbol);break;
          case 'cancelFindGame':gm.cancelMatchmaking(s);break;
          case 'createFriendGame': response={gameId:(await gm.createPrivateGame(s,data.timeControl,data.preferredSymbol)).id};break;
          case 'joinGame':
            if(typeof payload!=='string'||!await gm.joinGame(s,payload))s.emit('gameJoinError',{message:'This game is unavailable or you are not a participant.'});
            break;
          case 'requestGameState': {
            const game=gm.getGame(data.gameId);
            if(participant(game)){s.join(game.id);s.emit('updateGame',game);if(game.result)s.emit('gameEnded',game.result);}
            else s.emit('gameJoinError',{message:'Game unavailable.'});break;
          }
          case 'makeMove':await gm.makeMove(s,data);break;
          case 'resign':{
            const game=gm.getGame(data.gameId),i=game?.players.indexOf(s.id);
            if(participant(game)&&i>=0)await gm.endGame(game.id,{winner:i===0?'O':'X',reason:'resignation'});break;
          }
          case 'offerDraw':gm.offerDraw(data.gameId,s.userId);break;
          case 'acceptDraw':await gm.acceptDraw(data.gameId,s.userId);break;
          case 'declineDraw':gm.declineDraw(data.gameId,s.userId);break;
          case 'sendChatMessage':{
            const game=gm.getGame(data.gameId);
            if(participant(game)&&typeof data.message==='string'&&data.message.trim()&&data.message.length<=2000){
              const player=game.playerDetails.find(p=>p&&String(p.id)===String(s.userId));
              game.chat.push({user:player.username,text:data.message.trim()});game.chat=game.chat.slice(-16);emit(game.id,'updateGame',game);
            }break;
          }
          case 'joinTournamentQueue':{
            const User=require('../models/User');const user=await User.findById(s.userId).session(session);
            if(!user)throw Error('Player not found');await tm.joinQueue(s,{id:String(user._id),username:user.username});break;
          }
          case 'leaveTournamentQueue':tm.leaveQueue(s);break;
          case 'requestTournamentState':{
            const tournament=tm.getTournamentForUser(payload,s.userId);
            if(tournament){s.join(payload);s.emit('tournamentState',tournament);}else s.emit('tournamentError',{message:'Tournament unavailable.'});break;
          }
          case 'disconnect':
            if(this.closing)break;
            // Ignore disconnects from superseded transports. Keep waiting private lobbies resumable.
            if(!state.presence[socket.id]||state.presence[socket.id].replacedBy)break;
            gm.cancelMatchmaking(s);tm.leaveQueue(s);delete state.presence[socket.id];break;
          case 'tick':
            if(Date.now()-(state.lastTick||0)>=950){
              state.lastTick=Date.now();
              for(const [id,game] of gm.games){
                if(game.finishedAt&&Date.now()-game.finishedAt>3600000){gm.games.delete(id);continue;}
                if(gm.settleClock(game))emit(id,'updateGame',game);
                for(const task of gm.pendingTasks.splice(0))await task;
              }
              await tm.startTournament();
            }
            break;
          default:throw Error('Unknown live command');
        }
        await Promise.all(gm.pendingTasks);
        // Expire abandoned lobbies/queues, never unfinished matches or brackets.
        for(const [id,game] of gm.games)if(game.waitingForOpponent&&Date.now()-game.lastMoveTimestamp>86400000){
          gm.games.delete(id);for(const p of game.playerDetails)if(p&&gm.activeUserGames.get(p.id)===id)gm.activeUserGames.delete(p.id);
        }
        const pack=p=>({socketId:p.socket.id,preferredSymbol:p.preferredSymbol,user:p.user});
        for(const [id,t] of tm.tournaments)if(t.status==='COMPLETED'){t.finishedAt=t.finishedAt||Date.now();if(Date.now()-t.finishedAt>86400000)tm.tournaments.delete(id);}
        const finished=[...gm.games.values()].filter(g=>g.finishedAt).sort((a,b)=>b.finishedAt-a.finishedAt);
        for(const game of finished.slice(100))gm.games.delete(game.id);
        const completed=[...tm.tournaments.values()].filter(t=>t.status==='COMPLETED').sort((a,b)=>b.finishedAt-a.finishedAt);
        for(const t of completed.slice(100))tm.tournaments.delete(t.id);
        const next={...state,games:[...gm.games],activeUserGames:[...gm.activeUserGames],
          waitingPlayers:[...gm.waitingPlayers].map(([key,queue])=>[key,queue.map(pack)]),
          tournaments:[...tm.tournaments],tournamentQueue:tm.queue.map(pack)};
        // Fail closed before MongoDB's document-size limit; capacity is intentionally bounded.
        if(Buffer.byteLength(JSON.stringify(next))>8*1024*1024)throw Error('Live state capacity reached');
        world.state=next;world.markModified('state');await world.save({session});
        await Event.create([{_id:world.revision,effects,expiresAt:new Date(Date.now()+3600000)}],{session});
      },{readConcern:{level:'snapshot'},writeConcern:{w:'majority'}});
      this.healthy=true;await this.poll();return response;
    }catch(error){this.healthy=false;throw error;}
  }
}
module.exports={LiveCoordinator,World,Event};
