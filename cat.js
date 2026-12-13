// Each cat wears one fixed UV atlas. Only the offline baker reads the reference photographs.
const cats = typeof pageCats !== 'undefined' ? pageCats : [
  {name:'ちー', coat:'キジ白', sex:'メス', id:'chi', tail:0, eye:{x:.398,y:.081,half:.221,span:104}, width:1, skull:.903, rise:2.14, hip:2.44, length:1, reach:3.075},
  {name:'うー', coat:'キジとら', sex:'メス', id:'uu', tail:1, eye:{x:.403,y:.117,half:.215,span:103.5}, width:.958, skull:.866, rise:2.145, hip:2.337, length:1.034, reach:3.179},
  {name:'もー', coat:'しろくろ', sex:'メス', id:'moo', tail:2, eye:{x:.407,y:.105,half:.214,span:106}, width:1.011, skull:.907, rise:2.167, hip:2.34, length:1.028, reach:3.052}
];

// Rectangles in atlas pixels. Leave an inset for mipmaps at chart boundaries.
// The tail is laid horizontally. The spare strip holds the iris maps.
const atlasSize=3072, inset=16;
const charts={
  body:[0,0,1920,1536], head:[0,1536,2016,1088],
  pawL:[1920,0,576,896], pawR:[2496,0,576,896],
  hindL:[1920,896,576,640], hindR:[2496,896,576,640],
  earL:[2016,1536,1056,544], earR:[2016,2080,1056,544],
  tail:[0,2624,1856,448]
};
const cornea={radius:.296,offset:.077,uvWidth:.725,uvHeight:.707};
const eyeCharts=[[2048,2624,448,448],[2528,2624,448,448]];
function catMaps(cat){
  const coat=new THREE.TextureLoader().load(coats[cat.id]);
  coat.flipY=false;
  coat.anisotropy=4;
  return {coat};
}

function coatMaterial(touch,maps,part) {
  return new THREE.ShaderMaterial({
    side:part==='eye'?THREE.FrontSide:THREE.DoubleSide,
    // Use a covered sample for depth on the fine, overlapping head meshes.
    // A pixel centre outside a triangle can otherwise show flecks at a blink.
    defines:part==='eye'||part==='head'?{SKIN_DEPTH:1}:{},
    uniforms:{...touch,coat:{value:maps.coat}},
    vertexShader:`
      attribute vec2 strand;
      uniform highp sampler3D brushField;
      uniform bool brushing;
      uniform vec3 fieldScale,fieldOrigin;
      varying vec2 st;
      varying float shade;
      #ifdef SKIN_DEPTH
      centroid varying float surfaceDepth;
      #endif
      void main(){
        st=uv;
        vec4 p=modelMatrix*vec4(position,1.);
        vec3 norm=normalize(mat3(modelMatrix)*(normal/vec3(dot(modelMatrix[0].xyz,modelMatrix[0].xyz),dot(modelMatrix[1].xyz,modelMatrix[1].xyz),dot(modelMatrix[2].xyz,modelMatrix[2].xyz))));
        float tip=strand.y;
        shade=strand.x*(1.006+.093*dot(norm,vec3(-.24,.83,.39)));
        if(brushing){
          vec4 field=(texture(brushField,p.xyz*fieldScale+fieldOrigin)*255.-128.)/103.;
          field*=smoothstep(.03,.20,p.y);
          vec3 lean=field.xyz-norm*dot(field.xyz,norm);
          float press=field.w;
          // The undercoat straightens first. The tips fan out, then settle.
          float lift=max(0.,length(field.xyz)-max(0.,press));
          #ifdef SKIN_DEPTH
          // Short face fur bends at the tips. Leave the eyes and the
          // underlying lids exactly in place throughout a blink.
          p.xyz+=tip*(.089*lean+norm*(.041*lift-.016*press));
          shade*=1.+tip*(.10*lift-.055*press);
          #else
          p.xyz+=lean*(.044+.134*tip)+norm*(lift*(.05+.103*tip)-press*(.081+.022*tip));
          shade*=1.-press*(.18-.14*tip)+lift*(.078+.197*tip);
          #endif
        }
        gl_Position=projectionMatrix*viewMatrix*p;
        #ifdef SKIN_DEPTH
        surfaceDepth=.5*(gl_Position.z/gl_Position.w+1.);
        #endif
      }`,
    fragmentShader:`
      uniform sampler2D coat;
      varying vec2 st;
      varying float shade;
      #ifdef SKIN_DEPTH
      centroid varying float surfaceDepth;
      #endif
      void main(){
        #ifdef SKIN_DEPTH
        gl_FragDepth=surfaceDepth;
        #endif
        vec3 color=texture2D(coat,st).rgb;
        gl_FragColor=vec4(color*shade,1.);
      }`
  });
}
