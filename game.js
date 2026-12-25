const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const canvas=$('#canvas'),ctx=canvas.getContext('2d');
let character='mario',worldIndex=0,paused=false,running=false,last=0;
const worlds=[
 ['Zona Verde','Larry Koopa','Petey Piranha','#87c75a'],['Desierto Pokey','Roy Koopa','Boom Boom','#e8bc67'],['Monte Pingüino','Lemmy Koopa','Poom Poom','#a9d8e8'],['Cheep Cheep','Wendy Koopa','Wart','#42b7cf'],['Robles','Iggy Koopa','Rey Blooper','#5da84e'],['Mina de Oro','Morton Koopa Jr','Rey Chomp','#b9824f'],['Nubes','Ludwig von Koopa','Kamek','#9eb8db'],['Tierra Fantasma','Mortophelus Koopa','Rey Boo','#8069a6'],['Jungla','Clawdia Koopa','Kamey','#4fa44d'],['Sótano','Manic Koopa','Koopa Bros','#76655f'],['Minus World','Bowser Jr','Axem Rangers','#7c67b7'],['Meteorito','Meteorito Jr','Rey Meteorito','#9b5b74'],['Extra','—','Desafío final','#4c91a5']
];
const grid=$('#worldGrid'); worlds.forEach((w,i)=>{let b=document.createElement('button');b.className='world-card';b.style='--wc:'+w[3];b.innerHTML=`<b>${i+1}</b><h3>${w[0]}</h3><span>Jefe: ${w[2]}</span>`;b.onclick=()=>startWorld(i);grid.appendChild(b)});
$$('.hero').forEach(b=>b.onclick=()=>{$$('.hero').forEach(x=>x.classList.remove('selected'));b.classList.add('selected');character=b.dataset.character});
$('#start').onclick=()=>show('worlds');$('#backMenu').onclick=()=>show('menu');
function show(id){$$('.screen').forEach(s=>s.classList.remove('active'));$('#'+id).classList.add('active')}
function resize(){const d=Math.min(devicePixelRatio||1,2);canvas.width=canvas.clientWidth*d;canvas.height=canvas.clientHeight*d;ctx.setTransform(d,0,0,d,0,0)}addEventListener('resize',resize);
let player,enemies,coins,blocks,particles,goal,score,lives,levelTime,flag;
function startWorld(i){worldIndex=i;show('game');resize();reset();running=true;paused=false;last=performance.now();requestAnimationFrame(loop)}
function reset(){const w=canvas.clientWidth,h=canvas.clientHeight,ground=h-90;player={x:70,y:ground-44,w:34,h:44,vx:0,vy:0,on:false,inv:0,power:'regular',dir:1,fly:0};enemies=[];coins=[];blocks=[];particles=[];score=0;lives=3;levelTime=300;goal=1300+worldIndex*30;flag={x:goal+500,y:ground-150};
 for(let i=0;i<12;i++){let x=260+i*150;if(i%4===1)x+=55;enemies.push({x,y:ground-32,w:32,h:32,vx:i%2?-.8:.8,type:i%5===0?'para':'goomba',alive:true})}
 for(let i=0;i<14;i++)coins.push({x:180+i*105+(i%3)*25,y:ground-125-(i%4)*18,taken:false});
 for(let i=0;i<8;i++)blocks.push({x:330+i*180,y:ground-145-(i%3)*35,w:42,h:42,hit:false,power:i%3===0?'leaf':'coin'});
 updateHud()}
