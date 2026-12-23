'use strict';
// ---------- matematyka (uklad jak w Unity: x prawo, y gora, z przod) ----------
const RAD=Math.PI/180,clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,rnd=(a,b)=>a+Math.random()*(b-a);
const hex=h=>[(h>>16&255)/255,(h>>8&255)/255,(h&255)/255],mulC=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];
const toward=(a,b,d)=>Math.abs(b-a)<=d?b:a+Math.sign(b-a)*d;
const turnTo=(a,b,d)=>{let k=((b-a+540)%360+360)%360-180;return a+clamp(k,-d,d)};
const yawOf=(x,z)=>Math.atan2(x,z)/RAD;
function at(x,y,z,yaw=0,pitch=0,roll=0,sx=1,sy=sx,sz=sx){
  const a=yaw*RAD,b=pitch*RAD,c=roll*RAD,cy=Math.cos(a),sY=Math.sin(a),cx=Math.cos(b),sX=Math.sin(b),cz=Math.cos(c),sZ=Math.sin(c);
  return new Float32Array([(cy*cz+sY*sX*sZ)*sx,cx*sZ*sx,(-sY*cz+cy*sX*sZ)*sx,0,(-cy*sZ+sY*sX*cz)*sy,cx*cz*sy,(sY*sZ+cy*sX*cz)*sy,0,sY*cx*sz,-sX*sz,cy*cx*sz,0,x,y,z,1]);
}
function mul(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o}
const pt=(m,x,y,z)=>[m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const len=a=>Math.hypot(a[0],a[1],a[2]),norm=a=>{const l=len(a)||1;return[a[0]/l,a[1]/l,a[2]/l]};
function seeded(s){return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

// ---------- WebGL ----------
const cv=document.getElementById('gl'),gl=cv.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'});
if(!gl)document.body.innerHTML='<p style="color:#fff;padding:2em;font:18px sans-serif">Ten telefon nie obsługuje WebGL 2. Zaktualizuj w Sklepie Play składnik „Android System WebView” i uruchom grę ponownie.</p>';
function prog(vs,fs){
  const p=gl.createProgram();
  for(const[t,s]of[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
    const h=gl.createShader(t);gl.shaderSource(h,'#version 300 es\nprecision highp float;precision highp int;precision mediump sampler2DShadow;\n'+s);gl.compileShader(h);
    if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(h));gl.attachShader(p,h);
  }
  ['aP','aN','aC','aU','aI','aW'].forEach((n,i)=>gl.bindAttribLocation(p,i,n));
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  const u={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){const k=gl.getActiveUniform(p,i).name;u[k.replace('[0]','')]=gl.getUniformLocation(p,k)}
  return{p,u};
}
const COMMON=`uniform vec3 uEye,uSun,uSunC,uAmb,uFog;uniform float uFogD;uniform sampler2DShadow uSh;in vec4 vS;in vec3 vP;out vec4 o;
float shade(float ndl){vec3 q=vS.xyz*.5+.5;if(q.x<.01||q.x>.99||q.y<.01||q.y>.99||q.z>1.)return 1.;float b=.0012+.0025*(1.-ndl),s=0.;
 for(int i=0;i<4;i++)s+=texture(uSh,vec3(q.xy+(vec2(i&1,i>>1)-.5)*.0011,q.z-b));return mix(.28,1.,s*.25);}
vec3 haze(vec3 c){float d=distance(vP,uEye)*uFogD;return mix(uFog,c,clamp(exp2(-d*d),0.,1.));}\n`;
const SKIN=`layout(location=4) in vec4 aI;layout(location=5) in vec4 aW;uniform vec4 uB[192];
void skin(vec3 p,vec3 n,out vec3 P,out vec3 N){P=vec3(0);N=vec3(0);for(int i=0;i<4;i++){int b=int(aI[i]+.5)*3;float w=aW[i];if(w<=0.)continue;
 vec4 h=vec4(p,1);P+=w*vec3(dot(uB[b],h),dot(uB[b+1],h),dot(uB[b+2],h));N+=w*vec3(dot(uB[b].xyz,n),dot(uB[b+1].xyz,n),dot(uB[b+2].xyz,n));}}\n`;
const pWorld=prog(`in vec3 aP;in vec3 aN;in vec4 aC;uniform mat4 uVP,uM,uL;out vec3 vP;out vec3 vN;out vec4 vC;out vec4 vS;
void main(){vec4 w=uM*vec4(aP,1);vP=w.xyz;vN=mat3(uM)*aN;vC=aC;vS=uL*w;gl_Position=uVP*w;}`,
COMMON+`in vec3 vN;in vec4 vC;uniform vec3 uFl;void main(){vec3 n=normalize(vN);float d=max(dot(n,uSun),0.);
 vec3 l=uAmb*(.75+.35*n.y)+uSunC*d*shade(d);o=vec4(haze(vC.rgb*vC.a*l+vC.rgb*(1.-vC.a)*1.25+uFl),1);}`);
const pRobot=prog(SKIN+`in vec3 aP;in vec3 aN;in vec2 aU;uniform mat4 uVP,uM,uL;out vec3 vP;out vec3 vN;out vec2 vU;out vec4 vS;
void main(){vec3 p,n;skin(aP,aN,p,n);vec4 w=uM*vec4(p,1);vP=w.xyz;vN=mat3(uM)*n;vU=vec2(aU.x,1.-aU.y);vS=uL*w;gl_Position=uVP*w;}`,
COMMON+`in vec3 vN;in vec2 vU;uniform vec3 uFl;uniform vec4 uE;uniform float uT;uniform sampler2D uD,uNm,uMk;void main(){
 vec3 N=normalize(vN),p1=dFdx(vP),p2=dFdy(vP);vec2 a=dFdx(vU),b=dFdy(vU);a.y=-a.y;b.y=-b.y;float s=a.x*b.y-b.x*a.y<0.?-1.:1.;
 vec3 T=(p1*b.y-p2*a.y)*s,B=(p2*a.x-p1*b.x)*s;T/=length(T)+1e-9;B/=length(B)+1e-9;
 vec3 m=texture(uNm,vU).xyz*2.-1.;vec3 n=normalize(T*m.x+B*m.y+N*max(m.z,.2));
 vec3 c=texture(uD,vU).rgb*uT,k=texture(uMk,vU).rgb;c=mix(c,uE.rgb*max(c.b,.35),uE.a*k.b);vec3 V=normalize(uEye-vP);float d=max(dot(n,uSun),0.),sh=shade(max(dot(N,uSun),0.));
 float gl=mix(70.,10.,k.g),sp=pow(max(dot(n,normalize(uSun+V)),0.),gl)*(.55+k.r*2.)*(1.-k.g*.6);
 float rim=pow(1.-max(dot(n,V),0.),3.);vec3 r=reflect(-V,n);vec3 env=mix(uFog,uAmb*1.6,smoothstep(-.2,.7,r.y));
 vec3 l=uAmb*(1.25+.4*n.y)+uSunC*d*sh*1.1;vec3 q=c*l+uSunC*sp*sh+env*rim*.45+env*.10+c*k.b*2.2+uFl;o=vec4(haze(q),1);}`);
const pDepth=prog(`in vec3 aP;uniform mat4 uVP,uM;void main(){gl_Position=uVP*uM*vec4(aP,1);}`,`void main(){}`);
const pDepthS=prog(SKIN+`in vec3 aP;uniform mat4 uVP,uM;void main(){vec3 p,n;skin(aP,vec3(0),p,n);gl_Position=uVP*uM*vec4(p,1);}`,`void main(){}`);
const pGlow=prog(`in vec3 aP;in vec4 aC;in vec2 aU;uniform mat4 uVP,uM;uniform vec4 uCol;out vec4 vC;out vec2 vU;void main(){vC=aC*uCol;vU=aU;gl_Position=uVP*uM*vec4(aP,1);}`,
`in vec4 vC;in vec2 vU;uniform float uR;out vec4 o;void main(){float d=clamp(1.-length(vU-.5)*2.,0.,1.);o=vec4(vC.rgb*vC.a*mix(1.,d*d,uR),1);}`);

function buf(d,t=gl.ARRAY_BUFFER,u=gl.STATIC_DRAW){const b=gl.createBuffer();gl.bindBuffer(t,b);gl.bufferData(t,d,u);return b}
function attr(i,n,type=gl.FLOAT,nz=false,st=0,of=0){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,type,nz,st,of)}

/// Siatki low-poly z kodu. Alfa koloru: 255 zwykla powierzchnia, 0 swieci.
class Geo{
  constructor(){this.p=[];this.c=[];this.u=[]}
  tri(a,b,d,col,lit,ins){
    let n=cross(sub(b,a),sub(d,a));
    if(n[0]*((a[0]+b[0]+d[0])/3-ins[0])+n[1]*((a[1]+b[1]+d[1])/3-ins[1])+n[2]*((a[2]+b[2]+d[2])/3-ins[2])<0){const q=b;b=d;d=q}
    this.p.push(...a,...b,...d);const k=[clamp(col[0]*255,0,255),clamp(col[1]*255,0,255),clamp(col[2]*255,0,255),lit?255:0];
    this.c.push(...k,...k,...k);this.u.push(.5,.5,.5,.5,.5,.5);
  }
  quad(a,b,d,e,col,lit,ins){this.tri(a,b,d,col,lit,ins);this.tri(a,d,e,col,lit,ins)}
  sprite(p,r,u,c){
    const q=(i,j)=>[p[0]+r[0]*i+u[0]*j,p[1]+r[1]*i+u[1]*j,p[2]+r[2]*i+u[2]*j],a=q(-1,-1),b=q(-1,1),d=q(1,1),e=q(1,-1),k=c.map(x=>clamp(x*255,0,255));
    this.p.push(...a,...b,...d,...a,...d,...e);for(let i=0;i<6;i++)this.c.push(...k);this.u.push(0,0,0,1,1,1,0,0,1,1,1,0);
  }
  box(m,sx,sy,sz,col,lit=true,taper=1){
    const q=[];for(let i=0;i<8;i++){const y=i&2?.5:-.5,s=y>0?taper:1;q.push(pt(m,(i&1?.5:-.5)*sx*s,y*sy,(i&4?.5:-.5)*sz*s))}
    const o=pt(m,0,0,0);for(const f of[[0,1,3,2],[4,5,7,6],[0,2,6,4],[1,3,7,5],[2,3,7,6],[0,1,5,4]])this.quad(q[f[0]],q[f[1]],q[f[2]],q[f[3]],col,lit,o);
  }
  prism(m,n,r0,r1,h,col,lit=true){
    const o=pt(m,0,h/2,0),lo=pt(m,0,0,0),hi=pt(m,0,h,0);
    for(let i=0;i<n;i++){const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
      const a0=pt(m,ca*r0,0,sa*r0),b0=pt(m,cb*r0,0,sb*r0),a1=pt(m,ca*r1,h,sa*r1),b1=pt(m,cb*r1,h,sb*r1);
      if(r0>.001){this.tri(a0,b0,b1,col,lit,o);this.tri(lo,a0,b0,col,lit,o)}
      if(r1>.001){this.tri(a0,b1,a1,col,lit,o);this.tri(hi,a1,b1,col,lit,o)}}
  }
  ball(p,r,sq,col,lit,seg,jit=0,seed=1){
    const R=seeded(seed),rows=Math.max(3,seg>>1),g=[];
    for(let y=0;y<=rows;y++){g.push([]);for(let x=0;x<seg;x++){const t=Math.PI*y/rows,h=2*Math.PI*x/seg,k=y==0||y==rows?r:r*(1+(R()-.5)*jit);
      g[y].push([p[0]+Math.sin(t)*Math.cos(h)*k,p[1]+Math.cos(t)*sq*k,p[2]+Math.sin(t)*Math.sin(h)*k])}}
    for(let y=0;y<rows;y++)for(let x=0;x<seg;x++){const x1=(x+1)%seg,k=jit>0?mulC(col,.9+R()*.2):col;
      if(y>0)this.tri(g[y][x],g[y][x1],g[y+1][x1],k,lit,p);if(y<rows-1)this.tri(g[y][x],g[y+1][x1],g[y+1][x],k,lit,p)}
  }
  ring(m,r,th,n,col,lit){const l=2*r*Math.tan(Math.PI/n)+th*.4;for(let i=0;i<n;i++)this.box(mul(mul(m,at(0,0,0,0,0,i*360/n)),at(r,0,0)),th,l,th,col,lit)}
  build(){
    const n=this.p.length/3,p=new Float32Array(this.p),nr=new Float32Array(n*3);
    for(let i=0;i<n;i+=3){const o=i*3,a=[p[o],p[o+1],p[o+2]],k=norm(cross([p[o+3]-a[0],p[o+4]-a[1],p[o+5]-a[2]],[p[o+6]-a[0],p[o+7]-a[1],p[o+8]-a[2]]));for(let j=0;j<3;j++)nr.set(k,o+j*3)}
    const vao=gl.createVertexArray();gl.bindVertexArray(vao);const b=[buf(p)];attr(0,3);b.push(buf(nr));attr(1,3);b.push(buf(new Uint8Array(this.c)));attr(2,4,gl.UNSIGNED_BYTE,true);b.push(buf(new Float32Array(this.u)));attr(3,2);
    gl.bindVertexArray(null);return{vao,n,b};
  }
}
const freeMesh=m=>{gl.deleteVertexArray(m.vao);m.b.forEach(b=>gl.deleteBuffer(b))};

// ---------- robot MR-V01 ----------
const Robot={},Hound={},Mech={};
// dane mecha sa zakodowane, zeby model nie lezal w aplikacji jako osobny plik
function unpack(s){const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i)^(i*37+91&255);return u}
function b64(u){let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)}
async function loadMech(M){const img=k=>loadTex('data:image/webp;base64,'+b64(unpack(M[k])));loadSkin(Mech,{model:b64(unpack(M.model))});Mech.nb=M.bones;Mech.pal=new Float32Array(unpack(M.pal).buffer);
  [Mech.D,Mech.N,Mech.K]=await Promise.all(['diffuse','normal','mask'].map(img));for(const k in M)M[k]=null}
