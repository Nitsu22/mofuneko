// One small spring grid in the same world space as the stroke ray. RGB
// carries comb direction, alpha carries compression. Sliding strokes leave
// independent, overlapping impressions that follow the cat through a turn.
function createBrushField(){
  const nx=32,ny=32,nz=64,scale=8,count=nx*ny*nz;
  const radius=7,origin=new THREE.Vector3(nx/2,2,nz/2);
  const rest=128,bytes=new Uint8Array(count*4).fill(rest);
  const texture=new THREE.Data3DTexture(bytes,nx,ny,nz);
  texture.magFilter=texture.minFilter=THREE.LinearFilter;
  texture.needsUpdate=true;
  const position=new Float32Array(bytes.length),velocity=new Float32Array(bytes.length);
  const target=new Float32Array(bytes.length),until=new Float64Array(count);
  const active=[],lastPoint=new THREE.Vector3(),q=new THREE.Vector3();
  const uniforms={
    brushField:{value:texture},brushing:{value:false},
    fieldScale:{value:new THREE.Vector3(scale/nx,scale/ny,scale/nz)},
    fieldOrigin:{value:new THREE.Vector3(origin.x/nx,origin.y/ny,origin.z/nz)}
  };
  let lastTime=-1;
  function stamp(p,dir,time){
    const x0=p.x*scale+origin.x-.5,y0=p.y*scale+origin.y-.5,z0=p.z*scale+origin.z-.5;
    const x1=Math.min(nx-1,Math.floor(x0+radius)),y1=Math.min(ny-1,Math.floor(y0+radius)),z1=Math.min(nz-1,Math.floor(z0+radius));
    for(let z=Math.max(0,Math.ceil(z0-radius));z<=z1;z++){
      for(let y=Math.max(0,Math.ceil(y0-radius));y<=y1;y++){
        for(let x=Math.max(0,Math.ceil(x0-radius));x<=x1;x++){
          const dx=x-x0,dy=y-y0,dz=z-z0;
          const r=1-(dx*dx+dy*dy+dz*dz)/(radius*radius);
          if(r<=0)continue;
          const cell=(z*ny+y)*nx+x,i=4*cell,weight=r*r*r;
          if(until[cell]>time&&target[i+3]>weight)continue;
          if(!until[cell])active.push(cell);
          until[cell]=time+.09;
          // The coat spreads to either side of the finger as it bends.
          target[i]=weight*(dir.x*.78+dx*.172);
          target[i+1]=weight*(dir.y*.78+dy*.172);
          target[i+2]=weight*(dir.z*.78+dz*.172);
          target[i+3]=weight;
        }
      }
    }
  }
  function stroke(point,direction,time){
    const distance=point.distanceTo(lastPoint);
    const steps=time-lastTime<.12&&distance<1.1?Math.ceil(distance*scale):1;
    for(let i=1;i<steps;i++)stamp(q.lerpVectors(lastPoint,point,i/steps),direction,time);
    stamp(point,direction,time);
    lastPoint.copy(point);
    lastTime=time;
  }
  function end(){lastTime=-1;}
  function reset(){
    for(const cell of active){
      until[cell]=0;
      const start=cell*4;
      bytes.fill(rest,start,start+4);
      position.fill(0,start,start+4);
      velocity.fill(0,start,start+4);
    }
    active.length=0;
    end();
    uniforms.brushing.value=false;
  }
  function step(now,dt,reduceMotion){
    if(!active.length)return;
    const steps=Math.max(1,Math.ceil(dt*120)),h=dt/steps;
    for(let k=active.length-1;k>=0;k--){
      const cell=active[k],age=now-until[cell];
      const settle=age>(reduceMotion?.36:.94);
      for(let d=0;d<4;d++){
        const i=cell*4+d;
        let x=position[i],v=velocity[i];
        // Faster plush undercoat, slower overlying hairs. Critical damping
        // suppresses the rebound when the user requests reduced motion.
        const speed=reduceMotion?28:d===3?23:13;
        const loss=reduceMotion?2:1.1;
        const goal=age<=0?target[i]:0;
        for(let j=0;j<steps;j++){
          v+=h*speed*(speed*(goal-x)-loss*v);
          x+=h*v;
        }
        position[i]=settle?0:x;
        velocity[i]=settle?0:v;
        bytes[i]=rest+Math.round(Math.max(-127,Math.min(127,position[i]*(reduceMotion?67:103))));
      }
      if(settle){
        until[cell]=0;
        active[k]=active[active.length-1];
        active.pop();
      }
    }
    uniforms.brushing.value=active.length>0;
    if(active.length)texture.needsUpdate=true;
  }
  return {uniforms,stroke,step,end,reset};
}