const keys={};addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=true;if(['arrowleft','arrowright','arrowup',' ','a','d','w'].includes(e.key.toLower())||e.key===' ')e.preventDefault();if(e.key==='Escape')togglePause()});addEventListener('keyup',e=>keys[e.key.toLower()]=false);
$$('[data-key]').forEach(b=>{const k=b.dataset.key;const press=()=>keys[k]=true,release=()=>keys[k]=false;b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press()};b.onpointerup=release;b.onpointercancel=release;b.onpointerleave=release});
$('#pause').onclick=togglePause;$('#resume').onclick=togglePause;$('#worldMap').onclick=()=>{running=false;show('worlds')};
function togglePause(){if(!running)return;paused=!paused;$('#overlay').classList.toggle('active',paused);$('#dialogTitle').textContent='Pausa';$('#dialogText').textContent=`${worlds[worldIndex][0]} — Jefe: ${worlds[worldIndex][2]}`}
function updateHud(){const names={mario:'MARIO',luigi:'LUIGI',peach:'PEACH',toad:'TOAD'};$('#hudCharacter').textContent=names[character]+' × '+lives;$('#hudWorld').textContent='MUNDO '+(worldIndex+1);$('#score').textContent=String(score).padStart(6,'0')}
function loop(t){if(!running)return;if(!paused){const dt=Math.min((t-last)/16.67,2);last=t;update(dt);draw()}else last=t;requestAnimationFrame(loop)}
function update(dt){const w=canvas.clientWidth,h=canvas.clientHeight,ground=h-90;let p=player;
 let accel=character==='toad'?0.75:.55;if(character==='luigi')accel*=.9;
 let left=keys.arrowleft||keys.a||keys.left,right=keys.arrowright||keys.d||keys.right,jump=keys.arrowup||keys.w||keys[' ']||keys.jump;
 if(left){p.vx-=accel*dt;p.dir=-1}if(right){p.vx+=accel*dt;p.dir=1}if(!left&&!right)p.vx*=Math.pow(character==='luigi'?.88:.78,dt);
 let max=character==='toad'?6.4:5.2;if(keys.run||keys.shift)max*=1.2;p.vx=Math.max(-max,Math.min(max,p.vx));
 if(jump&&!p.jumpLock&&!p.jumpUsed){p.vy=character==='luigi'?-13:character==='peach'?-11:-12;p.jumpUsed=true;p.jumpLock=true;if(character==='peach')p.fly=30}else if(!jump)p.jumpLock=false;
 if(p.fly>0&&jump&&p.vy>-2){p.vy-=.25*dt;p.fly-=dt}p.vy+=.68*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;
 p.x=Math.max(0,Math.min(goal+650,p.x));if(p.y+p.h>=ground){p.y=ground-p.h;p.vy=0;p.on=true;p.jumpUsed=false}else p.on=false;
 blocks.forEach(b=>{if(p.x+p.w>b.x&&p.x<b.x+b.w&&p.y+p.h>b.y&&p.y<b.y+b.h&&p.vy>0&&p.y+p.h-p.vy*dt<=b.y){p.y=b.y-p.h;p.vy=0;p.on=true;p.jumpUsed=false}else if(p.x+p.w>b.x&&p.x<b.x+b.w&&p.y<b.y+b.h&&p.y+p.h>b.y&&p.vy<0&&p.y-p.vy*dt>=b.y+b.h){p.vy=1;if(!b.hit){b.hit=true;score+=100;if(b.power==='leaf')p.power='raccoon';toast(b.power==='leaf'?'¡Super Hoja!':'¡Moneda!');updateHud()}}});
 coins.forEach(c=>{if(!c.taken&&Math.hypot(p.x+17-c.x,p.y+22-c.y)<38){c.taken=true;score+=200;updateHud();burst(c.x,c.y,'#ffd52f')}});
 enemies.forEach(e=>{if(!e.alive)return;e.x+=e.vx*dt;if(e.x<80||e.x>goal+600)e.vx*=-1;if(p.inv<=0&&p.x+p.w>e.x&&p.x<e.x+e.w&&p.y+p.h>e.y&&p.y<e.y+e.h){if(p.vy>1&&p.y+p.h-e.vy*dt<=e.y+8){e.alive=false;p.vy=-8;score+=500;burst(e.x,e.y,'#fff1bb');updateHud()}else damage()}});
 if(p.y>h+100)damage(true);if(p.x>flag.x-20)win();levelTime-=.016*dt;if(levelTime<=0)damage(true);p.inv-=dt;particles.forEach(q=>{q.x+=q.vx*dt;q.y+=q.vy*dt;q.vy+=.12*dt;q.life-=dt});particles=particles.filter(q=>q.life>0)}