/// Klatki: 0 postoj, 1..24 petla chodu, 25..32 podniesienie broni. run i aim to 0..1.
function mechPose(out,ph,run,aim){
  const n=Mech.nb*12,D=Mech.pal,c=(ph%1+1)%1*24,a=c|0,f=c-a,A=(1+a)*n,B=(1+(a+1)%24)*n,g=clamp(aim,0,1)*8,h=Math.min(7,Math.floor(g)),e=g-h,C=h?(24+h)*n:0,E=(25+h)*n;
  for(let i=0;i<n;i++){const w=D[A+i]+(D[B+i]-D[A+i])*f,s=g>0?D[C+i]+(D[E+i]-D[C+i])*e:D[i];out[i]=s+(w-s)*run}}
function loadSkin(Robot,ASSET){
  const s=atob(ASSET.model),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);ASSET.model=null;
  const d=new DataView(u.buffer);let p=4;const I=()=>{const v=d.getInt32(p,true);p+=4;return v},nv=I(),ni=I(),nb=I(),S=n=>{const a=u.slice(p,p+n);p+=n;return a};
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);
  buf(S(nv*12));attr(0,3);buf(S(nv*12));attr(1,3);buf(S(nv*8));attr(3,2);buf(S(nv*4));attr(4,4,gl.UNSIGNED_BYTE);buf(S(nv*16));attr(5,4);buf(S(ni*2),gl.ELEMENT_ARRAY_BUFFER);
  gl.bindVertexArray(null);Robot.vao=vao;Robot.n=ni;Robot.bones=[];
  for(let i=0;i<nb;i++){const l=I(),par=I();let n='';for(let k=0;k<l;k++)n+=String.fromCharCode(u[p++]);Robot.bones.push({n,par,o:[d.getFloat32(p,true),d.getFloat32(p+4,true),d.getFloat32(p+8,true)],e:[0,0,0]});p+=12}
  Robot.mats=new Float32Array(480);
}
function loadTex(src){return new Promise((ok,no)=>{const i=new Image();i.onload=()=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB8,gl.RGB,gl.UNSIGNED_BYTE,i);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  const x=gl.getExtension('EXT_texture_filter_anisotropic');if(x)gl.texParameterf(gl.TEXTURE_2D,x.TEXTURE_MAX_ANISOTROPY_EXT,4);ok(t)};i.onerror=no;i.src=src})}

