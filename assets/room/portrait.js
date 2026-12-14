// Orthographic head model registered to workdesk.webp. Depth is measured
// towards the viewer from the upper neck joint, in the painting's units.
// Rows run from crown to chin (y=200..480), columns from fringe to nape
// (x=980..1240). The nearer temple and the bridge sit in front of the ear.
const depth=[
  [15,20,24,32,39,44,42,36,29,18,10, 0,-10,-20],
  [28,38,48,61,68,71,69,65,54,39,26,11, -2,-12],
  [46,54,67,80,90,93,93,88,78,61,44,26,  7, -9],
  [55,64,78,91,104,111,111,104,94,80,61,42,21, 0],
  [62,73,87,101,114,124,126,121,109,92,74,53,28,4],
  [68,79,92,108,122,132,135,131,120,102,82,61,34,8],
  [70,80,94,109,122,133,138,137,127,111,88,67,39,9],
  [67,78,91,106,121,132,138,138,130,113,92,71,42,8],
  [60,69,81,98,113,126,131,132,126,111,92,70,44,7],
  [56,60,70,86,100,114,121,126,124,110,92,69,40,5],
  [51,55,65,79,99,116,120,123,121,106,87,62,30,0],
  [46,50,60,75,96,118,116,116,113,100,78,48,19,-4],
  [42,48,55,69,87,106,109,106,101,88,64,35,12,-8],
  [38,40,48,61,77,87,94,94,88,70,52,29,5,-10],
  [35,38,43,55,64,71,75,77,71,57,37,23,1,-12]
];

// A shared skeleton for the GPU and canvas renderers. The upper spine
// bends above the rib cage. The collar and both earcups travel with it;
// the head turns about the atlas. The reader's forearms stay on the book.
const left=920,top=140,width=520,height=568;
const atlasY=180,clothOffset=80,atlasHeight=height+clothOffset;
const ease=n=>n<=0?0:n>=1?1:n*n*(3-2*n);

function rotation(pitch,yaw,roll) {
  const {cos,sin}=Math;
  const a=cos(pitch),b=sin(pitch),c=cos(yaw),d=sin(yaw),e=cos(roll),f=sin(roll);
  return [c*e,c*f,d, -b*d*e-a*f,-b*d*f+a*e,b*c, -a*d*e+b*f,-a*d*f-b*e,a*c];
}

function surface() {
  // Cubic interpolation keeps the round skull smooth at grazing angles.
  function sample(line,t) {
    const i=Math.floor(t),f=t-i;
    const at=n=>line[Math.min(line.length-1,Math.max(0,i+n))];
    const a=at(-1),b=at(0),c=at(1),d=at(2);
    return b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)));
  }
  const points=[],uv=[],indices=[];
  function grid(x0,y0,cols,rows,step,dy,vertex) {
    for(let i=0;i<cols;i++) for(let j=0;j<rows;j++){
      const x=x0+step*i,y=y0+step*j,n=uv.length/2;
      uv.push(x,y+dy);
      vertex(x,y);
      if(i && j) indices.push(n-rows-1,n-1,n,n-rows-1,n,n-rows);
    }
  }

  // The pendant earcups and shirt front are closer than the shoulders.
  // Blend to a fixed boundary at the seat and just above the elbows.
  grid(920,428,66,36,8,clothOffset,(x,y)=>{
    const weight=ease((698-y)/127)*ease((x-938)/79)*ease((1403-x)/69);
    const z=26+69*Math.exp(-(((x-1188)/136)**2+((y-547)/132)**2));
    points.push(x-1170,y-650,z,weight);
  });
  const chestEnd=points.length;
  let column;
  grid(972,200,73,73,4,0,(x,y)=>{
    if(y===200) column=depth.map(row=>sample(row,(x-980)/20));
    const z=sample(column,(y-200)/20);
    const ear=ease((x-1163)/26)*ease((y-311)/23)*ease((1241-x)/23)*ease((412-y)/21);
    const nose=11*Math.exp(-(((x-1073)/12)**2+((y-422)/13)**2));
    // Keep the two lenses on one plane so the rims cannot bend with the nose.
    const lens=ease((y-344)/20)*ease((422-y)/19)*ease((1159-x)/38);
    const face=z+ear*(60-.29*(x-1200)-z);
    const relief=face+lens*(108+.44*(x-1080)-face)+nose;
    const fringe=ease((1080-x)/75)*ease((y-232)/92)*ease((389-y)/18);
    points.push(x-1142,y-370,relief,fringe);
  });

  const rest=new Float32Array(points),vertices=new Float32Array(uv.length*1.5);
  function project({lift,turn,lean,breath,sway}) {
    const trunk=rotation(.03*lean+.042*breath,.029*lean,.015*lean);
    const skull=rotation(.203*lift,.335*turn,.329*lift);
    // Follow the first thoracic vertebra, then extend the cervical spine.
    const dx=6*lean+10*lift,dy=-2*lean-2.9*breath+6*lift;
    for(let i=0,j=0;i<rest.length;i+=4,j+=3) {
      const x=rest[i],y=rest[i+1],z=rest[i+2],weight=rest[i+3];
      const body=i<chestEnd,r=body?trunk:skull;
      const u=r[0]*x+r[3]*y+r[6]*z,v=r[1]*x+r[4]*y+r[7]*z;
      if(body) {
        vertices[j]=1170+x+weight*(u-x+2*lean);
        vertices[j+1]=650+y+weight*(v-y-1.4*lean);
        vertices[j+2]=-140;
      } else {
        vertices[j]=1142+dx+u+weight*sway;
        vertices[j+1]=370+dy+v-.38*weight*sway;
        vertices[j+2]=r[2]*x+r[5]*y+r[8]*z;
      }
    }
  }
  return {vertices,project,uv:new Float32Array(uv),indices:new Uint16Array(indices)};
}