function damage(fall){let p=player;if(p.inv>0&&!fall)return;p.inv=120;lives--;updateHud();if(lives<=0){toast('¡Inténtalo de nuevo!');lives=3;reset()}else{p.x=70;p.y=canvas.clientHeight-130;p.vx=0;p.vy=0}}
function win(){running=false;score+=Math.max(0,Math.floor(levelTime))*10;updateHud();$('#overlay').classList.add('active');$('#dialogTitle').textContent='¡Nivel completado!';$('#dialogText').textContent=`${worlds[worldIndex][0]} — ${worlds[worldIndex][2]} derrotado`}
function burst(x,y,c){for(let i=0;i<8;i++)particles.push({x,y,vx:(Math.random()-0.5)*5,vy:-Math.random()*5,c,life:35})}function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('show'),1400)}
function draw(){const w=canvas.clientWidth,h=canvas.clientHeight,ground=h-90,camera=Math.max(0,Math.min(player.x-w*.35,goal+650-w));ctx.clearRect(0,0,w,h);
 let theme=worldIndex;let sky=['#69c8ef','#e8be78','#c5e7f3','#68d2e2','#86cd69','#d8b56e','#a8b9d9','#5d506f','#75bd69','#8b7b70','#8a74bf','#6f7d9a','#7c5b75'][theme];ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
 ctx.fillStyle='rgba(255,255,255,.35)';for(let i=-1;i<8;i++){let x=i*260-camera*.12%260;ctx.beginPath();ctx.arc(x,100,35,0,7);ctx.arc(x+35,85,45,0,7);ctx.arc(x+75,105,30,0,7);ctx.fill()}
 ctx.fillStyle=['#70b94a','#d6a94f','#dfeef0','#3e9aa7','#4f9139','#b68e50','#c8d1e5','#40374e','#397d3b','#4d433f','#6650a3','#555d72','#4f3d55'][theme];ctx.fillRect(-camera*.2,ground,w+camera*.2,h-ground);ctx.fillStyle='#f2dfad';ctx.fillRect(-camera*.35,ground+38,w+camera*.35,h-ground-38);
 ctx.fillStyle='#5f3d2e';for(let i=0;i<12;i++)ctx.fillRect(i*100-camera*.35,ground+55,55,25);
 coins.forEach(c=>{if(c.taken)return;let x=c.x-camera;if(x>-30&&x<w+30){ctx.fillStyle='#ffd52f';ctx.beginPath();ctx.ellipse(x,c.y,9,14,0,0,7);ctx.fill();ctx.strokeStyle='#c68a19';ctx.lineWidth=3;ctx.stroke()}});
 blocks.forEach(b=>{let x=b.x-camera;if(x>-50&&x<w+50){ctx.fillStyle=b.hit?'#9b7e63':'#e8a33a';ctx.fillRect(x,b.y,b.w,b.h);ctx.strokeStyle='#70472b';ctx.lineWidth=4;ctx.strokeRect(x,b.y,b.w,b.h);if(!b.hit){ctx.fillStyle='#fff5c4';ctx.font='bold 28px sans-serif';ctx.fillText(b.power==='leaf'?'♠':'?',x+12,b.y+31)}}});
 enemies.forEach(e=>{if(!e.alive)return;let x=e.x-camera;ctx.save();ctx.translate(x,e.y);ctx.fillStyle=e.type==='para'?'#39a64a':'#8d542f';ctx.beginPath();ctx.ellipse(16,17,17,15,0,0,7);ctx.fill();ctx.fillStyle='#fff';ctx.fillRect(7,10,7,8);ctx.fillRect(19,10,7,8);ctx.fillStyle='#17213b';ctx.fillRect(11,13,3,5);ctx.fillRect(20,13,3,5);ctx.restore()});
 let p=player,x=p.x-camera;if(p.inv<=0||Math.floor(p.inv/8)%2===0){ctx.save();ctx.translate(x,p.y);ctx.scale(p.dir,1);let col={mario:'#ed3b32',luigi:'#4b9d43',peach:'#ed75a9',toad:'#f2efe2'}[character];ctx.fillStyle='#3659a6';ctx.fillRect(-2,28,38,16);ctx.fillStyle=col;ctx.fillRect(2,14,30,18);ctx.fillStyle='#ffc58a';ctx.beginPath();ctx.arc(17,10,13,0,7);ctx.fill();ctx.fillStyle=character==='toad'?'#f2efe2':col;ctx.beginPath();ctx.ellipse(17,4,17,8,0,0,7);ctx.fill();ctx.restore();if(p.power==='raccoon'){ctx.fillStyle='#b47a43';ctx.beginPath();ctx.moveTo(x-8,p.y+24);ctx.quadraticCurveTo(x-30,p.y+5,x-32,p.y+20);ctx.lineTo(x-10,p.y+34);ctx.fill()}}
 particles.forEach(q=>{ctx.fillStyle=q.c;ctx.fillRect(q.x-camera,q.y,5,5)});
 let fx=flag.x-camera;ctx.fillStyle='#aeb8c2';ctx.fillRect(fx,ground-150,10,150);ctx.fillStyle='#ed3b32';ctx.beginPath();ctx.moveTo(fx+10,ground-145);ctx.lineTo(fx+70,ground-125);ctx.lineTo(fx+10,ground-105);ctx.fill();ctx.fillStyle='#664936';ctx.fillRect(fx-10,ground-20,30,20);
}
show('menu');
</script>
