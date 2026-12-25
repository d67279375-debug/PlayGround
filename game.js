(()=>{
'use strict';
const canvas=document.querySelector('#game'),ctx=canvas.getContext('2d');
const W=960,H=540,GRASS='#89aa58';
const startScreen=document.querySelector('#startScreen'),endScreen=document.querySelector('#endScreen');
const ringEl=document.querySelector('#rings'),lifeEl=document.querySelector('#lives'),distanceEl=document.querySelector('#distance'),timerEl=document.querySelector('#timer');
const platforms=[
 {x:0,w:860,y:444},{x:960,w:660,y:444},{x:1720,w:840,y:444},{x:2660,w:680,y:444},{x:3440,w:710,y:444},{x:4260,w:540,y:444},
 {x:405,w:150,y:350},{x:690,w:120,y:300},{x:1070,w:170,y:350},{x:1370,w:140,y:310},{x:1900,w:170,y:355},{x:2220,w:155,y:315},{x:2790,w:160,y:350},{x:3090,w:130,y:300},{x:3630,w:185,y:350},{x:3930,w:150,y:310}
];
const WORLD=4800,goalX=4570;
const player={x:82,y:390,vx:0,vy:0,w:32,h:54,grounded:false,facing:1,rolling:false,spinning:0,invuln:0,lives:3,rings:0,checkpoint:82,won:false};
let camera=0,playing=false,paused=false,elapsed=0,lastTime=0,anim=0,shake=0,soundOn=true,audio=null,particles=[],scoreFlash=0;
const ringItems=[],hazards=[],enemies=[],decor=[];
function addRing(x,y){ringItems.push({x,y,taken:false,phase:Math.random()*6.28})}
for(let x=160;x<800;x+=48)addRing(x,375-Math.sin((x-160)/640*Math.PI)*4);
for(let i=0;i<6;i++)addRing(425+i*26,310);
for(let x=995;x<1585;x+=48)addRing(x,375);
for(let i=0;i<6;i++)addRing(1090+i*25,310);
for(let x=1790;x<2530;x+=48)addRing(x,374);
for(let i=0;i<6;i++)addRing(1925+i*25,315);
for(let x=2725;x<3300;x+=48)addRing(x,375);
for(let i=0;i<6;i++)addRing(2820+i*25,310);
for(let x=3500;x<4160;x+=48)addRing(x,375);
for(let i=0;i<7;i++)addRing(3650+i*25,310);
[ [805,415],[1515,415],[2465,415],[3210,415],[4050,415] ].forEach(([x,y])=>hazards.push({x,y,w:34,h:29}));
[530,1230,2070,2940,3760].forEach((x,i)=>enemies.push({x,y:408,home:x,range:75+i%2*25,dir:1,alive:true,phase:i}));
let seed=53;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
for(let i=0;i<190;i++)decor.push({x:rand()*WORLD,y:rand(),kind:Math.floor(rand()*5),scale:.5+rand()*1.1});
function sound(freq=660,dur=.09,type='sine',vol=.04){if(!soundOn)return;try{audio??=new(window.AudioContext||window.webkitAudioContext)();const o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.setValueAtTime(freq,audio.currentTime);g.gain.setValueAtTime(vol,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+dur);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+dur)}catch{}}
function resetGame(){Object.assign(player,{x:82,y:390,vx:0,vy:0,grounded:false,facing:1,rolling:false,spinning:0,invuln:0,lives:3,rings:0,checkpoint:82,won:false});ringItems.forEach(r=>r.taken=false);enemies.forEach(e=>{e.alive=true;e.x=e.home});camera=0;elapsed=0;particles=[];playing=true;paused=false;startScreen.classList.add('hidden');endScreen.classList.add('hidden');document.querySelector('#pausePill').classList.add('hidden');lastTime=performance.now();}
document.querySelector('#playBtn').addEventListener('click',resetGame);document.querySelector('#againBtn').addEventListener('click',resetGame);
document.querySelector('#soundBtn').addEventListener('click',e=>{soundOn=!soundOn;e.currentTarget.classList.toggle('muted',!soundOn);e.currentTarget.textContent=soundOn?'♫':'♪';if(soundOn)sound(740)});
const keys=new Set();
window.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].includes(e.code)||['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))e.preventDefault();const k=e.code==='Space'?'Space':e.key;keys.add(k);if((k==='Enter'||k==='Space')&&!playing&&!endScreen.classList.contains('hidden'))resetGame();if(k==='Escape'||k==='KeyP'){if(playing){paused=!paused;document.querySelector('#pausePill').classList.toggle('hidden',!paused)}}if(!playing&&!startScreen.classList.contains('hidden')&&(k==='Enter'||k==='Space'))resetGame();});
window.addEventListener('keyup',e=>keys.delete(e.code==='Space'?'Space':e.key));
for(const b of document.querySelectorAll('.touch-controls button')){const k=b.dataset.key==='Space'?'Space':b.dataset.key;const down=e=>{e.preventDefault();keys.add(k);b.setPointerCapture?.(e.pointerId)};const up=e=>{e.preventDefault();keys.delete(k)};b.addEventListener('pointerdown',down);b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up);b.addEventListener('lostpointercapture',up)}
function key(...list){return list.some(k=>keys.has(k))}
function groundBelow(x,bottom,prevBottom){let found=null;for(const p of platforms){if(x+13>p.x&&x-13<p.x+p.w&&prevBottom<=p.y+15&&bottom>=p.y&&bottom<=p.y+26&&(!found||p.y<found.y))found=p}return found}
function burst(x,y,color,n=8){for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,s=1+Math.random()*3;particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-1,life:.5+Math.random()*.5,color,size:2+Math.random()*3})}}
function hurt(){if(player.invuln>0)return;player.lives--;player.invuln=1.8;player.vx=-player.facing*5;player.vy=-6;shake=10;sound(150,.22,'sawtooth',.05);if(player.rings>0){const lost=Math.min(player.rings,Math.ceil(player.rings/2));player.rings-=lost;for(let i=0;i<Math.min(lost,8);i++){const a=i/8*Math.PI*2;particles.push({x:player.x,y:player.y+20,vx:Math.cos(a)*4,vy:-3-Math.sin(a)*2,life:.8,color:'#ffd36b',size:5,ring:true})}}if(player.lives<=0){finish(false);return}player.x=Math.max(player.checkpoint,player.x-85)}
function finish(win){playing=false;player.won=win;endScreen.classList.remove('hidden');document.querySelector('#endIcon').textContent=win?'✦':'♡';document.querySelector('#endEyebrow').textContent=win?'VALE ATRAVESSADO':'TENTE MAIS UMA VEZ';document.querySelector('#endTitle').textContent=win?'Que jornada!':'A trilha continua';document.querySelector('#endText').textContent=win?'Sarah encontrou o caminho através do vale. Cada pedacinho de âmbar conta uma nova história.':'O vale ainda guarda segredos. Respire fundo e tente outra vez!';document.querySelector('#finalRings').textContent=String(player.rings).padStart(2,'0');if(win)sound(880,.45,'sine',.06)}
function update(dt){if(!playing||paused)return;elapsed+=dt;anim+=dt;const left=key('ArrowLeft','a','A'),right=key('ArrowRight','d','D'),down=key('ArrowDown','s','S'),jump=key('Space','ArrowUp','w','W');
 if(left){player.vx-=.62;player.facing=-1}if(right){player.vx+=.62;player.facing=1}const max=down?12:10.2;player.vx=Math.max(-max,Math.min(max,player.vx));if(!left&&!right)player.vx*=player.grounded?.82:.986;if(Math.abs(player.vx)<.08)player.vx=0;
 if(jump&&player.grounded){player.vy=-13.3;player.grounded=false;player.rolling=true;sound(430,.1,'triangle',.035);burst(player.x,player.y+player.h,'#f1d17c',4)}
 if(!jump&&player.vy< -6)player.vy+=.5;
 player.rolling=down||(!player.grounded&&Math.abs(player.vy)>2)||Math.abs(player.vx)>7.6;
 if(player.rolling)player.spinning+=dt*(Math.abs(player.vx)*1.7+3);else player.spinning=0;
 const prevBottom=player.y+player.h;player.vy=Math.min(player.vy+.66,14);player.x+=player.vx;player.y+=player.vy;player.x=Math.max(0,Math.min(WORLD-player.w,player.x));player.grounded=false;
 const platform=groundBelow(player.x,player.y+player.h,prevBottom);if(platform&&player.vy>=0){player.y=platform.y-player.h;player.vy=0;player.grounded=true;player.rolling=down||Math.abs(player.vx)>7.6}
 if(player.y>H+100){hurt();player.y=250;player.vy=-4}
 if(player.x>1850&&player.checkpoint<1850){player.checkpoint=1760;scoreFlash=.8;burst(player.x,player.y,'#b9db7c',14)}
 if(player.invuln>0)player.invuln-=dt;if(scoreFlash>0)scoreFlash-=dt;
 for(const r of ringItems){if(!r.taken&&Math.hypot(player.x+player.w/2-r.x,player.y+player.h*.48-r.y)<27){r.taken=true;player.rings++;scoreFlash=.2;sound(680+player.rings%6*80,.08,'sine',.035);burst(r.x,r.y,'#ffdc77',4)}}
 for(const h of hazards){if(player.x+player.w-5>h.x&&player.x+5<h.x+h.w&&player.y+player.h-7>h.y&&player.y+8<h.y+h.h)hurt()}
 for(const e of enemies){if(!e.alive)continue;e.x=e.home+Math.sin(elapsed*1.15+e.phase)*e.range;const dx=Math.abs(player.x+player.w/2-e.x),dy=player.y+player.h-e.y;if(dx<29&&dy>-45&&dy<30){if(player.rolling||player.vy>2){e.alive=false;player.vy=-8;player.rings+=2;burst(e.x,e.y,'#f4b967',12);sound(300,.11,'square',.035)}else hurt()}}
 for(const p of particles){p.x+=p.vx;p.y+=p.vy;p.vy+=.13;p.life-=dt}particles=particles.filter(p=>p.life>0);
 camera+=(Math.max(0,Math.min(WORLD-W,player.x-300))-camera)*Math.min(1,dt*5);if(Math.abs(player.vx)>8)shake=Math.max(shake,1.4);shake=Math.max(0,shake-dt*18);
 if(player.x>=goalX)finish(true);
 ringEl.textContent=String(player.rings).padStart(2,'0');lifeEl.textContent='♥ '.repeat(Math.max(0,player.lives)).trim()||'—';distanceEl.textContent=Math.floor(player.x/10);const sec=Math.floor(elapsed),m=String(Math.floor(sec/60)).padStart(2,'0'),s=String(sec%60).padStart(2,'0');timerEl.textContent=`${m}:${s}`;
}
function roundedRect(c,x,y,w,h,r,fill,stroke){c.beginPath();c.roundRect(x,y,w,h,r);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=2;c.stroke()}}
function drawBackground(){const sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#8ec4c4');sky.addColorStop(.56,'#c9d99e');sky.addColorStop(1,'#e9cd87');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
 let glow=ctx.createRadialGradient(710+camera*.025,115,8,710+camera*.025,115,250);glow.addColorStop(0,'#fff4bcaa');glow.addColorStop(1,'#fff4bc00');ctx.fillStyle=glow;ctx.fillRect(440,0,520,360);
 ctx.fillStyle='#f6df9b';ctx.beginPath();ctx.arc(726-camera*.018,104,43,0,7);ctx.fill();ctx.fillStyle='#ffe8b5';ctx.beginPath();ctx.arc(726-camera*.018,104,33,0,7);ctx.fill();
 // distant mesas and soft cloud banks
 for(let layer=0;layer<3;layer++){const par=[.08,.17,.29][layer],base=[334,374,407][layer],col=['#8db59c','#729c7e','#658964'][layer];ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(0,H);for(let x=-140;x<W+200;x+=10){const wx=x+camera*par;const y=base-Math.sin(wx*.002+layer)*23-Math.sin(wx*.006+layer*3)*15;ctx.lineTo(x,y)}ctx.lineTo(W,H);ctx.closePath();ctx.fill()}
 // rounded drifting clouds
 for(let i=0;i<6;i++){let x=((i*217-camera*.11)%(W+260)+W+260)%(W+260)-100,y=78+(i%3)*62;ctx.fillStyle='#eef0cf55';ctx.beginPath();ctx.ellipse(x,y,44,12,0,0,7);ctx.ellipse(x-17,y-6,20,14,0,0,7);ctx.ellipse(x+12,y-9,24,17,0,0,7);ctx.fill()}
 // distant palms / prehistoric silhouettes
 for(let i=0;i<14;i++){const x=((i*117-camera*.32)%(W+160)+W+160)%(W+160)-80,y=392+(i%3)*6,s=.55+(i%4)*.16;ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.strokeStyle='#416a56';ctx.lineWidth=8;ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(-9,-44,2,-81);ctx.stroke();ctx.strokeStyle='#456b4f';ctx.lineWidth=6;for(let k=0;k<6;k++){const a=-Math.PI*.95+k*.37;ctx.beginPath();ctx.moveTo(2,-79);ctx.quadraticCurveTo(27*Math.cos(a),-82+15*Math.sin(a),43*Math.cos(a),-68+22*Math.sin(a));ctx.stroke()}ctx.restore()}
}
function drawGround(){for(const p of platforms){const sx=p.x-camera;if(sx+p.w<0||sx>W)continue;ctx.fillStyle='#73523b';ctx.fillRect(sx,p.y,p.w,H-p.y+20);ctx.fillStyle='#986b43';for(let i=0;i<p.w;i+=42){ctx.fillStyle=i%3?'#966a43':'#a4774a';ctx.fillRect(sx+i,p.y+9,25,5);ctx.fillRect(sx+i+15,p.y+23,12,4);ctx.fillStyle='#77553b';ctx.fillRect(sx+i+7,p.y+37,19,4)}ctx.fillStyle='#91b85e';ctx.fillRect(sx,p.y,p.w,9);ctx.fillStyle='#c4cf77';ctx.fillRect(sx,p.y,p.w,3);for(let i=0;i<p.w;i+=21){ctx.fillStyle=i%2?'#729d52':'#a8c56a';ctx.beginPath();ctx.moveTo(sx+i,p.y+6);ctx.lineTo(sx+i+4,p.y-2-(i%3));ctx.lineTo(sx+i+8,p.y+6);ctx.fill()}}
 for(const d of decor){const sx=d.x-camera;if(sx<-25||sx>W+25)continue;const surface=platforms.some(p=>d.x>p.x&&d.x<p.x+p.w);if(!surface)continue;ctx.save();ctx.translate(sx,432);ctx.scale(d.scale,d.scale);if(d.kind===0){ctx.fillStyle='#f0d28a';ctx.beginPath();ctx.ellipse(0,0,6,4,0,0,7);ctx.fill();ctx.fillStyle='#e48e70';ctx.beginPath();ctx.arc(0,-2,2,0,7);ctx.fill()}else if(d.kind===1){ctx.strokeStyle='#4d7c4c';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,5);ctx.quadraticCurveTo(-6,-5,-4,-10);ctx.moveTo(1,5);ctx.quadraticCurveTo(7,-1,8,-7);ctx.stroke();ctx.fillStyle='#6f9b56';ctx.beginPath();ctx.ellipse(-4,-10,4,2,-.4,0,7);ctx.ellipse(8,-7,4,2,.4,0,7);ctx.fill()}else if(d.kind===2){ctx.fillStyle='#d58f70';ctx.beginPath();ctx.ellipse(0,1,6,4,0,Math.PI,7);ctx.fill();ctx.fillStyle='#e9c892';ctx.fillRect(-6,1,12,3)}else if(d.kind===3){ctx.fillStyle='#687a50';ctx.beginPath();ctx.ellipse(0,0,9,4,-.2,0,7);ctx.fill();ctx.strokeStyle='#b9c36e';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-6,0);ctx.lineTo(5,0);ctx.stroke()}ctx.restore()}
}
function drawRings(){for(const r of ringItems){if(r.taken)continue;const x=r.x-camera;if(x<-20||x>W+20)continue;const bob=Math.sin(anim*4+r.phase)*2;ctx.save();ctx.translate(x,r.y+bob);ctx.rotate(Math.sin(anim*2+r.phase)*.14);ctx.strokeStyle='#cb8a32';ctx.lineWidth=6;ctx.beginPath();ctx.ellipse(0,0,8,11,0,0,7);ctx.stroke();ctx.strokeStyle='#ffe58c';ctx.lineWidth=3.5;ctx.beginPath();ctx.ellipse(-1,-1,6,9,0,0,7);ctx.stroke();ctx.restore()}}
function drawHazards(){for(const h of hazards){const x=h.x-camera;if(x<-40||x>W+40)continue;ctx.fillStyle='#664539';ctx.beginPath();ctx.moveTo(x,h.y+h.h);ctx.lineTo(x+8,h.y+4);ctx.lineTo(x+17,h.y+h.h);ctx.lineTo(x+25,h.y+2);ctx.lineTo(x+34,h.y+h.h);ctx.closePath();ctx.fill();ctx.fillStyle='#e09a75';ctx.beginPath();ctx.moveTo(x+8,h.y+4);ctx.lineTo(x+11,h.y+20);ctx.lineTo(x+17,h.y+h.h);ctx.closePath();ctx.fill();ctx.strokeStyle='#4a3b33';ctx.lineWidth=2;ctx.stroke()}}
function drawEnemy(e){if(!e.alive)return;const x=e.x-camera,y=e.y+5+Math.sin(anim*5+e.phase)*2;if(x<-35||x>W+35)return;ctx.save();ctx.translate(x,y);ctx.fillStyle='#4b5141';ctx.strokeStyle='#263b32';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(0,-9,20,15,0,0,7);ctx.fill();ctx.stroke();ctx.fillStyle='#39473b';for(let i=0;i<4;i++){ctx.beginPath();ctx.moveTo(-13+i*8,-19);ctx.lineTo(-17+i*8,-31);ctx.lineTo(-5+i*8,-21);ctx.closePath();ctx.fill();ctx.stroke()}ctx.fillStyle='#f1e9c9';ctx.beginPath();ctx.ellipse(10,-13,7,8,0,0,7);ctx.fill();ctx.fillStyle='#302c29';ctx.beginPath();ctx.arc(12,-12,2,0,7);ctx.fill();ctx.fillStyle='#c7806a';ctx.beginPath();ctx.arc(19,-6,3,0,7);ctx.fill();ctx.strokeStyle='#3b4038';ctx.lineWidth=3;for(let sx of [-10,8]){ctx.beginPath();ctx.moveTo(sx,0);ctx.lineTo(sx-2,5);ctx.stroke()}ctx.restore()}
function drawSarah(){const px=player.x+player.w/2-camera,base=player.y+player.h-2;if(player.invuln>0&&Math.floor(anim*18)%2===0)return;
 ctx.save();ctx.translate(px,base);ctx.scale(player.facing,1);
 if(player.rolling){ctx.rotate(player.spinning);ctx.fillStyle='#201f20';ctx.strokeStyle='#101a1c';ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,-19,22,0,7);ctx.fill();ctx.stroke();for(let i=0;i<9;i++){const a=i/9*6.28;ctx.fillStyle=i%2?'#29282a':'#343033';ctx.beginPath();ctx.moveTo(Math.cos(a)*15-6,Math.sin(a)*15-19);ctx.lineTo(Math.cos(a)*32-8,Math.sin(a)*32-19);ctx.lineTo(Math.cos(a+0.38)*14-5,Math.sin(a+0.38)*14-19);ctx.closePath();ctx.fill();ctx.stroke()}ctx.fillStyle='#e8bc72';ctx.beginPath();ctx.ellipse(5,-15,5,3,0,0,7);ctx.fill();ctx.restore();return}
 const stride=player.grounded?Math.sin(anim*(8+Math.abs(player.vx)*.55))*Math.min(7,Math.abs(player.vx)*.75):0;
 // feet and lively running legs
 ctx.strokeStyle='#111a1d';ctx.lineWidth=11;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-5,-14);ctx.lineTo(-8+stride,-3);ctx.moveTo(6,-14);ctx.lineTo(7-stride,-4);ctx.stroke();
 ctx.fillStyle='#202123';ctx.strokeStyle='#101719';ctx.lineWidth=2.5;ctx.beginPath();ctx.ellipse(-9+stride,-2,10,5,-.12,0,7);ctx.ellipse(8-stride,-2,10,5,.12,0,7);ctx.fill();ctx.stroke();ctx.fillStyle='#4a4948';ctx.beginPath();ctx.ellipse(-10+stride,-4,3,1.3,0,0,7);ctx.ellipse(7-stride,-4,3,1.3,0,0,7);ctx.fill();
 // arm behind the body
 ctx.strokeStyle='#17191b';ctx.lineWidth=8;ctx.beginPath();ctx.moveTo(-8,-34);ctx.quadraticCurveTo(-19,-27,-16,-19+Math.cos(anim*9)*2);ctx.stroke();ctx.fillStyle='#252426';ctx.beginPath();ctx.ellipse(-15,-17+Math.cos(anim*9)*2,5,6,0,0,7);ctx.fill();
 // swept back quills, layered silhouette
 ctx.fillStyle='#111719';ctx.strokeStyle='#111719';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-7,-35);ctx.bezierCurveTo(-17,-37,-29,-32,-40,-38);ctx.bezierCurveTo(-29,-43,-29,-51,-31,-57);ctx.bezierCurveTo(-19,-50,-11,-47,-9,-50);ctx.bezierCurveTo(-19,-61,-12,-70,-7,-78);ctx.bezierCurveTo(-2,-65,5,-61,11,-61);ctx.bezierCurveTo(18,-56,18,-49,19,-42);ctx.lineTo(14,-31);ctx.closePath();ctx.fill();
 ctx.beginPath();ctx.moveTo(9,-35);ctx.bezierCurveTo(21,-37,27,-45,31,-53);ctx.bezierCurveTo(34,-42,33,-35,29,-29);ctx.bezierCurveTo(40,-32,43,-38,46,-45);ctx.bezierCurveTo(50,-30,41,-20,29,-20);ctx.lineTo(16,-23);ctx.closePath();ctx.fill();
 ctx.beginPath();ctx.moveTo(-11,-32);ctx.bezierCurveTo(-20,-29,-27,-23,-38,-27);ctx.bezierCurveTo(-29,-20,-23,-16,-11,-19);ctx.closePath();ctx.fill();
 // body, warm brown tunic and crossed ochre shawl
 ctx.fillStyle='#362a24';ctx.strokeStyle='#111719';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-11,-39);ctx.quadraticCurveTo(-17,-34,-14,-23);ctx.lineTo(-11,-12);ctx.quadraticCurveTo(0,-8,12,-13);ctx.lineTo(15,-30);ctx.quadraticCurveTo(12,-39,5,-41);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.fillStyle='#503b2e';ctx.beginPath();ctx.moveTo(-10,-33);ctx.quadraticCurveTo(0,-29,11,-33);ctx.lineTo(9,-16);ctx.quadraticCurveTo(1,-12,-8,-16);ctx.closePath();ctx.fill();
 ctx.fillStyle='#865c37';ctx.strokeStyle='#17191b';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-11,-39);ctx.lineTo(10,-40);ctx.lineTo(5,-31);ctx.lineTo(-3,-25);ctx.lineTo(-14,-33);ctx.closePath();ctx.fill();ctx.stroke();ctx.strokeStyle='#d0a35e';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(-8,-36);ctx.lineTo(1,-30);ctx.lineTo(7,-37);ctx.stroke();
 // skirt hem and light ruffles
 ctx.fillStyle='#594231';ctx.strokeStyle='#14191a';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-12,-19);ctx.quadraticCurveTo(0,-23,12,-18);ctx.lineTo(19,-7);ctx.quadraticCurveTo(1,-1,-18,-7);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle='#eadfc5';ctx.strokeStyle='#15191a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-18,-8);for(let i=0;i<7;i++){const x=-18+i*5.5;ctx.quadraticCurveTo(x+2,-3,x+5,-7)}ctx.stroke();
 // front arm, bracelet and hand
 ctx.strokeStyle='#17191b';ctx.lineWidth=8;ctx.beginPath();ctx.moveTo(10,-35);ctx.quadraticCurveTo(17,-28,19+stride*.2,-18);ctx.stroke();ctx.strokeStyle='#74502f';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(16,-25);ctx.lineTo(20,-22);ctx.stroke();ctx.fillStyle='#252426';ctx.beginPath();ctx.ellipse(20+stride*.2,-16,5,6,.2,0,7);ctx.fill();
 // head and face
 ctx.fillStyle='#202022';ctx.strokeStyle='#101719';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-11,-38);ctx.bezierCurveTo(-20,-49,-14,-63,-3,-65);ctx.bezierCurveTo(7,-68,19,-58,19,-48);ctx.quadraticCurveTo(20,-39,11,-34);ctx.quadraticCurveTo(-1,-31,-11,-38);ctx.fill();ctx.stroke();
 // tall ear
 ctx.fillStyle='#202022';ctx.beginPath();ctx.moveTo(10,-57);ctx.lineTo(17,-73);ctx.quadraticCurveTo(25,-68,23,-56);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle='#e8a257';ctx.beginPath();ctx.moveTo(15,-59);ctx.lineTo(18,-68);ctx.quadraticCurveTo(21,-65,20,-59);ctx.closePath();ctx.fill();
 // bright eyes, pink irises
 ctx.fillStyle='#fffaf0';ctx.beginPath();ctx.ellipse(4,-49,7,10,-.12,0,7);ctx.ellipse(14,-48,5,8,.12,0,7);ctx.fill();ctx.fillStyle='#dd76a2';ctx.beginPath();ctx.ellipse(6,-47,2.4,5,0,0,7);ctx.ellipse(15,-46,2,4,0,0,7);ctx.fill();ctx.fillStyle='#282229';ctx.beginPath();ctx.arc(6,-46,1.15,0,7);ctx.arc(15,-45,1,0,7);ctx.fill();ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(5,-49,1,0,7);ctx.arc(14,-48,1,0,7);ctx.fill();
 // muzzle, tiny nose and smile
 ctx.fillStyle='#e8bd76';ctx.strokeStyle='#111719';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(5,-37,13,5,-.1,0,7);ctx.fill();ctx.stroke();ctx.fillStyle='#1d1b1b';ctx.beginPath();ctx.ellipse(6,-41,2.2,1.5,0,0,7);ctx.fill();ctx.strokeStyle='#573b33';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(5,-34);ctx.quadraticCurveTo(8,-32,11,-34);ctx.stroke();
 // glossy locks across the quills
 ctx.strokeStyle='#474347';ctx.lineWidth=2.2;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-24,-46);ctx.quadraticCurveTo(-14,-55,-3,-53);ctx.moveTo(-9,-64);ctx.quadraticCurveTo(-1,-54,7,-53);ctx.moveTo(27,-43);ctx.quadraticCurveTo(22,-34,14,-33);ctx.stroke();
 ctx.restore();}