/// Animacje proceduralne na kosciach (te same pozy co w projekcie Unity).
const Anim={act:'',t:0,len:0,ph:0,move:0,speed:0,off:[0,0,0],v:false,time:0,
  play(a,l){if(this.act=='dead')return;this.act=a;this.len=l;this.t=0;if(a=='punch')this.v=!this.v},
  update(dt){
    this.time+=dt;this.move=toward(this.move,this.speed,dt*6);this.ph+=dt*lerp(2,9.5,this.move);
    if(this.act){this.t+=dt;if(this.act!='dead'&&this.t>=this.len)this.act=''}
    const P={},S=(b,x,y,z)=>P[b]=[x,y,z],A=(b,x,y,z)=>{const q=P[b]||[0,0,0];P[b]=[q[0]+x,q[1]+y,q[2]+z]},br=Math.sin(this.time*1.8),a=this.move;
    S('RUpperArm',4+br,0,-16);S('LUpperArm',4+br,0,16);S('RForearm',-14,0,0);S('LForearm',-14,0,0);S('Spine',br*1.2,0,0);
    ['L','R'].forEach((s,i)=>{const f=this.ph+i*Math.PI,sw=Math.sin(f)*a,li=Math.max(0,Math.cos(f))*a,th=-26*sw-14*li,ca=26*li,ho=-10*li;
      S(s+'Thigh',th,0,0);S(s+'Calf',ca,0,0);S(s+'HorseLink',ho,0,0);S(s+'Foot',-(th+ca+ho)+8*li,0,0)});
    const sn=Math.sin(this.ph)*a;A('LUpperArm',20*sn,0,0);A('RUpperArm',-20*sn,0,0);S('Pelvis',5*a,4*sn,0);A('Spine',3*a,-7*sn,0);
    let oy=-Math.abs(Math.sin(this.ph))*.05*a;const k=this.len>0?clamp(this.t/this.len,0,1):1;
    if(this.act=='punch'){
      const w=k<.35?k/.35:0,h=k<.35?0:k<.7?1:1-(k-.7)/.3,sd=this.v?1:.55;
      S('RUpperArm',35*w-75*h,-32*h*sd,-16+6*w-4*h);S('RForearm',-14-56*w+4*h,0,0);S('Spine',14*h,28*w-34*h,0);
      for(let f=0;f<4;f++)for(const j of['','1','2'])S('RFinger'+f+j,0,0,f?-45:-20);
    }else if(this.act=='shoot'){const r=clamp(1-k*3,0,1);S('LUpperArm',-62-r*10,-30,30);S('LForearm',-14-r*14,0,0);A('Spine',-r*4,12,0)}
    else if(this.act=='dash'){S('Pelvis',24,0,0);S('Spine',12,0,0);S('LUpperArm',48,0,-4);S('RUpperArm',48,0,4);oy-=.12}
    else if(this.act=='emp'){const u=Math.sin(clamp(k*1.4,0,1)*Math.PI);S('RUpperArm',-20*u,0,lerp(-16,50,u));S('LUpperArm',-20*u,0,lerp(16,-50,u));S('Spine',-12*u,0,0)}
    else if(this.act=='dead'){let f=clamp(this.t/.9,0,1);f*=f;S('Spine',48*f,0,8*f);S('LUpperArm',-30*f,0,24);S('RUpperArm',-34*f,0,-24);
      for(const s of['L','R']){S(s+'Thigh',-52*f,0,0);S(s+'Calf',84*f,0,0);S(s+'HorseLink',-50*f,0,0);S(s+'Foot',18*f,0,0)}oy=-.3*f}
    const q=1-Math.exp(-24*dt);this.off[1]=lerp(this.off[1],oy,q);
    Robot.bones.forEach(b=>{const t=P[b.n]||[0,0,0];for(let j=0;j<3;j++)b.e[j]=lerp(b.e[j],t[j],q)});
    Robot.world=skinMats(Robot.bones,b=>b.e,this.off[1],Robot.mats);
  }};
