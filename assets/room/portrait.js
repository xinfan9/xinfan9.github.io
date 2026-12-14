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

function surface() {
  // Cubic interpolation keeps the round skull smooth at grazing angles.
  const sample=(line,t)=>{
    const i=Math.floor(t), f=t-i;
    const at=n=>line[Math.min(line.length-1,Math.max(0,i+n))];
    const a=at(-1),b=at(0),c=at(1),d=at(2);
    return b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)));
  };
  const points=[],indices=[],cols=73;
  const blend=n=>Math.min(1,Math.max(0,n));
  for(let u=0;u<cols;u++){
    const x=972+4*u;
    const line=depth.map(row=>sample(row,(x-980)/20));
    for(let v=0;v<cols;v++){
      const y=200+4*v;
      // The auricle stands out from the temple and stays rigid with the skull.
      const ear=blend((x-1163)/27)*blend((y-311)/22)*blend((1241-x)/23)*blend((411-y)/21);
      const z=sample(line,v/5);
      const nose=14*Math.exp(-(((x-1073)/11)**2+((y-421)/14)**2));
      points.push(x,y,z+(58-.3*(x-1200)-z)*ear+nose);
      if(u && v) {
        const i=u*cols+v;
        indices.push(i-cols-1,i-1,i,i-cols-1,i,i-cols);
      }
    }
  }
  return {points:new Float32Array(points),indices:new Uint16Array(indices)};
}

