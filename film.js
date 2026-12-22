(() => {
  const { DURATION, subtitles } = SCORE;
  const W = 1080, H = 1920;
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const ease=v=>{v=clamp(v);return v*v*(3-2*v)};
  function path(ctx, pts, fill, stroke='#493b36', lw=8) {
    ctx.beginPath(); ctx.moveTo(...pts[0]); for(let i=1;i<pts.length;i++)ctx.lineTo(...pts[i]); ctx.closePath();
    ctx.fillStyle=fill;ctx.fill();ctx.lineWidth=lw;ctx.strokeStyle=stroke;ctx.lineJoin='round';ctx.stroke();
  }
  function cloud(ctx,x,y,s,t){ctx.save();ctx.translate(x+Math.sin(t*.25+x)*12,y);ctx.scale(s,s);ctx.fillStyle='#fff8e9';ctx.beginPath();ctx.arc(-55,8,48,0,Math.PI*2);ctx.arc(0,-12,62,0,Math.PI*2);ctx.arc(58,12,42,0,Math.PI*2);ctx.fill();ctx.restore();}
  function sheep(ctx,x,y,s,t){ctx.save();ctx.translate(x,y+Math.sin(t*2+x)*5);ctx.scale(s,s);ctx.fillStyle='#fff8e9';ctx.strokeStyle='#65534a';ctx.lineWidth=7;for(const [a,b,r] of [[-45,0,43],[-5,-25,48],[42,-4,42],[4,20,45]]){ctx.beginPath();ctx.arc(a,b,r,0,Math.PI*2);ctx.fill();ctx.stroke();}ctx.fillStyle='#bd8261';ctx.beginPath();ctx.ellipse(78,4,29,37,.1,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#302a2b';ctx.beginPath();ctx.arc(88,-4,5,0,7);ctx.fill();ctx.restore();}
  function david(ctx,x,y,s,t,pose='harp'){
    ctx.save();ctx.translate(x,y+Math.sin(t*3)*7);ctx.scale(s,s);
    // legs and tunic
    path(ctx,[[-68,190],[-12,190],[-18,350],[-78,350]],'#9a5a3d');
    path(ctx,[[10,190],[65,190],[92,350],[35,350]],'#9a5a3d');
    path(ctx,[[-92,5],[-58,-18],[58,-18],[96,12],[116,205],[0,245],[-116,205]],'#3e78a0');
    ctx.strokeStyle='#e6bb72';ctx.lineWidth=12;ctx.beginPath();ctx.moveTo(0,15);ctx.lineTo(0,215);ctx.stroke();
    // arms
    ctx.strokeStyle='#bd805e';ctx.lineWidth=31;ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(-83,48);ctx.quadraticCurveTo(-145,95,-92,150);ctx.stroke();
    ctx.beginPath();ctx.moveTo(83,48);ctx.quadraticCurveTo(135,90,80,145);ctx.stroke();
    // neck/head
    ctx.fillStyle='#bd805e';ctx.fillRect(-27,-70,54,70);
    ctx.beginPath();ctx.ellipse(0,-145,93,112,0,0,Math.PI*2);ctx.fill();ctx.lineWidth=8;ctx.strokeStyle='#49352f';ctx.stroke();
    ctx.fillStyle='#33282a';ctx.beginPath();ctx.arc(-10,-205,91,Math.PI,Math.PI*2);ctx.quadraticCurveTo(100,-175,70,-115);ctx.quadraticCurveTo(40,-180,0,-170);ctx.quadraticCurveTo(-48,-164,-83,-120);ctx.closePath();ctx.fill();
    ctx.fillStyle='#2d2525';ctx.beginPath();ctx.arc(-33,-145,6,0,7);ctx.arc(33,-145,6,0,7);ctx.fill();
    ctx.strokeStyle='#75473e';ctx.lineWidth=5;ctx.beginPath();ctx.arc(0,-115,18,.2,Math.PI-.2);ctx.stroke();
    if(pose==='harp'){
      ctx.save();ctx.translate(112,40);ctx.strokeStyle='#e9bd68';ctx.lineWidth=17;ctx.beginPath();ctx.moveTo(0,185);ctx.quadraticCurveTo(-35,45,10,-8);ctx.quadraticCurveTo(115,-55,145,35);ctx.quadraticCurveTo(155,105,58,150);ctx.stroke();
      ctx.strokeStyle='#fff0c6';ctx.lineWidth=4;for(let i=0;i<6;i++){ctx.beginPath();ctx.moveTo(12+i*18,5);ctx.lineTo(55+i*12,155-i*10);ctx.stroke();}ctx.restore();
    }
    ctx.restore();
  }
  function scene(ctx,t){
    const chapter=t<6?'pasture':t<12?'music':t<19?'courage':t<25?'calling':'king';
    const dusk=chapter==='king';
    const sky=dusk?'#e88b68':'#79c5e9';
    const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,sky);g.addColorStop(.68,'#d8e8bd');g.addColorStop(1,'#6fae59');
    ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    cloud(ctx,210,260,1.1,t);cloud(ctx,770,390,.8,t);
    ctx.fillStyle='#547d59';ctx.beginPath();ctx.moveTo(0,1050);ctx.quadraticCurveTo(300,820,600,1030);ctx.quadraticCurveTo(850,830,1080,1000);ctx.lineTo(1080,1920);ctx.lineTo(0,1920);ctx.fill();
    ctx.fillStyle='#8dc76a';ctx.beginPath();ctx.moveTo(0,1180);ctx.quadraticCurveTo(450,930,1080,1160);ctx.lineTo(1080,1920);ctx.lineTo(0,1920);ctx.fill();
    for(let i=0;i<7;i++){sheep(ctx,110+i*145,1190+(i%2)*180,.55+(i%3)*.08,t);}
    const appear=ease((t-.4)/1.2);
    if(chapter==='pasture'||chapter==='music')david(ctx,540,1030,1.15*appear,t,'harp');
    else if(chapter==='courage'){david(ctx,540,1020,1.12,t,'stand');ctx.fillStyle='rgba(39,47,62,.18)';ctx.beginPath();ctx.ellipse(540,850,350,620,0,0,7);ctx.fill();}
    else {david(ctx,540,1010,1.12,t,'stand');}
    if(chapter==='calling'||chapter==='king'){
      ctx.save();ctx.globalAlpha=ease((t-18)/2);ctx.strokeStyle='#f8d77b';ctx.lineWidth=18;ctx.beginPath();ctx.arc(540,830,190,Math.PI*1.1,Math.PI*1.9);ctx.stroke();ctx.restore();
    }
    if(chapter==='king'){
      ctx.save();ctx.translate(540,805);ctx.fillStyle='#f5c84c';ctx.strokeStyle='#714a2c';ctx.lineWidth=9;ctx.beginPath();ctx.moveTo(-90,0);ctx.lineTo(-75,-95);ctx.lineTo(-20,-45);ctx.lineTo(0,-135);ctx.lineTo(28,-45);ctx.lineTo(85,-95);ctx.lineTo(95,0);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
    }
    // cinematic vignette and title treatment
    const v=ctx.createRadialGradient(540,900,380,540,900,1100);v.addColorStop(0,'rgba(20,30,35,0)');v.addColorStop(1,'rgba(20,30,35,.42)');ctx.fillStyle=v;ctx.fillRect(0,0,W,H);
    const title=chapter==='pasture'?'UM JOVEM PASTOR':chapter==='music'?'UMA HARPA, UMA CANÇÃO':chapter==='courage'?'CORAGEM E FÉ':chapter==='calling'?'ESCOLHIDO PARA UMA MISSÃO':'O MENINO QUE SERIA REI';
    ctx.textAlign='center';ctx.font='900 54px Arial';ctx.fillStyle='#fff8e8';ctx.shadowColor='#26333a';ctx.shadowBlur=12;ctx.fillText(title,540,300);ctx.shadowBlur=0;
    // subtitle cards, deterministic and in sync with the timeline
    const sub=subtitles.find(s=>t>=s.t&&t<s.end);if(sub){ctx.fillStyle='rgba(29,43,48,.78)';ctx.beginPath();ctx.roundRect(75,1510,930,150,32);ctx.fill();ctx.font='bold 42px Arial';ctx.fillStyle='#fff';ctx.textAlign='center';ctx.fillText(sub.text,540,1600,{});
    }
  }
  Studio.film({fadeOut:1.1,draw(ctx,t){scene(ctx,t);}});
})();