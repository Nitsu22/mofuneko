// Parameter coordinates refer to the 192 by 152 head grid. A shared
// relaxed lid curve also registers the unwrapped forehead and cheek fur.
const socketGrid={inner:3,outer:26,low:55,split:79,high:103};
function lidCurve(eye,col){
  const {inner,outer,split}=socketGrid;
  const a=Math.abs(col-96),x=.993*Math.sin(a*Math.PI/96);
  const t=Math.max(-1,Math.min(1,(x-eye.x)/eye.half));
  const w=Math.min(1,Math.max(0,Math.min(a-inner,outer-a)/3));
  const base=.042-.903*Math.cos(Math.PI*split/152);
  return base+w*(eye.y+.047*t-.025*Math.pow(Math.max(0,-t),5)-base);
}

function inSocket(col,row){
  const {inner,outer,low,high}=socketGrid;
  const a=Math.abs(col-96);
  return a>inner&&a<outer&&row>low&&row<high;
}

// Traced on the individual open-eye reference images, in portrait
// pixels from the iris centres. X points outwards, Y down. Each pair
// follows the upper and lower wet margins from tear duct to temple.
// Separate X coordinates let the lower lid turn back around the cornea.
const eyeMargins={
  // Maru and Kuru use the full 1254px portraits, levelled on their pupils.
  blaze:{
    R:[
      [[-72,56],[-73,40],[-71,24],[-65,8],[-57,-7],[-45,-21],[-32,-35],[-16,-47],[3,-54],[21,-58],[39,-60],[56,-56],[70,-50],[80,-37],[87,-21],[88,-5]],
      [[-72,56],[-61,64],[-44,69],[-27,74],[-9,79],[8,79],[26,75],[43,68],[58,59],[71,45],[80,29],[87,12],[88,-5]]
    ],
    L:[
      [[-83,53],[-85,39],[-82,21],[-78,5],[-68,-12],[-56,-25],[-40,-39],[-23,-50],[-5,-58],[14,-60],[32,-60],[49,-55],[65,-46],[77,-32],[84,-17],[85,-7]],
      [[-83,53],[-72,63],[-54,70],[-37,78],[-17,82],[2,80],[21,76],[40,69],[57,57],[69,43],[79,26],[84,7],[85,-7]]
    ]
  },
  spot:{
    R:[
      [[-80,56],[-81,39],[-79,20],[-71,2],[-59,-15],[-45,-27],[-29,-38],[-12,-45],[5,-49],[24,-50],[42,-48],[58,-43],[71,-33],[78,-20],[80,-5]],
      [[-80,56],[-66,62],[-48,65],[-30,72],[-12,74],[7,73],[25,69],[43,61],[58,49],[69,32],[76,14],[80,-5]]
    ],
    L:[
      [[-79,56],[-81,38],[-77,20],[-71,2],[-59,-14],[-44,-28],[-27,-39],[-10,-46],[8,-49],[27,-49],[46,-45],[60,-37],[71,-24],[76,-8]],
      [[-79,56],[-65,63],[-47,67],[-29,72],[-10,75],[8,73],[27,68],[43,59],[57,46],[67,29],[74,10],[76,-8]]
    ]
  },
  chi:{
    R:[
      [[-48,28],[-47,15],[-45,3],[-40,-8],[-32,-17],[-21,-25],[-10,-31],[2,-34.5],[13,-35],[24,-34],[34,-32],[42,-29],[47,-23]],
      [[-48,28],[-41,30],[-33,32],[-24,35],[-14,38],[-3,38.5],[9,37],[20,32],[30,25],[39,15],[45,4],[48,-10],[47,-23]]
    ],
    L:[
      [[-43,27],[-42,14],[-40,2],[-36,-8],[-28,-16],[-19,-23],[-9,-28],[2,-32.5],[13,-34.5],[24,-34.5],[34,-32.5],[42,-29],[46,-23]],
      [[-43,27],[-37,29],[-29,31],[-20,34],[-10,36.5],[1,37.5],[12,36],[22,31.5],[32,24.5],[40,15],[45,4],[47,-10],[46,-23]]
    ]
  },
  uu:{
    R:[
      [[-47,22],[-46,11],[-43,0],[-38,-10],[-30,-18],[-20,-25],[-10,-30],[1,-33.5],[12,-35],[23,-35],[33,-33],[41,-30],[46,-25]],
      [[-47,22],[-41,25],[-33,28],[-24,31],[-14,34],[-3,35],[8,34],[20,30],[30,23],[39,13],[45,1],[47.5,-12],[46,-25]]
    ],
    L:[
      [[-42,23],[-41,11],[-39,0],[-34,-10],[-27,-17],[-18,-24],[-8,-29.5],[3,-33.5],[14,-36],[25,-36],[35,-34],[43,-31],[47,-26]],
      [[-42,23],[-36,25],[-29,27.5],[-20,30],[-10,32],[0,33],[11,32],[22,28],[32,21],[40,12],[46,0],[48,-13],[47,-26]]
    ]
  },
  moo:{
    R:[
      [[-48,22],[-47,12],[-44,2],[-39,-7],[-31,-15],[-22,-21],[-12,-26],[0,-29.5],[12,-30.5],[23,-30.5],[33,-29],[41,-26],[45,-21]],
      [[-48,22],[-42,26],[-34,29],[-25,31.5],[-15,33.5],[-4,34.5],[7,33],[18,29],[28,23.5],[37,15],[43,4],[46,-9],[45,-21]]
    ],
    L:[
      [[-42,21],[-41,11],[-39,0],[-34,-10],[-27,-17],[-18,-23],[-8,-28],[3,-31],[14,-33],[25,-33.5],[34,-32],[41,-29],[45,-24]],
      [[-42,21],[-36,24],[-29,27],[-20,29.5],[-10,31],[0,31],[11,29],[21,25.5],[30,20],[38,11],[43,1],[46,-12],[45,-24]]
    ]
  }
};

