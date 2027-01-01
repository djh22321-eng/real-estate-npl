// Send bounded mono PCM segments with a 200 ms pre-roll and silence endpoint.
class Segments extends AudioWorkletProcessor {
 constructor(){super();this.pre=[];this.frames=[];this.silent=0;this.n=0}
 process(inputs,outputs){
  const a=inputs[0]?.[0];if(!a)return true
  const b=new Float32Array(a)
  let sum=0;for(const v of b)sum+=v*v
  const voiced=sum/b.length>.00018
  if(!this.frames.length&&!voiced){this.pre.push(b);if(this.pre.length>sampleRate*.2/b.length)this.pre.shift();return true}
  if(!this.frames.length){this.frames=this.pre;this.pre=[]}
  this.frames.push(b);this.n+=b.length;this.silent=voiced?0:this.silent+b.length
  if(this.n>=sampleRate*5||this.silent>=sampleRate*.48){
   if(this.n-this.silent>=sampleRate*.14)this.flush()
   this.frames=[];this.n=this.silent=0
  }
  return true
 }
 flush(){
  const n=this.frames.reduce((s,f)=>s+f.length,0)
  const buf=new ArrayBuffer(44+n*2),v=new DataView(buf)
  const tag=(i,s)=>{for(const c of s)v.setUint8(i++,c.charCodeAt())}
  tag(0,'RIFF');v.setUint32(4,36+n*2,true);tag(8,'WAVEfmt ');v.setUint32(16,16,true)
  v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sampleRate,true);v.setUint32(28,2*sampleRate,true)
  v.setUint16(32,2,true);v.setUint16(34,16,true);tag(36,'data');v.setUint32(40,n*2,true)
  let p=44;for(const f of this.frames)for(const x of f){v.setInt16(p,Math.min(1,Math.max(-1,x))*32767,true);p+=2}
  this.port.postMessage(buf,[buf])
 }
}
registerProcessor('llano-vad',Segments)