function drawGoal(){const x=goalX-camera;if(x<-100||x>W+100)return;ctx.fillStyle='#f1d38a';ctx.beginPath();ctx.ellipse(x,441,46,9,0,0,7);ctx.fill();ctx.fillStyle='#574c38';ctx.fillRect(x-4,324,8,119);ctx.fillStyle='#f6db87';ctx.fillRect(x+4,330,35,26);ctx.fillStyle='#91ad64';ctx.beginPath();ctx.moveTo(x+11,339);ctx.lineTo(x+19,334);ctx.lineTo(x+28,340);ctx.lineTo(x+19,347);ctx.closePath();ctx.fill();ctx.fillStyle='#fff1be';ctx.font='bold 11px Fredoka';ctx.textAlign='center';ctx.fillText('FIM DA TRILHA',x,312);ctx.textAlign='left';ctx.strokeStyle='#c7b978';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x-24,444);ctx.lineTo(x-24,414);ctx.lineTo(x-12,404);ctx.moveTo(x+25,444);ctx.lineTo(x+25,414);ctx.lineTo(x+14,404);ctx.stroke();ctx.fillStyle='#729763';for(let i=0;i<5;i++){ctx.beginPath();ctx.ellipse(x-34+i*17,408-(i%2)*6,9,4,.4,0,7);ctx.fill()}}
function drawParticles(){for(const p of particles){const x=p.x-camera;ctx.globalAlpha=Math.max(0,Math.min(1,p.life*1.5));if(p.ring){ctx.strokeStyle=p.color;ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(x,p.y,5,7,0,0,7);ctx.stroke()}else{ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(x,p.y,p.size*Math.min(1,p.life*2),0,7);ctx.fill()}}ctx.globalAlpha=1}
function draw(){ctx.clearRect(0,0,W,H);ctx.save();if(shake>0)ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);drawBackground();drawGround();drawGoal();drawRings();drawHazards();for(const e of enemies)drawEnemy(e);drawParticles();drawSarah();
 // speed streaks and foreground framing leaves
 if(playing&&Math.abs(player.vx)>7){ctx.globalAlpha=Math.min(.35,(Math.abs(player.vx)-6)*.07);ctx.strokeStyle='#fff3c4';ctx.lineWidth=2;for(let i=0;i<5;i++){const y=130+i*39+((anim*150+i*33)%35);ctx.beginPath();ctx.moveTo(player.facing>0?32:W-32,y);ctx.lineTo(player.facing>0?120:W-120,y);ctx.stroke()}ctx.globalAlpha=1}
 ctx.restore();
 if(scoreFlash>0&&player.checkpoint>1000){ctx.save();ctx.globalAlpha=Math.min(1,scoreFlash*2);roundedRect(ctx,W/2-83,70,166,34,17,'#29473bdc','#e7d58b88');ctx.fillStyle='#eff0cd';ctx.font='800 10px DM Sans';ctx.textAlign='center';ctx.fillText('✦  NOVO PONTO DE PARTIDA',W/2,91);ctx.restore()}
}
function frame(now){const dt=Math.min(.033,Math.max(0,(now-lastTime)/1000||0));lastTime=now;anim+=dt;update(dt);draw();requestAnimationFrame(frame)}
player.x=760;player.y=390;requestAnimationFrame(frame);
})();