// Keep the original hairline, jaw, ear, and the transparent outer lens.
// The moving head never samples the neck, headphones, or window behind it.
function skin(image) {
  const layer=document.createElement('canvas');
  layer.width=width*2;layer.height=atlasHeight*2;
  const c=layer.getContext('2d');
  c.scale(2,2);c.translate(-left,-atlasY);
  const outline=new Path2D(`M1109 219
    Q1095 205 1067 218 Q1042 225 1032 239 Q1010 245 998 289
    Q989 298 993 310 Q987 320 977 315 Q985 324 997 318
    Q991 331 982 343 L993 336 Q991 340 997 358 Q994 352 1002 349
    Q1003 363 1017 374 L1015 368 L1024 388 Q1035 394 1040 383
    L1041 381 L1047 390 Q1051 417 1063 430 Q1072 442 1088 456
    C1102 469 1096 486 1125 479 Q1136 476 1153 461
    C1184 430 1187 426 1189 413 Q1189 400 1191 392.5 Q1201 396 1204 390
    Q1206 403 1209 411 L1209 405 Q1210 411 1214 415 L1213 407 Q1215 413 1219 418 Q1217 410 1218 401 L1221 410
    Q1218 389 1228 358 Q1235 333 1234 320 Q1239 301 1235 292
    Q1234 280 1224 271 Q1210 250 1205 246 Q1183 225 1160 218
    Q1131 207 1109 219Z`);
  c.fillStyle=c.strokeStyle='#fff';
  c.fill(outline);
  for(const [w,d] of [
    [1,'M1028 239Q1044 214 1076 217 M1000 294Q1003 242 1046 237 M1060 221Q1091 194 1109 219Q1147 196 1144 212 M1108 221Q1113 210 1136 207'],
    [1.5,'M1008 276Q997 297 976 292 M996 319 Q986 333 991 352 M1009 347Q1014 384 1007 384 M1011 356Q1026 377 1014 390'],
    [1.6,'M1009 344Q999 365 982 359 M1038 388Q1032 395 1021 396 M1037 391Q1020 390 1020 397 M1040 379C1005 377 1036 427 1063 416'],
    [1.15,'M995 320 Q989 344 1000 359 M1007 343Q1003 366 1015 383 M1016 348Q1013 370 1026 386 M1028 391L1033 380 M985 319Q974 308 996 290 M992 302Q988 247 1045 237 M1034 236Q1040 223 1065 216'],
    [1.4,'M1196 243Q1220 250 1211 233 M1203 245Q1236 252 1225 272 M1220 270Q1245 270 1238 251 M1233 294Q1241 303 1237 322 M1221 380Q1216 405 1222 413'],
    [2,'M1220 266Q1237 271 1237 263 M1227 286Q1246 302 1249 285 M1230 273Q1241 284 1239 294']
  ]){
    c.lineWidth=w;c.stroke(new Path2D(d));
  }
  c.globalCompositeOperation='source-in';
  c.drawImage(image,0,0);

  // The bottom of the atlas holds the upper torso on its own, behind
  // the jaw. Continue the headphone band that was covered by the chin.
  c.globalCompositeOperation='source-over';
  c.save();
  c.translate(0,clothOffset);
  c.clip(new Path2D(`M920 606L963 535L1013 505L1064 496
    Q1103 479 1126 478L1132 491Q1168 483 1177 481
    Q1225 477 1216 433L1288 460L1398 543L1440 568
    V708H920Z`));
  c.drawImage(image,0,0);
  // Feather only the strip of skin that meets the animated throat.
  const feather=c.createLinearGradient(1150,476,1155,503);
  feather.addColorStop(0,'#000');feather.addColorStop(.41,'#000e');feather.addColorStop(1,'#0000');
  c.globalCompositeOperation='destination-out';
  c.fillStyle=feather;
  c.fill(new Path2D('M1127 453L1216 412L1231 469L1216 495Q1185 477 1158 507L1135 510Z'));
  c.restore();
  c.translate(0,clothOffset);
  const band=new Path2D('M1083 488Q1100 469 1125 470L1130 489L1117 499Q1110 477 1083 488');
  const g=c.createLinearGradient(1105,472,1112,495);
  g.addColorStop(0,'#33366d');g.addColorStop(.3,'#14193e');g.addColorStop(1,'#070e37');
  c.fillStyle=g;c.fill(band);
  c.lineWidth=1.8;c.strokeStyle='#ffdec2';
  c.stroke(new Path2D('M1084 487Q1098 469 1125 471'));
  return layer;
}

