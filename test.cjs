const assert=require("node:assert/strict"),fs=require("fs"),vm=require("vm");
const scripts=fs.readFileSync("index.html","utf8").split("<script>").slice(1).map(s=>new vm.Script(s.split("</script>")[0]));
for(const script of scripts.slice(0,4))script.runInThisContext();
let game=new TK.Game(TKLevels);
function face(o){
 const p=game.player;p.angle=Math.atan2(o.y-p.y,o.x-p.x);
 p.pitch=o.hp?Math.atan2(game.head(o)-game.eye,TK.distance(o,p)):0;
}
function step(input){
 if(game.player.clarity<45&&game.tonics)game.drink();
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
  for(const e of l.enemies)assert(!l.blocked(e.x,e.y,.14),'spawn inside wall');
  for(const o of l.gear)assert(!l.loot.some(v=>TK.distance(o,v)<.2),'overlapping loot');
  const renderer=Object.create(TKRenderer.prototype);
  let batch;
  renderer.g={bindBuffer(){},bufferData(_,data){assert(data.every(Number.isFinite));batch=data}};
  renderer.buffers=[0,1,2];
  console.log(arcade?'Nightmare':'Story',i+1,renderer.geometry(game,false)/3,renderer.geometry(game,true)/3,renderer.geometry(game,2)/3);
  // Rotating the camera must rotate each sprite around its vertical axis.
  for(const angle of [0,Math.PI/2,.72]){
   renderer.billboardAngle=angle;
   const count=renderer.geometry(game,2);
   assert(count>0&&count%6===0);
   for(let j=0;j<batch.length;j+=60){
    const dx=batch[j+10]-batch[j],dy=batch[j+11]-batch[j+1];
    assert(Math.abs(dx*Math.cos(angle)+dy*Math.sin(angle))<.00001);
    assert(batch[j+2]>batch[j+22]);
    assert(batch[j+3]<batch[j+13]&&batch[j+4]<batch[j+24]);
    assert.equal(batch[j+9],-8);
   }
  }
  if(!arcade&&[1,4].includes(i))assert(l.enemies.every(e=>!game.visible(e)));
  for(let n=0;n<200&&i===game.index&&!game.won;n++){
   const p=game.player;
   if(game.nearby()){game.interact();continue}
   const enemy=l.enemies.filter(e=>game.visible(e)&&TK.distance(e,p)<5&&l.canSee(p,e)).sort((a,b)=>TK.distance(a,p)-TK.distance(b,p))[0];
   if(enemy&&!game.cool){
    face(enemy);
    if(game.bag[4]&&TK.distance(enemy,p)>1.5){if(game.slot!==4)game.equip(4);else game.loose(.75)}
    else if(game.slot===4)game.equip(0);else game.strike();
    if(TK.distance(enemy,p)<2&&!game.scanCD)game.scan();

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
for(const slot of [1,2,3,4,5]){
 const drop=game.level.gear.find(o=>o.slot===slot);
 Object.assign(game.player,{x:drop.x,y:drop.y,z:0});
 game.interact();assert.equal(game.slot,slot);tick(24);
 game.discard();assert(!game.bag[slot]);assert.equal(game.slot,0);
 game.interact();assert.equal(game.slot,slot);
}
const before=game.pack();game.start(1);assert.deepEqual(game.pack(),before);
game.discard(true);assert.equal(game.tonics,0);game.interact();assert.equal(game.tonics,1);
game.player.clarity=43;game.drink();assert.equal(game.player.clarity,83);
Object.assign(game.player,{x:10.5,y:7.5});tick(38);assert(game.level.enemies.some(e=>game.visible(e)));
Object.assign(game.player,{x:22.5,y:7.5});tick(150);assert(game.level.enemies.every(e=>!game.visible(e)));
game.start(4);Object.assign(game.player,{x:13.5,y:7.5});tick(42);assert(game.level.enemies.some(e=>game.visible(e)));
game.start(6);assert(game.level.enemies.length>=8);
game=new TK.Game(TKLevels);game.arcade=true;game.start(0);
const e=game.level.enemies[0],p=game.player;
game.strike();assert.equal(e.hp,e.max);
game.bag[4]=true;game.equip(4);tick(15);face(e);game.pressAttack();tick(68);assert.equal(e.hp,e.max);
game.releaseAttack();assert(game.critical&&e.hp===0);assert(game.bits.some(b=>b.id==='gib'));tick(90);assert(game.marks.length);
game.gore=0;
game.start(0);const back=game.level.enemies[1];back.x=12.5;back.y=7.5;
game.level.enemies[0].hp=0;game.loose(1);assert.equal(back.hp,back.max);
game=new TK.Game(TKLevels);
Object.assign(game.player,{x:13.5,y:7.5,z:0});
game.level.enemies=[];
for(const x of [13,14,15])advance({x:x+.5,y:6.5});
tick(60);assert(game.player.z>1.1);
game.start(0);
const caster=game.level.enemies.find(e=>e.caster);
game.level.enemies=[caster];
Object.assign(game.player,{x:15.5,y:8.5});
tick(180);assert(game.orbs.length>0);
game.bag[4]=true;game.equip(4);tick(14);face(caster);game.loose(1);assert(game.critical&&caster.hp===0);
tick(50);const gem=game.level.resonator;
game.player.angle=0;game.player.pitch=0;game.loose(1);assert(gem.spent);
game.start(0);const initial=game.level.enemies.length;
Object.assign(game.player,{x:5.5,y:3.5});tick(1);assert.equal(game.level.enemies.length,initial+3);
game=new TK.Game(TKLevels);
const foe=game.level.enemies[0],hp=game.player.clarity;
game.raise();game.defend(foe,18);assert(foe.stun>1);assert.equal(game.player.clarity,hp);
game.time+=.5;game.bag[5]=true;game.defend(foe,18);assert.equal(game.player.clarity,hp);assert(game.guard<100);
game.defend({x:game.player.x-1,y:game.player.y},18);assert.equal(game.player.clarity,hp-18);
for(const intensity of [0,1,2]){
 game.start(0);game.gore=intensity;
 const target=game.level.enemies[0];target.x=game.player.x+1;target.hp=1;
 game.strike();assert.equal(target.hp,0);
 assert.equal(game.bits.length>0,intensity>0);
 assert.equal(game.bits.some(b=>b.id==='gib'),intensity===2);
 for(let j=0;j<320;j++)game.tickBlood(.016);
 assert.equal(game.bits.length,0);assert.equal(game.marks.length>0,intensity>0);
}
game.start(1);assert.equal(game.marks.length,0);
console.log('Guard, parries, damage from behind and all blood settings passed');
console.log('Elevated routes, attacks, crystal and pursuit passed.');
console.log('Jump, fall recovery, gear swap, bow draw, loot, gas, story ending, hit zones and cover passed.');

// Exercise the menu, desktop pointer lock, silent film and melee with browser doubles.
(s=>{
let listeners={},els={},values={},frame;
const fn=()=>{},gl=new Proxy({getProgramParameter:()=>true,getShaderParameter:()=>true},{get:(o,k)=>o[k]||fn});
const context=new Proxy({canvas:{},createRadialGradient:()=>({addColorStop:fn})},{get:(o,k)=>o[k]||fn});
function element(id){return els[id]??={focus:fn,select:fn,blur:fn,style:{},firstElementChild:{style:{}},addEventListener:fn,getContext:type=>type==='webgl'?gl:context,replaceChildren:fn,append:fn}}
const on=(k,f)=>listeners[k]=f;
const doc={exitPointerLock:fn,getElementById:element,querySelector:element,querySelectorAll:()=>[],addEventListener:on,createElement:element};
const param={setTargetAtTime:fn,setValueAtTime:fn,linearRampToValueAtTime:fn,exponentialRampToValueAtTime:fn};
const node=()=>new Proxy({connect(o){return o},start:fn,stop:fn},{get:(o,k)=>o[k]||{...param}});
class AudioContext{constructor(){return new Proxy({currentTime:1,sampleRate:8000,createBuffer:(c,n)=>({getChannelData:()=>new Float32Array(n)})},{get:(o,k)=>o[k]||node})}}
let spoken=[];let env={setTimeout:()=>1,clearTimeout:fn,Image:class{},AudioContext,window:{addEventListener:on,SpeechSynthesisUtterance:class{constructor(line){this.text=line}},speechSynthesis:{cancel:fn,speak:v=>spoken.push(v),getVoices:()=>[{name:'Reed',lang:'de-DE',localService:true,voiceURI:'local'}]}},document:doc,devicePixelRatio:1,innerWidth:1280,innerHeight:720,performance:{now:()=>1},requestAnimationFrame:f=>frame=f,matchMedia:()=>({matches:false}),localStorage:{getItem:k=>values[k]??null,setItem:(k,v)=>values[k]=v}};
env.globalThis=env;
const code=s.split('<script>').slice(1).map(a=>a.split('</script>')[0]).join('\n').replace('game.emit=notify','globalThis.testgame=game;game.emit=notify');
new Function(...Object.keys(env),code.replace('class Inventory','class Inventory').replace('const W=30','const TKLevels=globalThis.TKLevels;const W=30').replace('const $=id','const {TK,TKLevels,TKSound}=globalThis;const $=id'))(...Object.values(env));
frame(10);
assert.equal(els.game.width,480);assert.equal(els.game.height,270);
for(const line of [180,540,999,270]){
 els.pixels.value=String(line);els.pixels.onchange();
 assert.equal(els.game.height,line===999?270:line);
 assert.equal(els.game.width,context.canvas.width);
 assert.equal(els.game.height,context.canvas.height);
}
console.log('Sprite billboards, retro resolution and overlay alignment passed');
els.minerName.value='   ';els.enrol.onsubmit({preventDefault:fn});if(!els.primary.hidden)throw Error('blank');
els.minerName.value='Benjamin';els.enrol.onsubmit({preventDefault:fn});
els.game.requestPointerLock=()=>listeners.pointerlockerror();els.primary.onclick();if(els.overlay.hidden||els.bindInfo.hidden)throw Error('denied');
let requested=0;
els.game.requestPointerLock=()=>{requested++;doc.pointerLockElement=els.game;listeners.pointerlockchange()};
doc.exitPointerLock=()=>{doc.pointerLockElement=null;listeners.pointerlockchange()};
els.primary.onclick();frame(30);if(!requested)throw Error('lock');
listeners.keydown({key:' ',preventDefault:fn});frame(45);if(!els.film.hidden)throw Error('skip');listeners.keydown({key:' ',preventDefault:fn});frame(50);if(env.testgame.player.z<=0)throw Error("jump");listeners.mousemove({movementX:12,movementY:-30});listeners.mousedown({button:2});listeners.mousedown({button:0});frame(60);

const g=env.testgame;
if(spoken.length)throw Error('unexpected voice');
if(!g.pitch)throw Error('look');
listeners.mouseup({button:0});listeners.mouseup({button:2});
g.cool=0;listeners.mousedown({button:0});
for(let i=1;i<=29;i++)frame(60+20*i);
assert.equal(g.motion,'kick');listeners.mouseup({button:0});
g.bag[1]=true;g.equip(1);assert(!g.trigger);
for(let i=0;i<6;i++){g.bag[i]=true;g.equip(i);frame(670+i*25)}
els.gore.value='0';els.gore.onchange();assert.equal(g.gore,0);
els.gore.value='2';els.gore.onchange();assert.equal(g.gore,2);
g.equip(4);g.cool=0;listeners.mousedown({button:0});frame(900);assert(g.drawPower>0);
listeners.keydown({key:'Escape',preventDefault:fn});if(doc.pointerLockElement||g.trigger||g.drawPower||g.cool)throw Error('unlock');els.primary.onclick();frame(1740);if(requested!==2)throw Error('relock');
for(let i=0;i<7;i++){
 g.start(i);frame(1800+i*100);
 assert.equal(g.time,0);assert.equal(els.film.hidden,false);
 assert(els.verse.textContent.length>15);
 listeners.mousedown({button:0});assert(els.film.hidden);assert(!g.trigger);
}
doc.exitPointerLock();if(els.overlay.hidden||g.trigger)throw Error('lost lock');
})(fs.readFileSync('index.html','utf8'));
console.log('Profile, silent film, lock and melee passed');
