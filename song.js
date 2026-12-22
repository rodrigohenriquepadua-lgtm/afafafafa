// Gera uma trilha instrumental original e mistura a narração gerada pelo Edge TTS.
const fs=require('fs'),path=require('path'),cp=require('child_process');
const {DURATION}=require('./score.js');
const sr=44100,n=Math.ceil(sr*DURATION),buf=Buffer.alloc(44+n*2);
buf.write('RIFF',0);buf.writeUInt32LE(36+n*2,4);buf.write('WAVEfmt ',8);buf.writeUInt32LE(16,16);buf.writeUInt16LE(1,20);buf.writeUInt16LE(1,22);buf.writeUInt32LE(sr,24);buf.writeUInt32LE(sr*2,28);buf.writeUInt16LE(2,32);buf.writeUInt16LE(16,34);buf.write('data',36);buf.writeUInt32LE(n*2,40);
const notes=[261.63,329.63,392,523.25,392,329.63,293.66,349.23];
for(let i=0;i<n;i++){const t=i/sr,beat=t*1.8,idx=Math.floor(beat)%notes.length,f=notes[idx],env=Math.min(1,(beat%1)*8)*Math.exp(-(beat%1)*1.7);let v=(Math.sin(2*Math.PI*f*t)+.35*Math.sin(4*Math.PI*f*t))*env*.11;v+=Math.sin(2*Math.PI*65*t)*.018;buf.writeInt16LE(Math.max(-32767,Math.min(32767,Math.round(v*32767))),44+i*2);}
fs.mkdirSync('out',{recursive:true});fs.writeFileSync('out/music-base.wav',buf);
const r=cp.spawnSync('ffmpeg',['-y','-i','out/music-base.wav','-i','narracao.mp3','-filter_complex','[0:a]volume=0.55[m];[1:a]adelay=500|500,volume=1.15[v];[m][v]amix=inputs=2:duration=first:dropout_transition=2,afade=t=out:st=28:d=2[out]','-map','[out]','-ar','44100','-ac','2','out/music.wav'],{stdio:'inherit'});
if(r.status!==0)process.exit(r.status||1);
console.log('Trilha e narração sincronizadas em out/music.wav');