/// Macierze kosci: e(b,i) zwraca katy [pitch,yaw,roll], oy przesuwa korzen w pionie.
function skinMats(bones,e,oy,M){
    const W=[];bones.forEach((b,i)=>{const r=e(b,i);
      const pr=b.par<0?null:bones[b.par].o,l=pr?at(b.o[0]-pr[0],b.o[1]-pr[1],b.o[2]-pr[2],r[1],r[0],r[2]):at(b.o[0],b.o[1]+oy,b.o[2],r[1],r[0],r[2]);
      const w=W[i]=pr?mul(W[b.par],l):l,o=b.o;
      for(let r=0;r<3;r++){const j=i*12+r*4;M[j]=w[r];M[j+1]=w[4+r];M[j+2]=w[8+r];M[j+3]=w[12+r]-w[r]*o[0]-w[4+r]*o[1]-w[8+r]*o[2]}});
    return W}

// ---------- czastki i poswiaty ----------
const PMAX=900,Part={a:[],data:new Float32Array(PMAX*6*9)};
Part.buf=buf(Part.data,gl.ARRAY_BUFFER,gl.DYNAMIC_DRAW);Part.vao=gl.createVertexArray();gl.bindVertexArray(Part.vao);gl.bindBuffer(gl.ARRAY_BUFFER,Part.buf);attr(0,3,gl.FLOAT,false,36,0);attr(2,4,gl.FLOAT,false,36,12);attr(3,2,gl.FLOAT,false,36,28);gl.bindVertexArray(null);
function burst(p,c,n,sp,size){
  for(let i=0;i<n&&Part.a.length<450;i++){const d=norm([rnd(-1,1),rnd(-1,1),rnd(-1,1)]),k=Math.random()*sp,w=Math.random()*.4,l=rnd(.25,.7);
    Part.a.push({p:[...p],v:[d[0]*k,d[1]*k+sp*.3,d[2]*k],c:c.map(x=>lerp(x,1,w)),s:size*rnd(.5,1.3),l,m:l})}
}
function tickParts(dt){for(let i=Part.a.length-1;i>=0;i--){const q=Part.a[i];q.l-=dt;if(q.l<=0){Part.a[i]=Part.a[Part.a.length-1];Part.a.pop();continue}q.v[1]-=5*dt;for(let j=0;j<3;j++)q.p[j]+=q.v[j]*dt}}