// Keep the original hairline, jaw, ear, and the transparent outer lens.
// The moving head never samples the neck, headphones, or window behind it.
function skin(image) {
  const layer=document.createElement('canvas');
  layer.width=layer.height=640;
  const c=layer.getContext('2d');
  c.scale(2,2);c.translate(-960,-184);
  const outline=new Path2D(`M1109 219
    Q1095 205 1067 218 Q1042 225 1032 239 Q1010 245 998 289
    Q989 298 993 310 Q987 320 977 315 Q985 324 997 318
    Q991 331 982 343 L993 336 Q991 340 997 358 Q994 352 1002 349
    Q1003 363 1017 374 L1015 368 L1024 388 Q1035 394 1040 383
    L1041 381 L1047 390 Q1051 417 1063 430 Q1072 442 1088 456
    C1102 469 1096 486 1125 479 Q1136 476 1153 461
    Q1186 429 1188 419 L1190.5 392.5 Q1201 396 1204 390
    Q1206 403 1210 415 L1210 409 L1215 417 L1214 411 L1220 422 Q1217 410 1218 401 L1221 410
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
    [1.4,'M1196 243Q1220 250 1211 233 M1203 245Q1236 252 1225 272 M1220 270Q1245 270 1238 251 M1233 294Q1241 303 1237 322'],
    [2,'M1220 266Q1237 271 1237 263 M1227 286Q1246 302 1249 285 M1230 273Q1241 284 1239 294']
  ]){
    c.lineWidth=w;c.stroke(new Path2D(d));
  }
  c.globalCompositeOperation='source-in';
  c.drawImage(image,0,0);
  return layer;
}

// Recessed seat and neckline visible as the chin comes away from the collar.
function reveal(c,lift,turn) {
  c.clearRect(936,136,368,384);
  const fill=(d,color)=>{c.fillStyle=color;c.fill(new Path2D(d))};
  const stroke=(d,color,w)=>{c.lineWidth=w;c.strokeStyle=color;c.stroke(new Path2D(d))};
  const gradient=(x,y,u,v,...colors)=>{
    const g=c.createLinearGradient(x,y,u,v);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    return g;
  };
  fill('M1121 199H1159V255H1121Z',gradient(1121,0,1159,0,'#5772b6','#012787','#002786','#012586','#01258a'));
  const edge='M967 369C987 288 1021 245 1107 237L1196 229';
  fill(edge+'L1222 269L1229 358L1243 423L1216 440L1153 482H1107L1091 471L1050 449L991 404L976 379Z',
    gradient(1025,327,1067,468,'#075ac4','#0050ba','#004fb8','#004ab0'));
  fill('M1172 257L1228 352L1250 439L1217 440L1190 378Z',gradient(1230,346,1230,435,'#255ec8','#2360c7','#245fc2'));
  stroke(edge,gradient(971,369,976,329,'#3c91ff00','#428afd','#0e63d0'),13);
  stroke(edge,gradient(971,369,990,269,'#6fccff00','#6fccff','#3edcff','#a4f2ff'),8);
  stroke(edge,gradient(971,369,990,269,'#feffff00','#feffff','#9af5ff','#c4eaff'),4);
  fill('M1083 489Q1091 471 1131 469L1135 496L1122 502Q1119 481 1100 484Z',
    gradient(1123,465,1134,495,'#2b2d63','#111337','#151a4e'));
  stroke('M1084 487Q1099 467 1129 472',gradient(1084,483,1129,474,'#fff3d5','#ffc593','#dca59b'),1.9);

  const x=1127-16*turn, y=482-48*lift;
  const throat=`M${x} 366 Q${x-3} 441 1128 481`;
  const neck=throat+'Q1141 503 1164 489L1220 480L1219 441Q1208 400 1207 354Z';
  fill(neck,gradient(1123,469,1207,445,'#b56f70','#d59591','#e0a6a5','#dca7a7','#d8a3a7'));
  c.save();c.clip(new Path2D(neck));
  fill(`M1100 354H1204L1200 402Q1171 ${y+8} 1124 ${y+15}H1100Z`,
    gradient(1148,y-26,1156,y+14,'#733745','#a35860','#c8818033'));
  fill('M1199 390Q1172 451 1141 496Q1169 474 1196 431Z',
    gradient(1178,410,1189,479,'#a24b5160','#b8686d26','#ffd2a600'));
  stroke(throat,gradient(1117,419,1126,484,'#d18579','#ffbe94','#ffefbe'),3.3);
  fill('M1126 475L1140 494L1128 483Z','#ffdfbf');
  c.restore();
  c.save();
  c.globalCompositeOperation='destination-out';
  fill('M1129 479H1223V510H1129Z',gradient(1142,479,1142,492,'#0000','#000'));
  fill('M950 353H992V397H950Z',gradient(988,353,981,373,'#0000','#000'));
  c.restore();
}

// Pitch and yaw at the upper neck, then roll in the plane of the picture.
// Column-major matrix shared by the hardware and software rasterizers.
function orientation(lift,turn) {
  const {cos,sin}=Math;
  const x=.184*lift,y=.382*turn,z=.408*lift;
  const a=cos(x),b=sin(x),c=cos(y),d=sin(y),e=cos(z),f=sin(z);
  return [
    c*e, c*f, d,
    -b*d*e-a*f, -b*d*f+a*e, b*c,
    -a*d*e+b*f, -a*d*f-b*e, a*c
  ];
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
    varying vec2 uv;
    uniform mat3 rotation;
    uniform vec2 pivot;
    void main() {
      uv=position.xy;
      vec3 head=rotation*(position-vec3(1142.,370.,0.));
      gl_Position=vec4((head.xy+pivot-vec2(184.,192.))/vec2(184.,-192.),-head.z/256.,1.);
    }`);
  shader(gl.FRAGMENT_SHADER,`
    precision highp float;
    varying vec2 uv;
    uniform sampler2D skin,eyes;
    void main() {
      vec4 color=texture2D(skin,(uv-vec2(960.,184.))/320.);
      if (color.a < .01) discard;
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
  const {points,indices}=surface();
  const attr=gl.getAttribLocation(program,'position');
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW);
  gl.vertexAttribPointer(attr,3,gl.FLOAT,false,0,0);
  gl.enableVertexAttribArray(attr);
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
  const rotate=gl.getUniformLocation(program,'rotation'),pivot=gl.getUniformLocation(program,'pivot');
  return (matrix,x,y)=>{
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,eyes);
    gl.uniform2f(pivot,x,y);
    gl.uniformMatrix3fv(rotate,false,matrix);
    gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
  };
}

// Some mobile browsers and embedded webviews disable WebGL. Rasterize the
// same triangles at a lower resolution there, only while the head is moving.
function software(canvas,image,eyes) {
  const scale=1.5,w=canvas.width=368*scale,h=canvas.height=384*scale;
  const c=canvas.getContext('2d'),frame=c.createImageData(w,h);
  const pixels=new Uint32Array(frame.data.buffer),zBuffer=new Float32Array(w*h);
  const {points,indices}=surface(),screen=new Float32Array(points.length);
  const paint=skin(image),layer=document.createElement('canvas');
  layer.width=layer.height=640;
  const tex=layer.getContext('2d',{willReadFrequently:true});
  tex.drawImage(paint,0,0);
  const colors=new Uint32Array(tex.getImageData(0,0,640,640).data.buffer);
  // Update just the 98 x 98 expression patch in the texture.
  function expression() {
    tex.drawImage(paint,160,352,196,196,160,352,196,196);
    tex.globalCompositeOperation='source-atop';
    tex.drawImage(eyes,160,352,196,196);
    tex.globalCompositeOperation='source-over';
    const patch=new Uint32Array(tex.getImageData(160,352,196,196).data.buffer);
    for(let row=0;row<196;row++)
      colors.set(patch.subarray(row*196,(row+1)*196),(352+row)*640+160);
  }
  function triangle(i,j,k) {
    const x=screen[i],y=screen[i+1],z=screen[i+2];
    const u=screen[j]-x,v=screen[j+1]-y,s=screen[k]-x,t=screen[k+1]-y;
    const det=u*t-v*s;
    if(Math.abs(det)<.001) return;
    const right=Math.ceil(x+Math.max(0,u,s)),bottom=Math.ceil(y+Math.max(0,v,t));
    const left=Math.floor(x+Math.min(0,u,s)),top=Math.floor(y+Math.min(0,v,t));
    for(let py=top;py<bottom;py++) for(let px=left;px<right;px++) {
      const a=((px-x)*t-(py-y)*s)/det,b=((py-y)*u-(px-x)*v)/det;
      if(a<-.0001 || b<-.0001 || a+b>1.0001) continue;
      const m=1-a-b,at=py*w+px,depth=m*z+a*screen[j+2]+b*screen[k+2];
      if(depth<zBuffer[at]) continue;
      const tx=Math.floor(2*(m*points[i]+a*points[j]+b*points[k]-960));
      const ty=Math.floor(2*(m*points[i+1]+a*points[j+1]+b*points[k+1]-184));
      const rgba=colors[ty*640+tx];
      if(!rgba) continue;
      pixels[at]=rgba;
      zBuffer[at]=depth;
    }
  }
  return (r,cx,cy)=>{
    expression();
    pixels.fill(0);zBuffer.fill(-Infinity);
    for(let i=0;i<points.length;i+=3) {
      const x=points[i]-1142,y=points[i+1]-370,z=points[i+2];
      screen[i]=scale*(cx+r[0]*x+r[3]*y+r[6]*z)-.5;
      screen[i+1]=scale*(cy+r[1]*x+r[4]*y+r[7]*z)-.5;
      screen[i+2]=r[2]*x+r[5]*y+r[8]*z;
    }
    for(let i=0;i<indices.length;i+=3)
      triangle(3*indices[i],3*indices[i+1],3*indices[i+2]);
    c.putImageData(frame,0,0);
  };
}

export function portrait(eyes) {
  const world=eyes.parentElement, head=world.querySelector('#head');
  const seat=world.querySelector('#neck').getContext('2d');
  seat.scale(2,2);seat.translate(-936,-136);
  const image=new Image();
  let render,started=false;
  const reset=()=>world.classList.remove('looking');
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
    draw(lift,turn){
      if(!render || !lift) {reset();return}
      reveal(seat,lift,turn);
      // Move the skull slightly back as the neck straightens.
      render(orientation(lift,turn),1142-936+18*lift,370-136+5*lift);
      world.classList.add('looking');
    },
    reset
  };
}