// Recessed seat and neckline visible as the chin comes away from the collar.
function reveal(c,{lift,turn,lean,breath}) {
  c.clearRect(left,top,width,height);
  const fill=(d,color)=>{c.fillStyle=color;c.fill(new Path2D(d))};
  const stroke=(d,color,w)=>{c.lineWidth=w;c.strokeStyle=color;c.stroke(new Path2D(d))};
  const gradient=(x,y,u,v,...colors)=>{
    const g=c.createLinearGradient(x,y,u,v);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    return g;
  };
  fill('M1121 199H1159V255H1121Z',gradient(1121,0,1159,0,'#5772b6','#012787','#002786','#012586','#01258a'));
  const edge='M967 369C987 288 1021 245 1107 237L1196 229';
  fill(edge+'L1222 269L1229 358L1243 423L1216 440L1153 483H1107L1091 471L1050 449L991 404L976 379Z',
    gradient(1025,327,1067,468,'#075ac4','#0050ba','#004fb8','#004ab0'));
  fill('M1172 257L1228 352L1250 439L1217 452L1190 378Z',gradient(1230,346,1230,435,'#255ec8','#2360c7','#245fc2'));
  stroke(edge,gradient(971,369,1056,259,'#3c91ff00','#428afd','#0e63d0','#0660b8'),10);
  stroke(edge,gradient(971,369,1082,259,'#6fccff00','#6fccff','#3edcff','#0063c300'),7);
  stroke(edge,gradient(971,369,1045,275,'#feffff00','#feffff','#9af5ff','#c4eaff00'),3);
  stroke('M1078 241Q1131 235 1196 229','#fff5ee',1.3);
  fill('M982 349H1009V384H982Z',gradient(982,349,982,384,'#0353bc00','#0354bb','#0354bc00'));
  c.save();
  c.globalCompositeOperation='destination-out';
  fill('M950 353H982V397H950Z',gradient(988,353,981,373,'#0000','#000'));
  c.restore();

  // Keep the back of the neck rooted at the shirt. The throat curves
  // towards the jaw, so there is no hinge or stretch below the ear.
  const x=1128-10*turn,base=1128+5*lean,y=477-43*lift-3*breath;
  const throat=`M${x} 371 C${x-6} 435 ${x+2} 459 ${base+4} 497`;
  const neck=throat+`Q1135 526 1172 511L1221 495L${1238+4*lean} 473Q${1210+6*lean} 420 1206 350Z`;
  fill(neck,gradient(1123,468,1213,445,'#b16a70','#dc9f9a','#e1a8a4','#dca6a5','#d29da4'));
  stroke(`M${1238+4*lean} 473Q${1210+6*lean} 420 1206 350`,'#c9a1c1',1.8);
  c.save();c.clip(new Path2D(neck));
  // The shadow becomes shallower as the head uncovers the neck.
  const cast=c.createLinearGradient(1122,y-3,1135-7*lift,y+16);
  cast.addColorStop(0,'#743547cc');
  cast.addColorStop(.36,'#924959b3');
  cast.addColorStop(.66,'#aa616475');
  cast.addColorStop(1,'#ce858900');
  fill(neck,cast);
  fill(neck,gradient(1160,426,1194,463,'#97404f00','#b8656d50','#e8c0b500'));
  const tendon=c.createLinearGradient(1160,440,1194,463);
  tendon.addColorStop(0,'#8b464600');
  tendon.addColorStop(.51,'#b36b6952');
  tendon.addColorStop(.74,'#f9cdb233');
  tendon.addColorStop(1,'#f6c2ac00');
  fill('M1196 393C1188 434 1158 471 1139 497Q1197 483 1215 399Z',tendon);
  stroke(throat,gradient(1117,421,1126,496,'#f99283','#ffd496','#fff6d8','#d47c6800'),4);
  fill('M1127 468Q1131 485 1151 491L1129 478Z','#ffd2a03b');
  c.restore();
}

