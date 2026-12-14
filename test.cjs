const assert=require("node:assert/strict"),fs=require("fs"),vm=require("vm");
const scripts=fs.readFileSync("index.html","utf8").split("<script>").slice(1).map(s=>new vm.Script(s.split("</script>")[0]));
for(const script of scripts.slice(0,4))script.runInThisContext();
let game=new TK.Game(TKLevels);
function face(o){
 const p=game.player;p.angle=Math.atan2(o.y-p.y,o.x-p.x);
 p.pitch=o.hp?Math.atan2(game.head(o)-game.eye,TK.distance(o,p)):0;
}
function step(input){
 game.update(1/90,input);
 assert(!game.dead,'Lost at '+game.index+' '+game.player.x+' '+game.player.y);
}
function advance(o){
 const p=game.player,l=game.level;
 face(o);
 const pit=l.floor(o.x,o.y)<-1;
 if(pit)o={x:o.x+Math.round(Math.cos(p.angle)),y:o.y+Math.round(Math.sin(p.angle))};
 if(!game.grounded)for(let i=0;i<78&&!game.grounded;i++)step({});
 let need=pit||l.floor(o.x,o.y)>p.z+.06;
 for(let j=0;j<155&&TK.distance(p,o)>.10&&!game.won;j++){
  face(o);
  if(need&&(!pit||TK.distance(p,o)<1.76)){game.jump();need=false}
  step({forward:1,run:pit});
 }
 if(TK.distance(p,o)>.16&&!game.won)throw Error('Blocked at '+game.index+' '+JSON.stringify(o)+' from '+p.x+' '+p.y+' '+p.z);
 for(let j=0;j<10;j++)step({});
}
for(const arcade of [false,true]){
 game=new TK.Game(TKLevels);game.arcade=arcade;game.start(0);
 for(let i=0;i<7;i++){
  assert.equal(game.index,i);
  const l=game.level;
  const renderer=Object.create(TKRenderer.prototype);
  renderer.g={bindBuffer(){},bufferData(_,data){assert(data.every(Number.isFinite))}};
  renderer.buffers=[0,1,2];
  console.log(arcade?'Nightmare':'Story',i+1,renderer.geometry(game,false)/3,renderer.geometry(game,true)/3,renderer.geometry(game,2)/3);
  if(!arcade)assert(l.enemies.every(e=>!game.visible(e)));
  for(let n=0;n<200&&i===game.index&&!game.won;n++){
   const p=game.player;
   if(game.nearby()){game.interact();continue}
   const enemy=l.enemies.filter(e=>game.visible(e)&&TK.distance(e,p)<5&&l.canSee(p,e)).sort((a,b)=>TK.distance(a,p)-TK.distance(b,p))[0];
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
  if(i===game.index&&!game.won)throw Error('Stalled '+i+' '+game.objective()[1]+' '+game.player.x);
 }
 assert(game.won);
}

game=new TK.Game(TKLevels);
function tick(n,controls={}){
 for(let i=0;i<n;i++)game.update(1/90,controls);
}
game.jump();tick(23);assert(game.player.z>.55);tick(50);assert(game.grounded);
Object.assign(game.player,{x:22.5,y:7.5,z:.28});tick(2);tick(33,{forward:1});tick(70);
assert(game.grounded&&game.player.x<23&&game.player.z===.28);
for(const slot of [1,2]){
 const drop=game.level.gear.find(o=>o.slot===slot);
 Object.assign(game.player,{x:drop.x,y:drop.y,z:0});
 game.interact();assert.equal(game.slot,slot);tick(24);
 const start=game.rounds;
 game.shoot();game.trigger=true;tick(39);game.trigger=false;
 assert(slot===1?game.rounds<start-2:game.rounds===start-1);
 const left=game.rounds;
 game.discard();assert(!game.bag[slot]);
 game.interact();assert.equal(game.rounds,left);
 game.reload();tick(125);assert.equal(game.rounds,start);
}
const before=game.pack();game.start(1);assert.deepEqual(game.pack(),before);
game.discard(true);assert.equal(game.tonics,0);game.interact();assert.equal(game.tonics,1);
game.player.clarity=43;game.drink();assert.equal(game.player.clarity,83);
Object.assign(game.player,{x:10.5,y:7.5});tick(38);assert(game.level.enemies.some(e=>game.visible(e)));
Object.assign(game.player,{x:22.5,y:7.5});tick(150);assert(game.level.enemies.every(e=>!game.visible(e)));
game.start(4);Object.assign(game.player,{x:13.5,y:7.5});tick(42);assert(game.level.enemies.some(e=>game.visible(e)));
game.start(6);assert(!game.level.enemies.length);
game=new TK.Game(TKLevels);game.arcade=true;game.start(0);
const e=game.level.enemies[0],p=game.player;
game.shoot();assert.equal(e.hp,e.max-1);tick(27);face(e);game.shoot();assert(game.critical);
game.start(0);const back=game.level.enemies[1];back.x=12.5;back.y=7.5;
game.level.enemies[0].hp=0;game.shoot();assert.equal(back.hp,back.max);
console.log('Jump, fall recovery, weapon swap, reload, loot, gas, story ending, hit zones and cover passed.');