function marginCurve(id,side,upper){
  const points=eyeMargins[id][side][upper?0:1];
  // Kuru has a slightly rounder opening in the two photos than in
  // the generated portrait. Lift the upper lid, preserving both corners.
  const lift=id==='spot'&&upper?10:0;
  return new THREE.SplineCurve(points.map(([x,y],i)=>
    new THREE.Vector2(x,y-lift*Math.sin(Math.PI*i/(points.length-1)))));
}

// Each opening replaces a rectangle of the head grid. Both lids meet the
// original grid exactly and share its UVs. Their free edges travel over
// the globe, with a contact shadow where the lids close.
function makeEyes(spec,head,headPoint,fur,uniforms,maps){
  const {inner,outer,low,high}=socketGrid;
  const {abs,PI,min,max,sqrt,acos}=Math, eye=spec.eye;
  const smooth=t=>{t=min(1,max(0,t));return t*t*(3-2*t)};
  const rowFor=y=>152*acos((.042-y)/.903)/PI;
  const balls=[],lids=[];
  const {radius,offset,uvWidth,uvHeight}=cornea;
  for(const s of [-1,1]){
    const suffix=s===1?'L':'R';
    // Cancel the head's nonuniform scale so a rotating globe stays round.
    const rig=new THREE.Group();
    const centre=headPoint(1+Math.asin(eye.x/.993)/(2*PI),rowFor(eye.y)/152);
    rig.position.set(s*(eye.x-offset),eye.y,centre.z-.229);
    rig.scale.set(1/spec.skull,1/head.scale.y,1/.994);
    head.add(rig);
    const globe=new THREE.SphereGeometry(radius,64,44);
    const {position,uv}=globe.attributes;
    const [ox,oy,w,h]=eyeCharts[s===1?1:0];
    const shade=new THREE.BufferAttribute(new Float32Array(position.count*2),2);
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),y=position.getY(i);
      uv.setXY(i,(ox+w*(.5+x/uvWidth))/atlasSize,(oy+h*(.5-y/uvHeight))/atlasSize);
      shade.setXY(i,.998,0);
    }
    globe.setAttribute('strand',shade);
    const ball=new THREE.Mesh(globe,coatMaterial(uniforms,maps,'eye'));
    ball.name='eye'+suffix;
    rig.add(ball);
    balls.push(ball);

    for(const up of [-1,1]){
      const end=up>0?high:low, cols=(outer-inner)*3, rows=48;
      const name=(up>0?'upperLid':'lowerLid')+suffix;
      const curve=marginCurve(spec.id,suffix,up>0);
      const scale=eye.x/eye.span;
      // The corners are pinned to vertices on the tripled grid.
      const first=20,last=56;
      // Convert both coordinates back to the curved head grid once.
      // A fixed longitude would pull the brow inwards as the skull narrows.
      const columns=Array.from({length:cols+1},(_,i)=>{
        const col=96+(s>0?inner:-outer)+i/3;
        const a=Math.round(abs(col-96)*3);
        const u=(a-first)/(last-first),q=2*u-1;
        const {x,y}=curve.getPoint(min(1,max(0,u)));
        const row=rowFor(eye.y-y*spec.skull*scale/head.scale.y);
        const width=headPoint(.25,row/152).x;
        const angle=96/PI*Math.asin((eye.x+x*scale)/width);
        const start=rowFor(lidCurve(eye,col));
        // Outside either corner the two patches must travel as one.
        const edge=min(last,max(first,a));
        const fade=smooth(min((a-inner*3)/(first-inner*3),(outer*3-a)/(outer*3-last)));
        const shift=s*(angle-edge/3)*fade;
        const travel=(row-start)*fade;
        const strength=smooth((1.21-abs(q))/.21);
        return {col,start,travel,shift,strength,q};
      });
      // Spread the displacement of the corners into the surrounding skin.
      // Smoothing across successive rows keeps the fur clear of sharp bends.
      function average(key){
        const sums=[0];
        for(const item of columns)sums.push(sums[sums.length-1]+item[key]);
        return (i,j)=>{
          const d=min(i,cols-i,j);
          return (sums[i+d+1]-sums[i-d])/(2*d+1);
        };
      }
      const lift=average('travel'),spread=average('shift');
      const at=(col,row)=>headPoint(.5+col/192,row/152);
      function surface(i,j,open){
        const {col,start,strength}=columns[i];
        const t=j/rows;
        const move=open*(1-smooth(t));
        const row=start+(end-start)*t+lift(i,j)*move;
        // Subdivided outer edges lie on the original triangles, so there
        // are no cracks at the temple even in an extreme profile.
        if(j===rows){
          const a=Math.floor(col);
          return at(a,end).lerp(at(a+1,end),col-a);
        }
        if(i===0||i===cols){
          const a=Math.floor(row);
          return at(col,a).lerp(at(col,a+1),row-a);
        }
        const p=at(col+spread(i,j)*move,row);
        const dx=(p.x-rig.position.x)*spec.skull,dy=(p.y-rig.position.y)*head.scale.y;
        const depth2=radius*radius-dx*dx-dy*dy;
        if(depth2<=0)return p;
        const z=rig.position.z+sqrt(depth2)/.994;
        const contact=strength*(1-smooth(t/.47))*(.36+.64*open);
        const blend=p.z+(z+.012-p.z)*contact;
        p.z=max(blend,z+.009);
        // At closure both margins must coincide outside the cornea.
        if(j===0){
          // Meet the cornea even at the oblique inner corner, where
          // a raised rim would leave a gap visible in profile.
          p.z+=eye.fitRim?(z-.0008-p.z)*strength:-strength*.001;
        }
        return p;
      }
      const lid={name,cols,rows,spread,lift,surface,columns,end,up};
      const part=fur(head,'head',null,2250,s,lid);
      lids.push(part);
      if(up>0){
        const lower=head.getObjectByName("lowerLid"+suffix).geometry.attributes.normal;
        const upper=head.getObjectByName(name).geometry.attributes.normal;
        const vector=new THREE.Vector3(),other=vector.clone();
        for(let i=0;i<=cols;i++){
          vector.fromBufferAttribute(upper,i).add(other.fromBufferAttribute(lower,i)).normalize();
          upper.setXYZ(i,vector.x,vector.y,vector.z);
          lower.setXYZ(i,vector.x,vector.y,vector.z);
        }
      }
    }
  }
  let previous=-1;
  function pose(blink,x,y){
    const close=blink>.999?1:blink;
    for(const [i,ball] of balls.entries()){
      const axis=(i===0?-1:1)*Math.asin(offset*spec.skull/radius);
      // Limit the gaze to a few degrees under the upper lid.
      // The globe settles slightly into its socket during a blink.
      ball.position.z=-.04*close;
      ball.rotation.set(-y*.58+.004,axis+x*.78,0,'YXZ');
    }
    if(close===previous)return;
    previous=close;
    for(const move of lids)move(1-close);
  }
  pose(0,0,0);
  return {pose,balls};
}