// ---------- rysowanie ----------
const Cam={yaw:180,pitch:16,dist:5.6,shake:0,eye:[0,2,-5],R:[1,0,0],U:[0,1,0],F:[0,0,1],fov:58},SH=1024;
const shTex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,shTex);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SH,SH);
for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
const shFb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,shFb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shTex,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
let scale=Math.min(window.devicePixelRatio||1,2);
function resize(){const w=Math.round(innerWidth*scale),h=Math.round(innerHeight*scale);if(cv.width!=w||cv.height!=h){cv.width=w;cv.height=h}}
function basis(yaw,pitch){const a=yaw*RAD,b=pitch*RAD,F=[Math.sin(a)*Math.cos(b),-Math.sin(b),Math.cos(a)*Math.cos(b)],R=[Math.cos(a),0,-Math.sin(a)];return{F,R,U:cross(F,R)}}
function viewM(e,b){const{R,U,F}=b;return new Float32Array([R[0],U[0],F[0],0,R[1],U[1],F[1],0,R[2],U[2],F[2],0,-dot(R,e),-dot(U,e),-dot(F,e),1])}
const IDM=at(0,0,0);let VP=IDM;
function project(p){const x=VP[0]*p[0]+VP[4]*p[1]+VP[8]*p[2]+VP[12],y=VP[1]*p[0]+VP[5]*p[1]+VP[9]*p[2]+VP[13],w=VP[3]*p[0]+VP[7]*p[1]+VP[11]*p[2]+VP[15];return{x:(x/w*.5+.5)*innerWidth,y:(.5-y/w*.5)*innerHeight,w}}
/// scene: {pal, solid:[{m,mesh,fl,cast}], glow:[{m,mesh,col,round}], halos:[[x,y,z,size,r,g,b,a]], skins:[{skin,m,fl,mats,em,cast}]}
function draw(sc){
  resize();const pal=sc.pal,sun=basis(pal.sd[1],pal.sd[0]),S=mulC(sun.F,-1);
  // mapa cieni, przyciagana do siatki tekseli
  const H=17,tx=2*H/SH,c=sc.focus,cu=[sun.R,sun.U].map(a=>Math.round(dot(a,c)/tx)*tx),ctr=add(add(mulC(sun.R,cu[0]),sun.U,cu[1]),sun.F,dot(sun.F,c));
  const lv=viewM(add(ctr,sun.F,-40),sun),L=mul(new Float32Array([1/H,0,0,0,0,1/H,0,0,0,0,2/80,0,0,0,-1,1]),lv);
  gl.bindFramebuffer(gl.FRAMEBUFFER,shFb);gl.viewport(0,0,SH,SH);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.CULL_FACE);gl.frontFace(gl.CW);gl.cullFace(gl.BACK);
  gl.useProgram(pDepth.p);gl.uniformMatrix4fv(pDepth.u.uVP,false,L);
  for(const o of sc.solid)if(o.cast!==false){gl.uniformMatrix4fv(pDepth.u.uM,false,o.m);gl.bindVertexArray(o.mesh.vao);gl.drawArrays(gl.TRIANGLES,0,o.mesh.n)}
  gl.useProgram(pDepthS.p);gl.uniformMatrix4fv(pDepthS.u.uVP,false,L);for(const o of sc.skins)if(o.cast!==false){gl.uniformMatrix4fv(pDepthS.u.uM,false,o.m);gl.uniform4fv(pDepthS.u.uB,o.mats);gl.bindVertexArray(o.skin.vao);gl.drawElements(gl.TRIANGLES,o.skin.n,gl.UNSIGNED_SHORT,0)}
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,cv.width,cv.height);gl.clearColor(...pal.sky,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const asp=cv.width/cv.height,f=1/Math.tan(Cam.fov*RAD/2),n=.1,fr=260;
  VP=mul(new Float32Array([f/asp,0,0,0,0,f,0,0,0,0,(fr+n)/(fr-n),1,0,0,-2*fr*n/(fr-n),0]),viewM(Cam.eye,Cam));
  gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,shTex);
  const setup=p=>{gl.useProgram(p.p);const u=p.u;gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniformMatrix4fv(u.uL,false,L);gl.uniform3fv(u.uEye,Cam.eye);gl.uniform3fv(u.uSun,S);gl.uniform3fv(u.uSunC,pal.sun);gl.uniform3fv(u.uAmb,pal.amb);gl.uniform3fv(u.uFog,pal.fog);gl.uniform1f(u.uFogD,pal.fd);gl.uniform1i(u.uSh,3);return u};
  let u=setup(pRobot);gl.uniform1i(u.uD,0);gl.uniform1i(u.uNm,1);gl.uniform1i(u.uMk,2);let cur=null;
  for(const o of sc.skins){const k=o.skin;if(cur!==k){cur=k;[k.D,k.N,k.K].forEach((t,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t)});gl.bindVertexArray(k.vao)}
    gl.uniformMatrix4fv(u.uM,false,o.m);gl.uniform3fv(u.uFl,o.fl);gl.uniform4fv(u.uE,o.em||[0,0,0,0]);gl.uniform1f(u.uT,o.tint||1.2);gl.uniform4fv(u.uB,o.mats);gl.drawElements(gl.TRIANGLES,k.n,gl.UNSIGNED_SHORT,0)}
  u=setup(pWorld);for(const o of sc.solid){gl.uniformMatrix4fv(u.uM,false,o.m);gl.uniform3fv(u.uFl,o.fl||[0,0,0]);gl.bindVertexArray(o.mesh.vao);gl.drawArrays(gl.TRIANGLES,0,o.mesh.n)}
  // swiecace
  gl.useProgram(pGlow.p);u=pGlow.u;gl.uniformMatrix4fv(u.uVP,false,VP);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.depthMask(false);gl.disable(gl.CULL_FACE);
  for(const o of sc.glow){gl.uniformMatrix4fv(u.uM,false,o.m);gl.uniform4fv(u.uCol,o.col);gl.uniform1f(u.uR,o.round?1:0);gl.bindVertexArray(o.mesh.vao);gl.drawArrays(gl.TRIANGLES,0,o.mesh.n)}
  const D=Part.data;let k=0,cnt=0;const R=Cam.R,U=Cam.U,put=(p,s,r,g,b,a)=>{if(cnt>=PMAX)return;cnt++;for(const[i,j]of[[-1,-1],[-1,1],[1,1],[-1,-1],[1,1],[1,-1]]){D[k++]=p[0]+(R[0]*i+U[0]*j)*s;D[k++]=p[1]+(R[1]*i+U[1]*j)*s;D[k++]=p[2]+(R[2]*i+U[2]*j)*s;D[k++]=r;D[k++]=g;D[k++]=b;D[k++]=a;D[k++]=i*.5+.5;D[k++]=j*.5+.5}};
  for(const q of Part.a)put(q.p,q.s*q.l/q.m,q.c[0],q.c[1],q.c[2],1);
  for(const h of sc.halos){const dx=h[0]-Cam.eye[0],dz=h[2]-Cam.eye[2],d=Math.hypot(dx,dz);if(d<46&&dx*Cam.F[0]+dz*Cam.F[2]>-2)put(h,h[3],h[4],h[5],h[6],h[7]*(1-d/46))}
  if(cnt){gl.uniformMatrix4fv(u.uM,false,IDM);gl.uniform4fv(u.uCol,[1,1,1,1]);gl.uniform1f(u.uR,1);gl.bindVertexArray(Part.vao);gl.bindBuffer(gl.ARRAY_BUFFER,Part.buf);gl.bufferSubData(gl.ARRAY_BUFFER,0,D,0,k);gl.drawArrays(gl.TRIANGLES,0,cnt*6)}
  gl.depthMask(true);gl.bindVertexArray(null);
}

