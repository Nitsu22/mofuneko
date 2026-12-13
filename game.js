const canvas=document.getElementById('scene');
const $=id=>document.getElementById(id);
const gl=canvas.getContext('webgl2',{antialias:true,alpha:true});
if(!gl) {
  $('message').textContent='3D表示にはWebGL 2が必要です。ブラウザのハードウェアアクセラレーションを有効にして再読み込みしてください。';
  throw new Error('WebGL 2 unavailable');
}
const renderer=new THREE.WebGLRenderer({canvas,context:gl,antialias:true,alpha:true});
const straightFloor=new THREE.Group();
const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-4,4,3,-3,.1,60);
scene.add(new THREE.HemisphereLight(0xfff8ee,0xe69c83,1.86));
const key=new THREE.DirectionalLight(0xfffaf6,2.3);
key.position.set(-4,6,3);
scene.add(key);
const brush=createBrushField();
const drag=new THREE.Vector3();
function shadow(x,z,rx,rz,opacity,parent=straightFloor){
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{opacity:{value:opacity}},
    vertexShader:`varying vec2 plane;
      void main(){plane=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 plane;
      uniform float opacity;
      void main(){gl_FragColor=vec4(.48,.22,.12,opacity*max(0.,exp(-4.5*dot(plane,plane))-.012));}`
  });
  const plane=new THREE.Mesh(new THREE.PlaneGeometry(rx*2,rz*2),material);
  plane.rotation.x=-Math.PI/2;
  plane.position.set(x,0,z);
  parent.add(plane);
}
scene.add(straightFloor);
shadow(0,-.31,2.4,4.91,.27,straightFloor);
shadow(0,-.668,1.95,3.91,.51,straightFloor);
shadow(0,-1.612,2.033,1.957,.49,straightFloor);
shadow(0,1.06,1.56,1.91,.414,straightFloor);
for(const s of [-1,1]){
  shadow(.318*s,2.508,.528,.931,.822,straightFloor);
  shadow(.511*s,1.943,.568,.97,.613,straightFloor);
  shadow(.661*s,.888,.723,1.581,.55,straightFloor);
  shadow(.818*s,-.918,.756,1.899,.621,straightFloor);
}
// Ground the same tail curve used for the skin instead of drawing a
// long shadow behind the bobtail. Shadow positions are fixed at rest.
const tailShadows=new THREE.Group();
straightFloor.add(tailShadows);
function placeTailShadow(){
  for(const mesh of tailShadows.children){
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
  tailShadows.clear();
  const part=model.hits.find(obj=>obj.name==='tail');
  const {cols,rows}=part.geometry.userData;
  const pos=part.geometry.attributes.position,centre=new THREE.Vector3();
  const count=[7,13,17][cats[current].tail];
  for(let k=0;k<=count;k++){
    const i=Math.round(k*.935*rows/count)*(cols+1);
    centre.fromBufferAttribute(pos,i).lerp(new THREE.Vector3().fromBufferAttribute(pos,i+cols/2),.5).add(model.tail.position);
    shadow(centre.x,centre.z,.466,.527,.42*Math.exp(-3.7*Math.max(0,centre.y-.207)),tailShadows);
  }
}

const reduceMotion=matchMedia('(prefers-reduced-motion:reduce)');
const hint=$('hint'),picker=$('picker'),guide=$('guide');
const score=cats.map(()=>0);
let model,current=-1,unit=1;
let joy=0,squint=0,blinkAt=3.8,lastHit=-10,lastEar=-10,lastTail=-10;
let pointer=null,space=false,keyboardTime=0,lean=0;
const cursor=new THREE.Vector2(),look=new THREE.Vector2();
const caster=new THREE.Raycaster();

const buttons=cats.map(({name},i)=>{
  const button=document.createElement('button');
  button.className='choice';
  button.title=name+'（'+[cats[i].coat,cats[i].sex].filter(Boolean).join('・')+'）';
  button.innerHTML=`<span class="portrait"><span class="crop"><img src="${portraits[cats[i].id]}" draggable="false" alt=""></span></span><span class="name">${name}</span>`;
  button.addEventListener('click',()=>select(i));
  picker.append(button);
  return button;
});
function select(index){
  if(!cats[index]||current===index) return;
  if(model){
    scene.remove(model.cat);
    Object.values(model.maps).forEach(map=>map.dispose());
    model.cat.traverse(obj=>{
      obj.geometry?.dispose();
      obj.material?.dispose();
    });
  }
  current=index;
  const mobile=matchMedia('(pointer:coarse)').matches;
  model=makeRestingCat(cats[index],brush.uniforms,mobile?.53:1);
  placeTailShadow();
  scene.add(model.cat);
  for(let i=0;i<buttons.length;i++)buttons[i].setAttribute('aria-pressed',i===index);
  brush.reset();
  lean=joy=squint=0;
  lastHit=lastEar=lastTail=-10;
  release();
  blinkAt=performance.now()/1000+3.46;
  mode(rotateMode);
}

let yaw=0,elevation=0,rotating=null,rotateMode=true;
let bounds=[],available,midline;
const modeButton=$('mode'),resetButton=$('reset');
function resize(){
  const w=innerWidth,h=innerHeight;
  const top=document.querySelector('header').getBoundingClientRect().bottom;
  const bottom=(hint.offsetHeight?hint:picker).getBoundingClientRect().top;
  available=Math.max(98,bottom-top);
  midline=(top+bottom)/2;
  renderer.setPixelRatio(Math.min(Math.max(1.5,devicePixelRatio),2,Math.sqrt(4100000/(w*h))));
  renderer.setSize(w,h);
  // Collect a sparse set of surface points once per layout or model change.
  model.head.rotation.set(0,0,0,'YXZ');
  model.cat.updateMatrixWorld(true);
  bounds=[];
  for(const part of model.hits){
    const geometry=part.geometry;
    for(let i=0;i<geometry.index.count;i+=12){
      const vertex=geometry.index.getX(i);
      bounds.push(new THREE.Vector3().fromBufferAttribute(geometry.attributes.position,vertex).applyMatrix4(part.matrixWorld));
    }
  }
  orbit(0,0);
  renderCat();
}

// Data URLs still decode asynchronously. Never draw an untextured cat.
function renderCat(){
  if(Object.values(model.maps).every(map=>map.image?.naturalWidth))
    renderer.render(scene,camera);
}

function orbit(dx,dy){
  yaw=(yaw+dx)%(Math.PI*2);
  elevation=THREE.MathUtils.clamp(elevation+dy,-Math.PI/2,Math.PI/2);
  const pitch=elevation+.018*Math.max(0,1-Math.abs(elevation)/.32)**2;
  const s=Math.sin(yaw),c=Math.cos(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
  const w=innerWidth,h=innerHeight;
  let left=Infinity,right=-Infinity,top=-Infinity,bottom=Infinity;
  for(const p of bounds){
    const x=c*p.x+s*p.z;
    const y=cp*p.y-sp*(c*p.z-s*p.x);
    left=Math.min(left,x);right=Math.max(right,x);
    top=Math.max(top,y);bottom=Math.min(bottom,y);
  }
  // Fixed rotation centre. Only the camera frustum may expand to fit.
  const centerX=0;
  const width=2*Math.max(right-centerX,centerX-left)+.54;
  const height=Math.max(top-bottom,3.43)+.48;
  unit=Math.min(w/width,available/height);
  const mid=(bottom+top)*.5+(midline-h/2)/unit;
  camera.left=-w/(2*unit);camera.right=-camera.left;
  camera.top=h/(2*unit);camera.bottom=-camera.top;
  // Move the camera around a stationary cat and floor. Even at the poles
  // the up vector stays orthogonal to the viewing axis.
  const target=new THREE.Vector3(c*centerX+s*sp*mid,cp*mid,s*centerX-c*sp*mid);
  camera.up.set(s*sp,cp,-c*sp);
  camera.position.set(-s*cp,sp,c*cp).multiplyScalar(15).add(target);
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  model.cat.updateMatrixWorld();
  resetButton.hidden=Math.abs(Math.sin(yaw/2))+Math.abs(elevation)<.005;
}
function mode(on){
  rotateMode=on;
  if(on){
    cursor.set(0,0);look.set(0,0);
    brush.reset();
    joy=lean=squint=0;
    lastEar=lastTail=lastHit=-10;
    space=false;
    // Restore the rest pose before measuring the frame, even mid-stroke.
    pose(performance.now()*.001,0);
  }
  modeButton.classList.toggle('petting',!on);
  canvas.classList.toggle('rotate',on);
  pointer=null;
  showHint();
  resize();
}
function showHint(){
  hint.textContent=rotateMode?'ドラッグで回転':score[current]===100?cats[current].name+'はごきげん！':'やさしくなでてね';
  hint.classList.remove('hide');
}
function home(){
  yaw=elevation=0;
  cursor.set(0,0);
  mode(rotateMode);
}
modeButton.onclick=()=>mode(!rotateMode);
resetButton.onclick=home;

$('help').onclick=()=>{space=false;guide.showModal()};
$('dismiss').onclick=()=>guide.close();
guide.addEventListener('click',e=>{
  const rect=guide.getBoundingClientRect();
  if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom) guide.close();
});

function stroke(point,part,dx,dy){
  const t=performance.now()/1000;
  const dist=Math.min(.46,Math.hypot(dx,dy)/unit);
  drag.set(dx,-dy,0).transformDirection(camera.matrixWorld);
  brush.stroke(point,drag,t);
  joy=Math.min(1,joy+.19+dist*1.7);
  lastHit=t;
  if(part==='tail') lastTail=t;
  if(part==='ear'||part==='head'){
    lastEar=t;
    const local=model.head.worldToLocal(point.clone());
    lean=THREE.MathUtils.clamp(local.x,-1,1);
  }
  const before=score[current];
  score[current]=Math.min(100,before+dist*5.1);
  if(before<100 && score[current]===100)showHint();
  if(score[current]<100)hint.classList.add('hide');
}

// A gesture keeps its original meaning until release, even across the silhouette.
function touch(e){
  if(guide.open||!e.isPrimary)return;
  const x=e.clientX,y=e.clientY;
  if(rotating){
    if(rotating.id!==e.pointerId)return;
    const speed=Math.PI/Math.min(470,innerWidth*.64);
    orbit((x-rotating.x)*speed,(y-rotating.y)*.006);
    rotating.x=x;rotating.y=y;
    return;
  }
  let hit;
  if(!rotateMode){
    cursor.set(2*x/innerWidth-1,1-2*y/innerHeight);
    caster.setFromCamera(cursor,camera);
    hit=caster.intersectObjects(model.hits,false)[0];
  }
  canvas.classList.toggle('pet',Boolean(hit));
  if(e.type==='pointerdown'){
    canvas.setPointerCapture(e.pointerId);
    if(!hit||rotateMode||e.button!==0||e.shiftKey){
      rotating={id:e.pointerId,x,y};
      canvas.classList.add('turning');
      pointer=null;
      return;
    }
  }
  if(rotateMode)return;
  const prev=pointer;
  pointer=hit?{x,y,id:e.pointerId}:null;
  if(!hit){brush.end();return;}
  if(e.type==='pointerdown'){
    stroke(hit.point,hit.object.name,0,unit*.032);
  }else if(prev && prev.id===e.pointerId){
    const dx=x-prev.x,dy=y-prev.y;
    if(dx||dy)stroke(hit.point,hit.object.name,dx,dy);
  }
}
function release(){
  brush.end();
  rotating=pointer=null;
  canvas.classList.remove('turning');
}
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointermove',touch);
canvas.addEventListener('pointerdown',touch);
for(const event of ['pointercancel','pointerleave','pointerup','lostpointercapture'])canvas.addEventListener(event,release);
window.addEventListener('keydown',e=>{
  if(guide.open||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.code==='Space' && (!e.target.closest('button')||e.target.closest('.choice'))){
    if(rotateMode)mode(false);
    e.preventDefault();space=true;
    if(!e.repeat)keyboardTime=0;
  }
  if(e.key==='Home'||e.key==='Escape')home();
  if(e.key.startsWith('Arrow')){
    e.preventDefault();
    orbit(e.key==='ArrowRight'?Math.PI/12:e.key==='ArrowLeft'?-Math.PI/12:0,
      e.key==='ArrowDown'?.06:e.key==='ArrowUp'?-.06:0);
  }
  if(/^[1-9]$/.test(e.key)&&!e.repeat)select(Number(e.key)-1);
});
window.addEventListener('keyup',e=>{if(e.code==='Space')space=false});
window.addEventListener('blur',()=>{space=false;release()});
window.addEventListener('resize',resize);

let last=0;
function frame(ms){
  requestAnimationFrame(frame);
  const t=ms*.001,dt=Math.min(.08,t-last);
  if(dt<1/(joy>.01||space||rotating?64:32))return;
  last=t;
  if(space){
    const phase=keyboardTime*4.25;
    const pt=model.head.localToWorld(new THREE.Vector3(.58*Math.sin(phase),.51,.65));
    stroke(pt,'head',unit*Math.cos(phase)*2.46*dt,0);
    keyboardTime+=dt;
  }
  if(t-lastHit>.42)joy=Math.max(0,joy-dt*.95);
  brush.step(t,dt,reduceMotion.matches);
  if(!rotateMode&&!rotating)pose(t,dt);
  renderCat();
}
function pose(t,dt){
  const {head,body,eyes,ears,tail}=model;
  const motion=reduceMotion.matches||rotateMode?0:1;
  const breathe=motion*Math.sin(t*2.46+current);
  body.scale.y=1+.016*breathe;
  body.position.y=.965+.011*breathe;
  const nuzzle=motion*lean*joy*Math.exp(-1.41*(t-lastEar));
  look.lerp(cursor,1-Math.exp(-6*dt));
  head.position.y=cats[current].rise+.012*breathe+motion*joy*(.065+.021*Math.sin(t*5.1));
  head.rotation.x=-.146*joy*motion;
  head.rotation.y=.102*nuzzle;
  head.rotation.z=motion*joy*.038*Math.cos(t*3.55)-.106*nuzzle;
  head.position.x=.052*nuzzle;
  tail.rotation.y=motion*(.009*Math.sin(2.12*t)+.033*Math.sin(8*t)*Math.exp(-2.34*(t-lastTail)));
  const flick=motion*(.064*Math.sin(15*t)*Math.exp(-4*(t-lastEar))+.1*Math.pow(Math.max(0,Math.cos(2.35*t)),38));
  const earTilt=cats[current].earTilt??.014;
  ears[0].rotation.z=earTilt+flick;
  ears[1].rotation.z=-earTilt-.68*flick;
  if(t>blinkAt+.14)blinkAt=t+3.35+Math.random()*3;
  const blink=1-THREE.MathUtils.smoothstep(Math.abs(t-blinkAt),.021,.14);
  // Fast pointer events can fill joy in a single frame. Let the lids catch up.
  squint=THREE.MathUtils.damp(squint,THREE.MathUtils.smoothstep(joy,.09,.7),21,dt);
  const close=Math.max(rotateMode?0:blink,squint);
  eyes.pose(close,look.x*.086*motion,look.y*.09*motion);
}
select(0);
requestAnimationFrame(frame);
