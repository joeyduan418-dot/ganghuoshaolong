let ac,out,music,noise,muted=false,beat=0,fade=false
function audio(){
 if(ac){ac.resume();return}
 ac=new AudioContext()
 out=ac.createGain();out.gain.value=.65;out.connect(ac.destination)
 music=ac.createGain();music.connect(out)
 noise=ac.createBuffer(1,ac.sampleRate*3,ac.sampleRate)
 let data=noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
 let echo=ac.createConvolver(),imp=ac.createBuffer(2,ac.sampleRate*4,ac.sampleRate)
 for(let ch=0;ch<2;ch++){let a=imp.getChannelData(ch);for(let i=0;i<a.length;i++)a[i]=(Math.random()*2-1)*(1-i/a.length)**4}
 echo.buffer=imp;music.connect(echo);echo.connect(out)
 let at=ac.currentTime+.03
 setInterval(()=>{
 if(at<ac.currentTime)at=ac.currentTime+.02
 while(at<ac.currentTime+.18){
 let i=beat%32,b=[73.42,55,65.41,49][Math.floor(i/8)],m=[293.66,0,330,392,440,0,392,0,220,0,293.66,0,330,0,0,0,392,0,440,523.25,587.33,0,440,392,330,0,293.66,220,293.66,0,0,0][i]
 if(!fade){
 if(i%8===0)for(let r of [1,1.5,2,3,3.006,4])tone(b*r,10,.105/Math.sqrt(r),1.4,music,at)
 if(m){tone(m,3,.065,.012,music,at);tone(m*2.003,2,.025,.01,music,at);tone(m*.5,4,.065,.55,music,at)}
 if(i%8===0||scene===4&&i%2===0||scene===3&&i%4===0)tone(115,1.25,.22,.012,music,at,42)
 if(i===0||i===16)for(let k of [1,2.03,2.79,4.13])tone(146.83*k,6,.065/k,.01,music,at)
 }
 beat++;at+=scene===4?.49:.82
 }
 },75)
}
function tone(f,d,v,a=.01,target=out,t=ac.currentTime,end=f,n=false){
 let src=n?ac.createBufferSource():ac.createOscillator(),g=ac.createGain()
 if(n){src.buffer=noise;let filter=ac.createBiquadFilter();filter.type="bandpass";filter.frequency.value=f;src.connect(filter);filter.connect(g)}
 else{src.frequency.setValueAtTime(f,t);src.frequency.exponentialRampToValueAtTime(end,t+d*.55);src.connect(g)}
 g.gain.setValueAtTime(.00001,t);g.gain.linearRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(.00001,t+d);g.connect(target);src.start(t);src.stop(t+d)
}
function fx(k){
 if(!ac)return
 let rustle=(f,d,v)=>tone(f,d,v,.06,out,ac.currentTime,f,true)
 if(k===0){[220,440,663,891].forEach((f,i)=>tone(f,4,.14/(i+1)))}
 if(k===1){rustle(1700,.6,.18);tone(380,.17,.08)}
 if(k===2){tone(420+Math.min(2,Math.floor(p))*95,.28,.21);rustle(3200,.35,.18)}
 if(k===3){if(p<1){tone(158,1,.14,.03,out,ac.currentTime,70);rustle(440,1,.19)}else tone(135,.65,.25,.01,out,ac.currentTime,48)}
 if(k===4){rustle(2600,.83,.28);for(let i=0;i<15;i++)tone(600+Math.random()*3600,.08,.035,.002,out,ac.currentTime+Math.random()*.4,260,true)}
 if(k===5){rustle(820,.23,.043);tone(460,.18,.026,.01,out,ac.currentTime,760)}
}
function hush(on){
 fade=on;if(ac)music.gain.setTargetAtTime(on?0:1,ac.currentTime,on?1.65:.25)
}