function renderer(gl,image,eyes) {
  const program=gl.createProgram();
  function shader(type,source) {
    const s=gl.createShader(type);
    gl.shaderSource(s,source);gl.compileShader(s);
    gl.attachShader(program,s);
    gl.deleteShader(s);
  }
  shader(gl.VERTEX_SHADER,`
    attribute vec3 position;
    attribute vec2 texcoord;
    varying vec2 uv;
    void main() {
      uv=texcoord;
      vec2 p=(position.xy-vec2(${left}.,${top}.))/vec2(${width}.,${height}.);
      gl_Position=vec4(2.*p.x-1.,1.-2.*p.y,-position.z/256.,1.);
    }`);
  shader(gl.FRAGMENT_SHADER,`
    precision highp float;
    varying vec2 uv;
    uniform sampler2D skin,eyes;
    void main() {
      vec4 color=texture2D(skin,(uv-vec2(${left}.,${atlasY}.))/vec2(${width}.,${atlasHeight}.));
      if (color.a < .01) discard;
      if(uv.y>500.) {gl_FragColor=color;return;}
      // Match the soft painted lids and rim at close viewing distances.
      vec2 eyeUV=(uv-vec2(1040.,360.))/98.;
      vec2 d=vec2(.0033);
      vec4 gaze=.25*(texture2D(eyes,eyeUV+d)+texture2D(eyes,eyeUV-d)
        +texture2D(eyes,eyeUV+vec2(d.x,-d.y))+texture2D(eyes,eyeUV+vec2(-d.x,d.y)));
      gl_FragColor=gaze*color.a+color*(1.-gaze.a);
    }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const {project,vertices,indices,uv}=surface();
  function attribute(name,components,data,usage) {
    const a=gl.getAttribLocation(program,name);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,data,usage);
    gl.vertexAttribPointer(a,components,gl.FLOAT,false,0,0);
    gl.enableVertexAttribArray(a);
  }
  attribute('texcoord',2,uv,gl.STATIC_DRAW);
  attribute('position',3,vertices,gl.DYNAMIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  gl.enable(gl.DEPTH_TEST);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  function texture(name,unit,source){
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
    gl.uniform1i(gl.getUniformLocation(program,name),unit);
  }
  texture('skin',0,skin(image));texture('eyes',1,eyes);
  return pose=>{
    project(pose);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,vertices);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,eyes);
    gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
  };
}

// Some mobile browsers and embedded webviews disable WebGL. Rasterize the
// same triangles at a lower resolution there, only while the head is moving.
function software(canvas,image,eyes) {
  const scale=1.5,w=canvas.width=width*scale,h=canvas.height=height*scale;
  const c=canvas.getContext('2d'),frame=c.createImageData(w,h);
  const pixels=new Uint32Array(frame.data.buffer),zBuffer=new Float32Array(w*h);
  const {uv,indices,project,vertices:screen}=surface();
  const paint=skin(image),layer=document.createElement('canvas');
  layer.width=paint.width;layer.height=paint.height;
  const tex=layer.getContext('2d',{willReadFrequently:true});
  tex.drawImage(paint,0,0);
  const colors=new Uint32Array(tex.getImageData(0,0,paint.width,paint.height).data.buffer);
  // Update just the 98 x 98 expression patch in the texture.
  function expression() {
    tex.drawImage(paint,240,360,196,196,240,360,196,196);
    tex.globalCompositeOperation='source-atop';
    tex.drawImage(eyes,240,360,196,196);
    tex.globalCompositeOperation='source-over';
    const patch=new Uint32Array(tex.getImageData(240,360,196,196).data.buffer);
    for(let row=0;row<196;row++)
      colors.set(patch.subarray(row*196,(row+1)*196),(360+row)*paint.width+240);
  }
  function triangle(i,j,k) {
    const p=i/3*2,q=j/3*2,r=k/3*2;
    const x=screen[i],y=screen[i+1],z=screen[i+2];
    const u=screen[j]-x,v=screen[j+1]-y,s=screen[k]-x,t=screen[k+1]-y;
    const det=u*t-v*s;
    if(Math.abs(det)<.001) return;
    const right=Math.ceil(x+Math.max(0,u,s)),bottom=Math.ceil(y+Math.max(0,v,t));
    const startX=Math.floor(x+Math.min(0,u,s)),startY=Math.floor(y+Math.min(0,v,t));
    for(let py=startY;py<bottom;py++) for(let px=startX;px<right;px++) {
      const a=((px-x)*t-(py-y)*s)/det,b=((py-y)*u-(px-x)*v)/det;
      if(a<-.0001 || b<-.0001 || a+b>1.0001) continue;
      const m=1-a-b,at=py*w+px,depth=m*z+a*screen[j+2]+b*screen[k+2];
      if(depth<zBuffer[at]) continue;
      const tx=Math.floor(2*(m*uv[p]+a*uv[q]+b*uv[r]-left));
      const ty=Math.floor(2*(m*uv[p+1]+a*uv[q+1]+b*uv[r+1]-atlasY));
      const rgba=colors[ty*paint.width+tx];
      if(!rgba) continue;
      pixels[at]=rgba;
      zBuffer[at]=depth;
    }
  }
  return pose=>{
    project(pose);
    expression();
    pixels.fill(0);zBuffer.fill(-Infinity);
    for(let i=0;i<screen.length;i+=3) {
      screen[i]=scale*(screen[i]-left)-.5;
      screen[i+1]=scale*(screen[i+1]-top)-.5;
    }
    for(let i=0;i<indices.length;i+=3)
      triangle(3*indices[i],3*indices[i+1],3*indices[i+2]);
    c.putImageData(frame,0,0);
  };
}

export function portrait(eyes) {
  const world=eyes.parentElement, head=world.querySelector('#head');
  const seat=world.querySelector('#neck').getContext('2d');
  seat.scale(2,2);seat.translate(-left,-top);
  const image=new Image();
  let render,started=false;
  let opacity=0;
  function reset() {
    if(!opacity) return;
    opacity=0;
    world.classList.remove('looking');
    world.style.removeProperty('--pose');
  }
  function init(){
    try {
      const gl=head.getContext('webgl',{antialias:false});
      render=gl?renderer(gl,image,eyes):software(head,image,eyes);
    } catch(e) {console.warn('Head animation unavailable',e)}
  }
  head.addEventListener('webglcontextlost',e=>{e.preventDefault();render=null;reset()});
  head.addEventListener('webglcontextrestored',init);
  return {
    prepare(){
      if(started) return;
      started=true;
      image.onload=init;
      image.src=new URL('workdesk.webp',import.meta.url).href;
    },
    draw(pose){
      if(!render || !pose.mix) {reset();return}
      reveal(seat,pose);
      render(pose);
      if(!opacity) world.classList.add('looking');
      if(opacity!==pose.mix) {
        opacity=pose.mix;
        world.style.setProperty('--pose',opacity);
      }
    },
    reset
  };
}
