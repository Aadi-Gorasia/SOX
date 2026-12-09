const { randomInt } = require('node:crypto');
const { deriveState, legalMoves } = require('../engine');
const { getBestMove } = require('./engineService');
const BOTS = [
  { id:'jeff', name:'Jeff', rating:500, avatar:'🧢', personality:'The cheerful rookie', style:'Plays fast, laughs at his own mistakes, and loves an obvious threat.', banter:['Okay, that was not in the playbook.','I totally meant to send you there.','Bold. I respect it.'] },
  { id:'sam', name:'Sam', rating:900, avatar:'🧩', personality:'The overconfident improvisor', style:'Spots simple tactics and narrates every idea like it was genius.', banter:['You walked right into that one. Mostly.','I see the sector. Do you?','That move has vibes. Questionable vibes.'] },
  { id:'emma', name:'Emma', rating:1300, avatar:'🕶️', personality:'The calm tactician', style:'Quietly builds pressure, then makes one very pointed comment.', banter:['That sector is mine now.','I was hoping you would play there.','No rush. The board remembers.'] },
  { id:'alex', name:'Alex', rating:1700, avatar:'🧠', personality:'The club grinder', style:'Practical, patient, and happiest when your next sector is awkward.', banter:['Your move. Make it a useful one.','That route is getting narrow.','I have seen that plan before.'] },
  { id:'maya', name:'Maya', rating:2100, avatar:'🔥', personality:'The relentless attacker', style:'Turns small advantages into pressure and enjoys a little theatrical flair.', banter:['There it is. The crack in the position.','You can run, but the sectors are connected.','I brought tactics. You brought hope.'] },
  { id:'daniel', name:'Daniel', rating:2600, avatar:'♟️', personality:'The deadpan machine', style:'Precise, merciless, and somehow still polite about it.', banter:['Interesting. Not optimal, but interesting.','The position is now doing what I expected.','I have a reply prepared.'] }
];
function banterFor(bot, event='move') { const lines=bot?.banter||['Good game.']; if(event==='win')return bot?.name==='Jeff'?'Wait, I won? Incredible.':`${bot?.name||'The computer'}: good game. I had that one.`; return `${bot?.name||'The computer'}: ${lines[randomInt(lines.length)]}`; }
function settings(rating) {
  if(!Number.isInteger(rating)||rating<400||rating>2600) throw new Error('Choose a rating from 400 to 2600');
  const strength=(rating-400)/2200;
  return {nodeLimit:Math.round(2000+198000*strength**2),maxDepth:Math.round(2+14*strength),
    timeLimitMs:Math.round(150+1350*strength),temperature:Math.round(400*(1-strength)**2),
    explore:0.3*(1-strength)**2};
}
function selectMove(analysis,rating,rng=()=>randomInt(1000000)/1000000) {
  const config=settings(rating),scores=analysis.moveScores || [];
  if(!scores.length) return -1;
  if(rating>=2500) return analysis.bestMove;
  if(rng()<config.explore) return scores[Math.min(scores.length-1,Math.floor(rng()*scores.length))].move;
  const weights=scores.map(m=>Math.exp(Math.max(-30,(m.score-analysis.score)/Math.max(1,config.temperature))));
  let pick=rng()*weights.reduce((a,b)=>a+b,0);
  for(let i=0;i<scores.length;i++){pick-=weights[i];if(pick<=0)return scores[i].move;}
  return scores[0].move;
}
async function botMove(sequence,rating) {
  const state=deriveState(sequence);if(!state)throw new Error('Invalid move history');
  const config=settings(rating);
  const analysis=await getBestMove(sequence,rating,{...config,bestOnly:rating>=2500});
  const move=selectMove(analysis,rating);
  if(!legalMoves(state).includes(move))throw new Error('No legal computer move');
  return move;
}
function gameResult(state,humanSide,owner) {
  if(!state.gameWinner) return {status:'ONGOING',winner:null};
  return {status:state.gameWinner==='D'?'DRAW':'COMPLETED',
    winner:state.gameWinner===humanSide?owner:null,
    botResult:state.gameWinner==='D'?'draw':state.gameWinner===humanSide?'win':'loss',endDate:new Date()};
}
module.exports={BOTS,settings,selectMove,botMove,gameResult,banterFor};
