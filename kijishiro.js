// All cats rest along +Z. Positive Y is up, and the floor is at Y=0.
function makeRestingCat(spec,uniforms,density,maps=catMaps(spec)) {
  const {PI,sin,cos,sqrt,abs,pow,min,max,exp,hypot}=Math;
  const TAU=PI*2, V=THREE.Vector3, clamp=x=>min(1,max(0,x));
  const soft=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)};
  const bell=(x,y=0)=>exp(-x*x-y*y);
  const group=(parent,x,y,z)=>{
    const g=new THREE.Group(); g.position.set(x,y,z);parent.add(g);return g;
  };
  let seed=1122;
  const random=()=>(seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
  const cat=new THREE.Group(), hits=[], head=group(cat,0,spec.rise,1.90);
  head.scale.set(spec.skull,spec.faceHeight??.747,.994);
  cat.name=spec.name;
  head.name='headPivot';
  const body=group(cat,0,.965,0);

  // Catmull-Rom sections for the skull, spine and limbs.
  function section(rows,f){
    const i=min(rows.length-2,Math.floor(f)), t=f-i;
    const left=rows[max(0,i-1)],right=rows[min(i+2,rows.length-1)];
    return rows[i].map((b,j)=>{
      const a=left[j],c=rows[i+1][j],d=right[j];
      return b+.5*t*((c-a)+t*((2*a-5*b+4*c-d)+t*(3*(b-c)+d-a)));
    });
  }
  // Horizontal rings, bottom to top. The jaw sits well forward of the
  // braincase. Each ring defines y, half width, side, nape, cheek plane,
  // midline and the breadth of the nasal bridge or muzzle.
  const skull=[
    [-.861,0,.63,.63,.63,.63,.4],
    [-.848,.188,.54,.313,.702,.739,.428],
    [-.812,.343,.401,-.121,.757,.816,.439],
    [-.758,.499,.252,-.283,.806,.887,.447],
    [-.701,.616,.156,-.412,.817,.928,.47],
    [-.636,.713,.081,-.532,.819,.973,.467],
    [-.557,.813,.034,-.618,.831,.996,.445],
    [-.49,.886,.002,-.694,.822,1.007,.354],
    [-.422,.923,-.016,-.77,.82,1.033,.261],
    [-.357,.956,-.025,-.816,.827,1.036,.231],
    [-.27,.989,-.03,-.871,.841,1.017,.241],
    [-.151,1.011,-.031,-.917,.843,.971,.226],
    [-.032,1.013,-.028,-.952,.84,.927,.222],
    [.091,.992,-.02,-.965,.832,.892,.224],
    [.208,.957,-.02,-.952,.826,.87,.272],
    [.326,.925,-.023,-.908,.839,.837,.328],
    [.45,.896,-.031,-.848,.813,.784,.375],
    [.58,.845,-.045,-.801,.732,.733,.364],
    [.706,.749,-.067,-.708,.609,.609,.362],
    [.818,.614,-.077,-.582,.441,.441,.369],
    [.89,.439,-.079,-.416,.278,.278,.37],
    [.93,.259,-.081,-.253,.119,.119,.379],
    [.945,0,-.082,-.082,-.082,-.082,.38]
  ];
  // Taper the lower jaw below the eye sockets without distorting the lids.
  if(spec.jaw)for(const ring of skull){
    ring[1]*=1-spec.jaw*soft(-.12,-.68,ring[0]);
    ring[5]-=spec.jaw*.46*soft(-.13,-.36,ring[0])*soft(-.82,-.63,ring[0]);
  }
  // Shape the chin below the whisker pads independently of the temples.
  // Move entire lower sections forward so the underside stays closed.
  if(spec.chin!==undefined)for(const ring of skull){
    const y=ring[0];
    const chin=(spec.chinFullness??0)*soft(-.54,-.83,y);
    ring[1]*=1+.045*soft(.08,.52,y)-.022*bell((y+.19)/.185);
    ring[1]*=1+chin;
    for(let i=2;i<=5;i++)ring[i]+=.48*chin;
    ring[0]+=spec.chin*soft(-.47,-.88,y);
    ring[5]+=.04*bell((y+.44)/.096);
  }
  // Blend the cheek into the temples over a broad arc. The forward
  // volume starts lower, clear of the eyelids and the nose bridge.
  const cheekFullness=y=>spec.cheek*soft(.14,-.4,y)*soft(-.79,-.45,y);
  if(spec.cheek)for(const ring of skull)ring[1]+=cheekFullness(ring[0]);
  function skullAt(y){
    let i=0;
    while(i<skull.length-2 && skull[i+1][0]<y)i++;
    return section(skull,i+clamp((y-skull[i][0])/(skull[i+1][0]-skull[i][0])));
  }
  function depth(x,y,row=skullAt(y)){
    const [,width,side,,face,mid,spread]=row;
    const a=abs(x),c=sqrt(max(0,1-(x/max(.00001,width))**2));
    const socket=bell((a-.47)/.306,(y-.084-.14*(a-.42))/.214);
    const brow=bell((a-.414)/.27,(y-.287)/.124);
    const cheek=bell((a-.58)/.261,(y+.175)/.234);
    // Broad paired whisker pads carry the upper lip just below the nose.
    // The nasal leather has a rounded top and curves under to meet them.
    const pad=bell((a-.21)/.191,(y+.546)/.127);
    const nose=bell(x/.151,(y+.396)/.082);
    const lip=bell(x/.056,(y+.599)/.084);
    // Round the paired pads above the mouth and recess the lip just
    // enough for the lower jaw to read separately in profile.
    const muzzle=spec.chinFullness ? .021*pad-.012*bell((a-.13)/.23,(y+.666)/.043) : 0;
    const sculpt=(mid-face)*bell(x/spread)-.159*socket+.074*bell((a-.414)/.192,(y-.095)/.152)+.037*brow+.063*cheek+muzzle
      +.085*pad+.023*nose-.015*lip-.016*bell((a-.113)/.037,(y+.437)/.031)
      -.01*bell((a-.159)/.217,(y+.699-.078*a)/.037);
    const fullness=spec.cheek?cheekFullness(y)*.86*bell((a-.49)/.36)*soft(.11,.33,a)*soft(-.06,-.25,y):0;
    return side+(face-side)*c+(sculpt+fullness)*soft(.02,.453,c);
  }
  function headPoint(u,v){
    const t=.5-.5*cos(PI*v);
    const y=-.861+1.806*t+(spec.chin??0)*soft(.218,0,t),row=skullAt(y);
    const [,width,side,back]=row, x=width*sin(TAU*u),c=cos(TAU*u);
    // The crown slopes down to the scruff. The chin has a soft underside.
    const z=c>0?depth(x,y,row):side+(side-back)*c;
    const round=.107*soft(.47,.96,y)-.327*soft(.07,-.92,z)*soft(-.47,.46,y);
    return new V(x,y+round+(spec.crown??0)*soft(.51,.95,y),z);
  }
  // Broad, cupped ear base with a folded outer rim and a forward facing tip.
  const pinna=[
    [-.047,0,-.091,0],[-.036,.228,-.044,.21],[-.018,.326,.031,.314],
    [.004,.38,.045,.317],[.026,.413,.068,.298],[.065,.399,.09,.251],
    [.102,.357,.121,.203],[.155,.294,.143,.153],[.215,.22,.162,.11],
    [.265,.14,.187,.079],[.31,0,.202,0]
  ];
  function earPoint(u,h){
    const c=cos(TAU*u),s=sin(TAU*u);
    if(spec.earYaw){
      // Wide, nearly vertical outer edge. The inside sweeps into the
      // forehead. A folded lip surrounds the shallow bowl of each ear.
      const [cx,rx,cz,rz]=section(pinna,h*(pinna.length-1));
      // Round off the last few millimetres instead of finishing in a spike.
      const tip=soft(.848,1,h);
      const height=h+(1-h)*tip*tip;
      const radius=rx*(1+.03*tip);
      const rim=bell((abs(s)-.82)/.137)*max(0,c);
      const recess=soft(.19,.98,c)*soft(.13,.46,h)*soft(1,.57,h);
      return new V(cx+radius*s,1.369*height-.121+.096*c*rx*(1-tip),
        cz+rz*c+.158*rim*rx*(1-tip)-.191*recess);
    }
    const r=pow(1-h,.521)*(1-.12*h)*soft(0,.322,h);
    const rim=.047*bell((abs(s)-.846)/.135)*max(0,c);
    const bowl=.289*soft(.05,.994,c)*sin(h*PI);
    return new V((.447*s-.044*c)*r+.345*h,1.369*h-.121+.048*c*r,
      (.51*c+.067*s+rim)*r+.347*h-.092-bowl);
  }
  // Control points measured in the floor frame. The hook is a short
  // off-centre fold at the sacrum, not the tip of a full-length spiral.
  const chi=spec.tail===0;
  const curve=chi ? [
    [.113,.982,-2.697],[.274,.661,-2.942],[.589,.263,-2.811],
    [.834,.237,-2.645],[1.037,.388,-2.472],[1.178,.408,-2.339],
    [1.275,.289,-2.173],[1.294,.166,-1.969]
  ] : [
    [0,1.01,-2.841],[.03,.662,-3.073],[.241,.327,-3.013],
    [.633,.224,-2.835],[.997,.222,-2.55],[1.268,.219,-2.175],
    [1.37,.216,-1.735],[1.381,.213,-1.268],[1.346,.202,-.899]
  ];
  if(spec.tail===2)curve.push([1.266,.189,-.429],[1.196,.181,.144],
    [1.128,.169,.684]);
  // Keep the tail close to narrower flanks and rooted in the longer rump.
  if(spec.tailWidth)for(const point of curve){
    point[0]*=spec.tailWidth;
    point[1]*=spec.tailWidth;
    point[2]*=1+(spec.length-1)*soft(-1,-2.9,point[2]);
  }
  const tailPath=new THREE.CatmullRomCurve3(curve.map(p=>new V(...p)));
  const tail=group(cat,...tailPath.points[0].toArray());
  function tailPoint(u,v){
    const f=min(1,v/.936),theta=max(0,(v-.936)/.064)*PI/2;
    const a=tailPath.getPointAt(f),dir=tailPath.getTangentAt(f);
    const side=new V(-dir.z,0,dir.x).normalize(),up=side.clone().cross(dir);
    const r=(spec.tailWidth??1)*soft(0,.061,f)*(chi ? .237-.061*soft(.56,1,f) :
        .233-.052*f+.015*sin(PI*f)-(spec.tail===2?.024*soft(.61,1,f):0));
    a.addScaledVector(side,r*sin(TAU*u)*cos(theta))
      .addScaledVector(up,r*cos(TAU*u)*cos(theta)).addScaledVector(dir,r*sin(theta));
    a.y=max(.012,a.y);
    return a.sub(tail.position);
  }
  // z, half width, belly and spine. The nape climbs into the back of
  // the skull while the brisket curves forward over the forelegs.
  const trunk=[
    [-3.035,0,.78,.78],[-2.98,.434,.312,1.217],[-2.786,.789,.107,1.594],
    [-2.461,1.021,-.028,1.93],[-2.038,1.192,-.058,2.158],
    [-1.599,1.252,-.061,2.327],[-1.154,1.262,-.059,2.417],
    [-.784,1.219,-.079,2.438],[-.405,1.17,-.06,2.399],
    [-.068,1.123,-.039,2.346],[.297,1.079,-.043,2.257],
    [.66,1.053,-.035,2.171],[.892,1.035,-.003,2.251],
    [1.086,1.011,.049,2.449],[1.314,.971,.1,2.675],
    [1.557,.885,.177,2.799],[1.762,.819,.241,2.794],
    [1.949,.743,.294,2.377],[2.132,.626,.344,1.993],
    [2.27,.416,.515,1.56],[2.315,.227,.748,1.335],[2.335,0,1.033,1.033]
  ];
  for(const ring of trunk){
    const [z]=ring;
    ring[3]+=(spec.hip-2.44)*soft(1.32,.34,z)*soft(-3.03,-1.758,z);
    if(spec.limb)ring[3]-=(1-spec.limb)*(.49*soft(.31,.85,z)*soft(1.78,1.05,z)+.79*bell((z+2.47)/.48));
    if(z<0)ring[0]*=spec.length;
  }
  // Flexed stifle in front of the hip, armpit behind the shoulder.
  function folds(z,h){
    const thigh=bell((z+1.526+.884*h)/1.035,(h+.211)/.591);
    const knee=bell((z+.526+.848*h+.738*h*h)/.123,(h+.182)/.606);
    const shoulder=bell((z-.783-.386*h)/.487,(h+.287)/.61);
    const elbow=bell((z-.098-.328*h-.356*h*h)/.117,(h+.403)/.519);
    return {thigh,knee,shoulder,elbow};
  }
  function torsoPoint(u,v){
    const [z,rx,bottom,top]=section(trunk,v*(trunk.length-1));
    const h=cos(TAU*u),s=-sin(TAU*u);
    const {thigh,knee,shoulder,elbow}=folds(z,h);
    const shoulderBlade=bell((z-.475)/.441,(abs(s)-.531)/.261)*max(0,h);
    const rump=soft(.119,-.894,z)*soft(-2.868,-1.992,z);
    const flank=soft(.467,-.213,z)*soft(-2.921,-2.377,z);
    const chest=soft(-.12,.431,z)*soft(1.787,1.316,z);
    const lower=soft(.03,-.844,h);
    const haunch=bell((z+1.585)/.582,(h+.746)/.325);
    const y=bottom+(top-bottom)*(.5+h*.5)+.049*shoulderBlade-.104*thigh+.069*haunch
      -lower*(.088*flank+.042*rump+.094*chest);
    const width=1+.116*thigh-.052*knee+.102*shoulder-.057*elbow;
    const breadth=(1-h*.086)*(1+lower*(.103*rump+.073*flank+.138*chest));
    const flankX=rx*s*width*breadth*(1-.042*haunch)*spec.width;
    // Room for the folded metatarsals underneath the haunch.
    const hock=bell((abs(flankX)-.725)/.318,(z+1.723)/.796);
    const base=.014+.177*hock+.018*soft(.11,1.11,z);
    return new V(flankX,max(base,y)-body.position.y,z);
  }
  // Each leg has its own path from the elbow or hock to the pads.
  // z, lateral centre, height, horizontal and vertical radii.
  const foreleg=[
    [.251,.667,.336,0,0],[.349,.72,.321,.203,.277],
    [.561,.811,.321,.321,.371],[.817,.814,.318,.362,.381],
    [1.068,.753,.307,.367,.367],[1.38,.648,.292,.379,.331],
    [1.68,.553,.275,.359,.299],[1.988,.456,.254,.345,.276],
    [2.158,.396,.246,.339,.273],[2.415,.36,.231,.33,.26],
    [2.63,.335,.223,.332,.24],[2.824,.325,.215,.332,.221],
    [2.956,.321,.19,.303,.196],[3.047,.32,.167,.22,.144],[3.086,.32,.148,0,0]
  ];
  for(const ring of foreleg)ring[0]+=(spec.reach-3.086)*soft(1.74,3,ring[0]);
  const hindleg=[
    [-2.762,.579,.327,0,0],[-2.656,.654,.289,.184,.236],
    [-2.477,.726,.271,.273,.285],[-2.122,.761,.251,.297,.296],
    [-1.853,.745,.239,.3,.27],[-1.598,.711,.211,.311,.237],
    [-1.397,.664,.19,.307,.203],[-1.246,.65,.167,.251,.159],
    [-1.156,.64,.15,.149,.128],[-1.102,.637,.149,0,0]
  ];
  if(spec.limb){
    // Scale the limb sections about the floor, preserving paw contact.
    for(const ring of [...foreleg,...hindleg]){
      ring[1]*=spec.limb;
      ring[2]*=spec.limb;
      ring[3]*=spec.limb;
      ring[4]*=spec.limb;
    }
  }
  // Four separate digit lobes, flexor pads and a central metacarpal pad.
  function pawRelief(dx,z,front) {
    const a=abs(dx)/(spec.limb??1), b=z-(front?spec.reach-.505:-1.662);
    return .049*bell(a/.158,b/.127)+.044*bell((a-.074)/.063,(b-.25)/.106)
      +.039*bell((a-.2)/.061,(b-.175)/.096);
  }
  function legPoint(rings,side){
    const front=rings===foreleg;
    return (u,v)=>{
      const [z,x,y,rx,ry]=section(rings,v*(rings.length-1));
      const c=cos(u*TAU),dx=-sin(u*TAU)*rx,t=abs(dx);
      const tip=soft(-.53,-.093,z-(front?spec.reach:-1.102));
      const digit=t/(spec.limb??1);
      const toe=(bell(digit/.021)+bell((digit-.153)/.019))*tip;
      const px=x*side+dx, height=max(.012,y+c*ry-.026*toe*max(0,c)-.038*tip*(1-max(0,c)));
      const print=pawRelief(dx,z,front)*soft(.153,.056,height);
      const base=height+soft(.083,.012,height)*soft(.255,.19,t)*soft(-.78,-.46,z-(front?spec.reach:-1.102))*.038;
      return new V(px,max(.006,base-print),z-.021*toe*soft(.005,.124,rx)-.93*t*t*tip);
    };
  }

  // Guard hairs follow the growth direction on each surface.
  const guide=new V();
  function groom(part,p,n,u,v,side,flow,guard){
    const {x,y,z}=p,ax=abs(x),a=TAU*u;
    let length=.7;
    if(part==='head'){
      // Fan away from the bridge and around each eye. The cheek and throat
      // have a deeper coat than the bridge, nose leather and eyelids.
      const fine=soft(.141,.235,hypot(x,y+.43));
      const ruff=soft(.035,-.52,y);
      const front=soft(-.27,.47,z);
      const cheek=soft(.347,.91,ax);
      const throat=soft(-.56,-.88,y)*soft(.93,.23,z);
      length=(.71+.26*ruff)*(1-front)+front*fine*(.128+.481*cheek+.286*ruff+.271*max(0,y))
        +.64*throat+.33*ruff*cheek;
      const brow=soft(-.11,.21,y);
      flow.set(x*(.57+front*1.15),-.68+front*(brow*(1.31+1.03*y)-.296*cheek)-throat,-.98+.439*front);
    }else if(part==='ear'){
      flow.set(.45,1,-.24);
      length=(.36+.45*soft(.45,.095,y))*(spec.earYaw?1-.72*soft(.89,1.24,y):1);
      if(cos(a)>.37){
        flow.set(-1.484*sin(a),.59+.16*sin(12*y),-.15);
        length=.19+(guard?1.51:1.04)*soft(.36,.86,abs(sin(a)))*soft(1.07,.51,y);
        if(spec.earYaw)length*=1-.55*soft(1.13,1.24,y);
      }
    }else if(part==='body'){
      const h=cos(a),f=abs(sin(a));
      const {thigh,shoulder}=folds(z,h);
      flow.set(.655*x+.21*sin(z*3+x*2),-.6*f+.138*sin(6*z),-1.34+.494*f);
      if(z>.34)flow.lerp(guide.set(.91*x,-1.12,-.72),soft(.34,1.214,z));
      flow.lerp(guide.set(.311*x,-1.1,-.22-.612*h),thigh);
      if(z< -1.49)flow.lerp(guide.set(.629*x,-.945,-.806),soft(-1.49,-2.24,z));
      flow.y-=.32*shoulder;
      length=1.01+.43*soft(.23,1.46,z)+.21*thigh;
    }else if(part==='tail'){
      flow.copy(tailPath.getTangentAt(min(1,v/.936)));
      length=.94;
    }else{
      flow.set(.18*side,-.498,.986);
      length=.57-.27*soft(1.37,2.853,z);
    }
    // Give nearby hairs a shared lean, with shorter fine hairs underneath.
    const wave=sin(8*x-13*y+7*z)+.7*sin(19*y+14*z);
    const wisps=sin(44*x+18*y+11*z+wave)*.64+cos(24*x-53*y+32*z-1.5*wave)*.41;
    flow.addScaledVector(n,-flow.dot(n));
    const loft=part==='body'||part==='tail'?.391:.29;
    flow.normalize().addScaledVector(n,loft+.111*wisps+(guard ? .144 : 0));
    flow.x+=.222*(random()-.5)+.087*wisps;
    flow.y+=.23*(random()-.5)+.105*wisps;
    flow.z+=.211*(random()-.5)+.053*wave;
    flow.normalize().multiplyScalar(length*(1+.12*wisps)*(guard ? .102+.047*random() : .04+.051*random()**2));
    if(part!=='head'&&part!=='ear'){
      const height=y+(part==='body'?body.position.y:part==='tail'?tail.position.y:0);
      flow.multiplyScalar(soft(.053,.18,height));
    }
    return (guard?1.027+.127*random():.994+.187*(random()-.5))+.029*wisps;
  }
  // Interpolate strand roots on the actual triangles. The interaction mesh
  // shares their skin without adding hundreds of thousands of ray tests.
  function fur(parent,part,surface,quantity,side=1,lid=null){
    const face=part==='head'&&!lid, roots=lid?[]:null;
    const [cols,rows]=lid?[lid.cols,lid.rows]:part==='head'?[192,152]:part==='body'?[128,152]:part==='tail'?[36,88]:part==='paw'?[64,68]:[56,44];
    const stride=cols+1,skin=stride*(rows+1),count=Math.round(quantity*density);
    // Only the longer guard hairs need a curved middle section.
    const guards=Math.floor(count/(part==='body'?8:12)),size=skin+count*3+guards*2;
    const pos=new THREE.BufferAttribute(new Float32Array(size*3),3);
    const normal=new THREE.BufferAttribute(new Float32Array(size*3),3);
    const strand=new THREE.BufferAttribute(new Float32Array(size*2),2);
    const atlas=new THREE.BufferAttribute(new Float32Array(size*2),2);
    const key=charts[part]?part:part+(side===1?'L':'R');
    const [ox,oy,w,h]=charts[key];
    function setUV(i,u,v){
      if(lid){
        const x=u*cols,j=Math.min(cols-1,Math.floor(x)),t=x-j;
        const left=lid.columns[j],right=lid.columns[j+1];
        u=(left.col+(right.col-left.col)*t)/192;
        v=((left.start+(right.start-left.start)*t)*(1-v)+lid.end*v)/152;
      }
      const a=part==='tail'?v:u, b=part==='tail'?u:v;
      atlas.setXY(i,(ox+inset+a*(w-2*inset))/atlasSize,(oy+inset+b*(h-2*inset))/atlasSize);
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('uv',atlas);
    geometry.setAttribute('position',pos);
    geometry.setAttribute('normal',normal);
    geometry.setAttribute('strand',strand);
    // Put the cylindrical seams behind the head and under the body.
    const seam=(part==='head'||part==='body') ? .5 : 0;
    const furMaterial=coatMaterial(uniforms,maps,part);
    const indices=new Uint32Array(cols*rows*6+count*3+guards*6),coarse=[];
    let j=0;
    for(let i=0;i<skin;i++){
      const col=i%stride,row=Math.floor(i/stride);
      (lid?lid.surface(col,row,0):surface(col/cols+seam,row/rows)).toArray(pos.array,i*3);
      setUV(i,col/cols,row/rows);
      if(col<cols&&row<rows){
        const b=i+stride;
        if(!face||!inSocket(col+.5,row+.5)){
          const quad=lid&&lid.end<socketGrid.split?[i,b,i+1,b,b+1,i+1]:[i,i+1,b,b,i+1,b+1];
          // Stitch the subdivided lid border to the original head grid:
          // otherwise subpixel cracks appear on the bridge under MSAA.
          if(lid&&(row===rows-1||col===0||col===cols-1)){
            for(let p=0;p<6;p++){
              const idx=quad[p],x=idx%stride,y=Math.floor(idx/stride);
              if(y===rows)quad[p]=y*stride+3*Math.round(x/3);
              else if((x===0||x===cols)&&y%2)quad[p]=idx-stride;
            }
          }
          indices.set(quad,j);j+=6;
        }
        if(!lid&&col%4===0&&row%4===0){
          const q=i+stride*4;
          coarse.push(i,i+4,q,q,i+4,q+4);
        }
      }
    }
    const skinIndices=j;
    geometry.setIndex(new THREE.BufferAttribute(indices.subarray(0,j),1));
    geometry.computeVertexNormals();
    const p=new V(),n=new V(),temp=new V(),perp=new V();
    if(lid){
      // Share positions and normals along all stitched seams. Petting
      // displaces skin along its normal, so positions alone aren't enough.
      const base=parent.getObjectByName('head').geometry.attributes;
      for(let i=0;i<skin;i++){
        const x=i%stride,y=Math.floor(i/stride);
        if(y===rows?x%3!==0:(x!==0&&x!==cols)||y%2!==0)continue;
        const col=lid.columns[x].col;
        const row=socketGrid.split+(lid.end-socketGrid.split)*y/rows;
        const vertex=row*193+col;
        pos.copyAt(i,base.position,vertex);
        normal.copyAt(i,base.normal,vertex);
      }
    }else for(let i=0;i<skin;i+=stride){
      n.fromBufferAttribute(normal,i).add(temp.fromBufferAttribute(normal,i+cols)).normalize();
      n.toArray(normal.array,i*3);n.toArray(normal.array,(i+cols)*3);
    }
    function put(i,p,n,light,tip){
      p.toArray(pos.array,i*3);
      n.toArray(normal.array,i*3);
      strand.setXY(i,light,tip);
    }
    const flow=new V(),midpoint=new V();
    for(let i=0;i<skin;i++)strand.setXY(i,1,0);
    function interpolate(target,attr,a,b,c,u,v){
      return target.fromBufferAttribute(attr,a).multiplyScalar(1-u-v)
        .addScaledVector(temp.fromBufferAttribute(attr,b),u).addScaledVector(temp.fromBufferAttribute(attr,c),v);
    }
    for(let hair=0,i=skin;hair<count;hair++){
      const guard=hair<guards,tip=i+(guard?4:2),firstIndex=j;
      const u=random(),v=random(),x=u*cols,y=v*rows;
      const k=Math.floor(y)*stride+Math.floor(x),s=x%1,t=y%1,top=s+t>1;
      const a=top?k+stride+1:k,b=k+1,c=k+stride,f=top?1-t:s,g=top?1-s:t;
      interpolate(p,pos,a,b,c,f,g);
      interpolate(n,normal,a,b,c,f,g).normalize();
      // A strand inherits the UV at its root, even as it bends under the hand.
      for(let k=i;k<=tip;k++)setUV(k,u,v);
      const light=groom(part,p,n,u+seam,v,side,flow,guard);
      if(lid){
        flow.multiplyScalar(.32+.68*soft(.06,.6,v));
        roots.push([i,tip,a,b,c,f,g]);
      }
      const len=flow.length(),bend=min(1,len*8);
      perp.crossVectors(n,flow).normalize().multiplyScalar((.00163+.00151*random())/sqrt(density));
      put(i,temp.copy(p).sub(perp),n,light*.924,0);
      put(i+1,temp.copy(p).add(perp),n,light*.924,0);
      if(guard){
        midpoint.copy(p).addScaledVector(flow,.49).addScaledVector(n,.094*len);
        perp.multiplyScalar(.52);
        put(i+2,temp.copy(midpoint).sub(perp),n,light*1.035,.45*bend);
        put(i+3,temp.copy(midpoint).add(perp),n,light*1.035,.45*bend);
        indices[j++]=i;indices[j++]=i+1;indices[j++]=i+2;
        indices[j++]=i+2;indices[j++]=i+1;indices[j++]=i+3;
      }
      put(tip,temp.copy(p).add(flow),n,light*1.064,bend);
      indices[j++]=tip-2;indices[j++]=tip-1;indices[j++]=tip;
      if((face&&inSocket(x,y))||(lid&&v<.073))j=firstIndex;
      i=tip+1;
    }
    geometry.setIndex(new THREE.BufferAttribute(indices.subarray(0,j),1));
    const mesh=new THREE.Mesh(geometry,furMaterial);
    mesh.name=lid?lid.name:key;
    mesh.userData.skinVertices=skin;
    mesh.userData.skinIndices=skinIndices;
    parent.add(mesh);
    if(lid)return lidMotion(geometry,lid,roots);
    const proxy=new THREE.BufferGeometry();
    proxy.setAttribute('position',new THREE.BufferAttribute(pos.array.subarray(0,skin*3),3));
    proxy.setIndex(coarse);
    proxy.userData={key,cols,rows};
    const target=new THREE.Mesh(proxy,furMaterial);
    target.name=part;target.visible=false;parent.add(target);hits.push(target);
  }

  function whisker(points,width,opacity){
    if(spec.chin){width*=.76;opacity*=.74;}
    const path=points.length===4 ? new THREE.CubicBezierCurve3(...points) : new THREE.QuadraticBezierCurve3(...points);
    const geo=new THREE.TubeGeometry(path,24,width,5,false);
    const {position,uv}=geo.attributes,pt=new V();
    for(let i=0;i<position.count;i++){
      const t=uv.getX(i);
      pt.fromBufferAttribute(position,i).lerp(path.getPointAt(t),.866*t*t);
      position.setXYZ(i,pt.x,pt.y,pt.z);
    }
    head.add(new THREE.Mesh(geo,new THREE.MeshBasicMaterial({
      color:0xfff9ec,transparent:true,depthWrite:false,opacity
    })));
  }
  const ears=[];
  fur(body,'body',torsoPoint,179000);
  fur(tail,'tail',tailPoint,34500);
  fur(head,'head',headPoint,114000);
  for(const s of [-1,1]){
    const ear=group(head,.578*s,.305,.153-(spec.earTilt ? .024 : .079)*s);
    ear.scale.set(s,spec.earHeight??1,1);
    ear.rotation.y=s*(spec.earYaw??.716);
    ear.rotation.z=-s*(spec.earTilt??.014);
    ears.push(ear);
    fur(ear,'ear',earPoint,12300,s);
    fur(cat,'paw',legPoint(foreleg,s),21900,s);
    fur(cat,'hind',legPoint(hindleg,s),9900,s);

    // The whisker curves are independent of the number of guard hairs.
    seed=s===1?21397:15621;
    for(let i=0;i<8;i++){
      const x=s*((spec.chin?.237:.166)+.052*(i%3)),y=-.449-i*.021;
      const sweep=.153*cos(i*.957)+.062*(random()-.5);
      whisker([new V(x,y,depth(x,y)+.001),
        new V(.577*s,y+.063-.012*i,.987+.015*cos(i*.68)),
        new V(1.073*s,y+.067-.043*i,.735+sweep),
        new V(s*(1.443-.031*i+random()*.135),y-.21-.084*i,.145+sweep+.046*i)],
        .00334-.00014*i,.923-.029*i);
    }
    for(let i=0;i<4;i++){
      const x=s*(.299+i*.044),y=.274+.026*i;
      whisker([new V(x,y,depth(x,y)),new V(x+s*.085,.54,.918),
        new V(x+s*(.176+.044*i),.795-.06*i,.824)],.00213,.469);
    }
  }
  const eyes=makeEyes(spec,head,headPoint,fur,uniforms,maps);
  return {cat,body,head,ears,eyes,tail,hits,maps};
}