// ---------- dzwiek ----------
const Snd={ctx:null,on:localStorage.getItem('mr_snd')!=='0',c:{},
  init(){if(this.ctx)return;try{const x=this.ctx=new(window.AudioContext||webkitAudioContext)(),r=x.sampleRate;this.g=x.createGain();this.g.connect(x.destination);this.g.gain.value=this.on?1:0;
    const mk=(n,l,f)=>{const N=l*r|0,b=x.createBuffer(1,N,r),d=b.getChannelData(0);for(let i=0;i<N;i++)d[i]=clamp(f(i/r,Math.random()*2-1),-1,1)*.6*Math.min(1,(N-i)/200);this.c[n]=b},{sin,exp,sign}=Math,T=6.2832;
    mk('punch',.16,(t,n)=>(n*.6+sin(t*420))*exp(-t*22));mk('shoot',.22,(t)=>sin(T*(900*t-1700*t*t))*exp(-t*14));mk('hit',.14,(t,n)=>(n*.5+sign(sin(t*1900))*.4)*exp(-t*28));
    mk('hurt',.25,(t,n)=>(n*.4+sin(t*520))*exp(-t*12));mk('boom',.8,(t,n)=>(n*.8+sin(t*240*exp(-t*3)))*exp(-t*5));mk('dash',.28,(t,n)=>n*sin(t/.28*3.14)*.6);mk('emp',.8,t=>sin(T*(90*t+500*t*t))*exp(-t*3.5));
    mk('click',.05,t=>sin(t*7000)*exp(-t*80));mk('loot',.4,t=>sin(T*t*(t<.12?660:t<.22?880:1320))*exp(-t*6));mk('level',1.1,t=>sin(T*t*(t<.15?523:t<.3?659:t<.45?784:1046))*exp(-t*2.5));
    // muzyka: 8 oscylatorow, dwa akordy na przemian
    [55,82.5,110,130.75,48.75,73.5,98,146.75].forEach((f,i)=>{const o=x.createOscillator(),g=x.createGain(),l=x.createOscillator(),a=x.createGain(),v=.045/(i%4+1);o.frequency.value=f;g.gain.value=v;l.frequency.value=1/16;a.gain.value=i<4?v:-v;l.connect(a).connect(g.gain);o.connect(g).connect(this.g);o.start();l.start()});
  }catch(e){this.ctx=null}},
  play(n,v=1){if(!this.ctx||!this.on)return;const s=this.ctx.createBufferSource(),g=this.ctx.createGain();s.buffer=this.c[n];g.gain.value=v*.7;s.connect(g).connect(this.g);s.start()},
  toggle(){this.on=!this.on;localStorage.setItem('mr_snd',this.on?'1':'0');if(this.g)this.g.gain.value=this.on?1:0}};
