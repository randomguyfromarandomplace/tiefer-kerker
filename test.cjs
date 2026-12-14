const assert=require("node:assert/strict"),fs=require("fs"),vm=require("vm");
const scripts=fs.readFileSync("index.html","utf8").split("<script>").slice(1).map(s=>new vm.Script(s.split("</script>")[0]));
for(const script of scripts.slice(0,4))script.runInThisContext();
let game=new TK.Game(TKLevels);

function face(o){
 const p=game.player;p.angle=Math.atan2(o.y-p.y,o.x-p.x);
 p.pitch=o.hp?Math.atan2(game.head(o)-game.eye,TK.distance(o,p)):0;
}
function step(input){
 game.update(1/60,input);
 assert(!game.dead,'Lost at '+game.index+' '+game.player.x+' '+game.player.y);
}
function advance(o){
 face(o);
 for(let j=0;j<90&&TK.distance(game.player,o)>.09;j++){face(o);step({forward:1})}
 if(TK.distance(game.player,o)>.12)throw Error('Blocked at '+game.index+' '+JSON.stringify(o)+' from '+game.player.x+' '+game.player.y);
 for(let j=0;j<6;j++)step({});
}
for(let i=0;i<7;i++){
 assert.equal(game.index,i);
 const l=game.level;
 if(i===2){game.scan();assert.equal(game.nodes.filter(n=>n.done).length,0)}
 const renderer=Object.create(TKRenderer.prototype);
 renderer.g={bindBuffer(){},bufferData(_,data){assert(data.every(Number.isFinite))}};
 renderer.buffers=[0,1,2];
 console.log(l.data.name,renderer.geometry(game,false)/3,renderer.geometry(game,true)/3,renderer.geometry(game,2)/3);
 for(let n=0;n<200&&i===game.index&&!game.won;n++){
  const p=game.player;
  const enemy=l.enemies.filter(e=>e.hp&&TK.distance(e,p)<5&&l.canSee(p,e)).sort((a,b)=>TK.distance(a,p)-TK.distance(b,p))[0];
  if(enemy&&!game.cool){
   face(enemy);game.shoot();
   if(!game.rounds)game.reload();
  }
  const dest=game.objective()[0];face(dest);
  if(game.near(game.activeNode,1.35)){
   if(i===1)game.interact();
   if(i===2)game.scan();
   for(let j=0;j<16;j++)step({});
   continue;
  }
  if(game.target()&&TK.distance(p,dest)<1.4){game.interact();continue}
  if(dest.hp&&game.near(dest,4)){
   for(let j=0;j<10;j++)step({});
   continue;
  }
  const next=game.route()[0];
  if(!next)throw Error('Missing path '+i+' '+JSON.stringify(dest)+' '+p.x+' '+p.y);
  advance(next);
 }
 if(i===1)assert(l.vented);
 if(i===6)assert(!l.enemies.find(e=>e.boss).hp);
 if(i===game.index&&!game.won)throw Error('Stalled '+i+' '+game.objective()[1]);
}
assert(game.won);
game.start(1);Object.assign(game.player,{x:10.5,y:7.5});for(let i=0;i<400;i++)game.update(.05);assert(game.dead);
game.start(0);game.scan();assert(game.pulse.path.length>0);
for(let i=0;i<15;i++)game.update(.05);
assert(game.level.enemies[0].stun>0);
game.dash(1,0);for(let i=0;i<4;i++)step({});
assert(game.player.x>2.9&&game.dashCD>0);
console.log("7/7 + gas, echo and dash passed");
game.start(0);
const p=game.player,l=game.level,e=l.enemies[0];
game.shoot();
assert.equal(e.hp,2);
assert.equal(game.rounds,7);
game.shoot();assert.equal(game.rounds,7);
for(let i=0;i<8;i++)game.update(.05);
p.pitch=Math.atan2(game.head(e)-game.eye,TK.distance(e,p));
game.shoot();
assert.equal(e.hp,0);assert(game.critical);
game.reload();for(let i=0;i<27;i++)game.update(.05);
assert.equal(game.rounds,8);assert.equal(game.reserve,22);
p.pitch=0;
const behind=l.enemies[1];behind.x=12.5;behind.y=7.5;
game.shoot();assert.equal(behind.hp,3);
game.tapes=0;
for(const i of [0,2,4]){
 game.start(i);const tape=game.level.loot.find(o=>o.tape);
 assert(tape&&!game.level.blocked(tape.x,tape.y));
 Object.assign(game.player,{x:tape.x,y:tape.y});game.update(.04);
}
assert.equal(game.tapes,7);
console.log("Head, body, cooldown, reload, cover and all tapes passed");

game.start(5);
game.collapse=.02;game.update(.04);assert(game.dead);
game.start(6);Object.assign(game.player,game.level.exit);
game.interact();assert(!game.won);
console.log("Collapse timeout and final exit lock passed");