// Interpolate the actual vertices between arc samples. Guide hairs use
// the same barycentric weights as the triangles they grow from.
function lidMotion(geometry,lid,roots){
  const {cols,rows,surface}=lid;
  const pos=geometry.attributes.position,stride=cols+1,skin=stride*(rows+1);
  const frames=[pos.array.slice()];
  for(let k=1;k<=4;k++){
    const data=frames[0].slice();
    for(let i=0;i<skin;i++)surface(i%stride,Math.floor(i/stride),k/4).toArray(data,3*i);
    for(const [first,last,a,b,c,u,v] of roots){
      for(let d=0;d<3;d++){
        const delta=i=>data[3*i+d]-frames[0][3*i+d];
        const shift=delta(a)*(1-u-v)+delta(b)*u+delta(c)*v;
        for(let i=first;i<=last;i++)data[3*i+d]+=shift;
      }
    }
    frames.push(data);
  }
  // Bind the coat once to the open lids. Each patch then carries its own
  // fur through the blink, including the pigmentation at the very edge.
  const uv=geometry.attributes.uv,drift=new Float32Array(uv.array.length);
  const span=(charts.head[3]-2*inset)/(atlasSize*152);
  const width=(charts.head[2]-2*inset)/(atlasSize*192);
  for(let i=0;i<skin;i++){
    const col=i%stride,row=Math.floor(i/stride);
    if(!col||col===cols||row===rows)continue;
    const t=row/rows,weight=1-t*t*(3-2*t);
    drift[2*i]=width*lid.spread(col,row)*weight;
    drift[2*i+1]=span*lid.lift(col,row)*weight;
  }
  for(const [first,last,a,b,c,u,v] of roots){
    for(let d=0;d<2;d++){
      const delta=drift[2*a+d]*(1-u-v)+drift[2*b+d]*u+drift[2*c+d]*v;
      for(let i=first;i<=last;i++)drift[2*i+d]=delta;
    }
  }
  for(let i=0;i<drift.length;i++)uv.array[i]+=drift[i];
  // The moving edge casts a narrow contact shadow. Sample the same
  // falloff at the roots of the short hairs so they don't form a pale rim.
  const shade=geometry.attributes.strand;
  const opening=new Float32Array(stride*11),closed=new Float32Array(opening.length);
  for(let i=0;i<opening.length;i++){
    const j=Math.floor(i/stride),{strength,q}=lid.columns[i%stride];
    const duct=Math.exp(-(((q+.99)/.18)**2));
    const temple=Math.exp(-(((q-1)/.17)**2));
    const margin=(lid.up>0?.72:.91)*Math.exp(-j*(lid.up>0?.75:.50));
    const pigment=duct*.93*Math.exp(-j*(lid.up>0?.25:.11))+temple*.68*Math.exp(-j*.25);
    opening[i]=strength*(margin+(1-margin)*pigment)*(1-Math.max(0,(j-6)/5));
    closed[i]=strength*.91*Math.max(0,1-j/3.5)**2;
  }
  const lights=shade.array.slice(skin*2);
  const nearEdge=roots.filter(([, ,a,b,c])=>Math.min(a,b,c)<opening.length);
  shade.setUsage(THREE.DynamicDrawUsage);
  pos.setUsage(THREE.DynamicDrawUsage);
  geometry.computeBoundingSphere();
  geometry.boundingSphere.radius+=.2;
  return open=>{
    const k=Math.min(3,Math.floor(open*4)),f=4*open-k;
    const a=frames[k],b=frames[k+1];
    if(f===0||f===1)pos.array.set(f===0?a:b);
    else for(let i=0;i<a.length;i++)pos.array[i]=a[i]+(b[i]-a[i])*f;
    const contact=1-open;
    for(let i=0;i<opening.length;i++){
      shade.setX(i,1-closed[i]*contact-opening[i]*open);
    }
    for(const [first,last,a,b,c,u,v] of nearEdge){
      const light=shade.getX(a)*(1-u-v)+shade.getX(b)*u+shade.getX(c)*v;
      for(let i=first;i<=last;i++)shade.setX(i,lights[(i-skin)*2]*light);
    }
    shade.needsUpdate=true;
    pos.needsUpdate=true;
  };
}
