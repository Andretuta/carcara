// Lua: relevo medido pela sonda LRO (LOLA), crateras pequenas procedurais, a cratera do impacto e a cortina de ejeção balística.
// Referencial da Lua: origem no alvo, sobre a esfera média; x leste, y para cima, z sul, em metros.
import { THREE, passeMat, u, textura, limita, suave, mist, semente } from './nucleo.js';
import { baseGeo, ladrilhos } from './planeta.js';

export const RL = 1737400, GRAV = 1.62, ALVO = [16.2, -64.0];
const PCG = `uvec3 pcg(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v; }
vec3 h3(ivec2 p,int s){ return vec3(pcg(uvec3(uint(p.x),uint(p.y),uint(s))))/4294967295.; }`;

// ---- ladrilho de crateras simples: tigela de .2 D, borda de .036 D, idades misturadas, N(>D) ~ D^-2. Altura em frações do lado do ladrilho
const F_CRAT = `precision highp float; precision highp int; in vec2 vUv; out vec4 o; ${PCG}
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.); return min(a,b)-h*h/(4.*k); }
void main(){ float H=0.,G=0.; const int NC[9]=int[9](8,13,21,34,55,89,144,233,377);
  for(int k=0;k<9;k++){ int n=NC[k]; float fn=float(n); vec2 g=vUv*fn; ivec2 c=ivec2(floor(g)); float add=0.,ins=0.,fr=0.;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ ivec2 i=c+ivec2(x,y); ivec2 m=ivec2((i.x%n+n)%n,(i.y%n+n)%n); vec3 r=h3(m,k*3+1), s=h3(m,k*3+2); if(s.x>(k<3?.38:.62)) continue;
      float D=mix(.42,1.,r.z*r.z)/2.5, id=1.-s.y*s.y*s.y; vec2 v=g-vec2(i)-.5-(r.xy-.5)*.75; float q=length(v)/(D*.5); q*=1.+.05*sin(atan(v.y,v.x)*3.+s.z*40.); if(q>3.4) continue;
      float A=.036-.2*(1.-q*q), B=.036*pow(max(q,.35),-3.)*smoothstep(3.4,1.6,q); float h=smin(A,B,mix(.012,.10,id))*mix(1.,.10,id); add+=h*D/fn; ins=max(ins,smoothstep(1.05,.7,q)*(1.-id*.9)); float j=1.-id; fr+=j*j*(smoothstep(1.25,.6,q)+.55*pow(max(q,1.),-2.2)*smoothstep(3.4,1.4,q)); }
    H=H*(1.-ins*.85)+add; G=G*(1.-ins*.6)+fr; }
  o=vec4(H,G,0.,1.); }`;
// ---- ladrilho de rocha: r = cristas, g = ondulação suave, b = trincas largas, a = trincas finas (1 na trinca)
const F_ROCHA = `precision highp float; precision highp int; in vec2 vUv; out vec4 o; ${PCG}
float gr(ivec2 i,int n,int s,vec2 f){ vec3 r=h3(ivec2((i.x%n+n)%n,(i.y%n+n)%n),s); float a=r.x*6.2831853; return dot(vec2(cos(a),sin(a)),f); }
float per(vec2 p,int n,int s){ p*=float(n); vec2 i=floor(p),f=p-i,w=f*f*f*(f*(f*6.-15.)+10.); ivec2 c=ivec2(i); return mix(mix(gr(c,n,s,f),gr(c+ivec2(1,0),n,s,f-vec2(1,0)),w.x),mix(gr(c+ivec2(0,1),n,s,f-vec2(0,1)),gr(c+ivec2(1,1),n,s,f-vec2(1,1)),w.x),w.y)*1.4; }
float trinca(vec2 p,int n,int s){ p*=float(n); ivec2 c=ivec2(floor(p)); float a=9.,b=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ ivec2 i=c+ivec2(x,y); vec3 r=h3(ivec2((i.x%n+n)%n,(i.y%n+n)%n),s); float d=length(vec2(i)+.12+.76*r.xy-p); if(d<a){ b=a; a=d; } else if(d<b) b=d; } return b-a; }
void main(){ vec2 w=vUv+.012*vec2(per(vUv,7,1),per(vUv,7,2))+.0035*vec2(per(vUv,29,3),per(vUv,29,4)); float r=0.,a=.5,pr=1.,s=0.,b=.5; int n=5,m=4;
  for(int i=0;i<8;i++){ float x=1.-abs(per(w+float(i)*.137,n,10+i)); x*=x; r+=a*x*pr; pr=clamp(x*1.35,0.,1.); a*=.52; n=n*2+1; } for(int i=0;i<7;i++){ s+=b*per(vUv,m,30+i); b*=.5; m=m*2+1; }
  float lg=.045+.11*clamp(s+.5,0.,1.); o=vec4(r,s*.5+.5,1.-smoothstep(lg*.25,lg,min(trinca(w,17,50),trinca(w+.3,31,51)*1.5+.02)),1.-smoothstep(.02,.12,trinca(w+.11,83,52))); }`;
// ---- filamentos: densidade da ejeção em função do azimute (x) e da velocidade de lançamento (y)
const F_FIL = `precision highp float; precision highp int; in vec2 vUv; out vec4 o; ${PCG}
float vn(vec2 p,int n,int s){ p.x*=float(n); vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); ivec2 c=ivec2(i);
  #define H(a,b) h3(ivec2(((c.x+a)%n+n)%n,c.y+b),s).x
  return mix(mix(H(0,0),H(1,0),f.x),mix(H(0,1),H(1,1),f.x),f.y); }
void main(){ float y=vUv.y; vec2 p=vec2(vUv.x+.004*(vn(vec2(vUv.x,y*3.),40,9)-.5),0.); float a=vn(vec2(p.x,y*1.6),17,1),b=vn(vec2(p.x,y*2.2),47,2),c=vn(vec2(p.x,y*3.1),131,3),d=vn(vec2(p.x,y*5.),367,4),e=vn(vec2(p.x,y*8.),1021,5);
  float f=(.10+1.5*pow(a,2.)*(.25+1.2*b*b)+.6*pow(b*c,1.3))*(.35+1.3*pow(c*.55+d*.45,1.8)*1.6)*(.55+.9*pow(e*.6+d*.4,1.5))+.55*pow(c*d,3.); o=vec4(f*1.5,vn(vec2(vUv.x,y*1.3),9,7)*.6+vn(vec2(vUv.x,y*2.),23,8)*.4,d,e); }`;

const G_BSP = `float bsp(sampler2D t,vec2 uv,vec2 n){ vec2 p=uv*n-.5,i=floor(p),f=p-i,q=1.-f,w0=q*q*q/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3,a=(i-.5+w1/g0)/n,b=(i+1.5+w3/g1)/n; return (textureLod(t,a,0.).r*g0.x+textureLod(t,vec2(b.x,a.y),0.).r*g1.x)*g0.y+(textureLod(t,vec2(a.x,b.y),0.).r*g0.x+textureLod(t,b,0.).r*g1.x)*g1.y; }`;
const G_LOLA = `uniform sampler2D tMunH,tRegH; uniform mat3 uGeoL;
${G_BSP}
vec2 ll(vec3 d){ vec3 e=uGeoL*d; return vec2(atan(e.y,e.x),asin(clamp(e.z,-1.,1.)))*57.29578; }
float lola(vec3 d,float f){ vec2 l=ll(d), r=vec2(l.x+104.,50.-l.y)/60., b=min(r,1.-r); float k=smoothstep(0.,.03,min(b.x,b.y)), h=k<1.?textureLod(tMunH,vec2(l.x/360.+.5,.5-l.y/180.),log2(max(f/1895.,1.))).r:0.; if(k>0.) h=mix(h,f<700.?bsp(tRegH,r,vec2(3840.)):textureLod(tRegH,r,log2(f/474.)).r,k); return h; }`;
const F_BASE = `precision highp float; in vec2 vUv; out vec4 o; ${G_LOLA} void main(){ vec2 p=(vUv*2.-1.)*700000./${RL}.; o=vec4(lola(vec3(p.x,sqrt(1.-dot(p,p)),p.y),300.),0.,0.,1.); }`;

// ---- cratera complexa de 120 km: piso de 72 km derretido, paredes em degraus, pico central, manto de ejeção
const F_IMP = `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tBase,tRoc; const float LI=150000.;
vec4 rz(vec2 q){ return textureLod(tRoc,q,0.); }
void main(){ vec2 p=(vUv*2.-1.)*LI; float r=length(p), f=atan(p.y,p.x)/6.2831853, lr=log(max(r,2000.)/60000.);
  float nA=rz(vec2(f,.17)).g, nB=rz(vec2(f*3.,.61)).g, nC=rz(vec2(f*2.+lr*.13,lr*.5+.4)).g; float Rr=60000.*(1.+.16*(nA-.5)+.07*(nB-.5)), q=r/Rr;
  vec4 a=rz(p/61000.+.21), b=rz(p/17000.+.63), c=rz(p/5200.+.37); float cr=a.r*.55+b.r*.3+c.r*.15, qf=.60+.12*(nC-.5)+.05*(a.g-.5);
  float w=clamp((q-qf)/(1.-qf),0.,1.), t=w*4.4+(nC-.5)*2.6+(b.g-.5)*.6, i=floor(t), g=t-i; float deg=(i+smoothstep(.42,1.,g)-.13*sin(3.14159*min(g/.42,1.)))/4.4, pw=mix(clamp(deg,0.,1.12),w*w*(3.-2.*w),.32); pw=mix(pw,w,smoothstep(.86,1.,w)*.4)*smoothstep(0.,.06,w);
  float h=q<1.?mix(-4300.,1500.,pw):1500.*pow(q,-3.3);                                     // perfil: piso, degraus, borda
  float cava=rz(vec2(f*5.,lr*.22+.1)).r, man=smoothstep(2.4,1.05,q)*step(1.,q); h+=man*(cava-.55)*820.*pow(q,-2.6)+man*(cr-.55)*300.*pow(q,-3.2); h+=(1.-step(1.,q))*smoothstep(.0,.25,w)*(cr-.55)*1150.;
  float pk=0.; for(int k=0;k<7;k++){ float an=float(k)*2.39996+.7, rk=k==0?0.:2600.+1050.*float(k); vec2 v=p-vec2(cos(an),sin(an)*.8)*rk; float L=mix(8200.,3600.,float(k)/6.), H=mix(3300.,1400.,float(k)/6.); float x=max(0.,1.-length(v+vec2(a.g-.5,b.g-.5)*2600.)/L); pk=max(pk,H*pow(x,1.15)*(.25+1.5*cr*(.5+.8*b.r))); }
  float ilha=smoothstep(.70,.86,a.r*.6+b.r*.4)*smoothstep(.30,.55,q)*(1.-step(qf,q)); h=q<qf?max(h+(a.g-.5)*50.,max(-4300.+pk-260.,-4300.+ilha*520.*(.4+cr)-90.)):h;
  float nivel=h+4300., piso=(1.-smoothstep(qf-.004,qf+.012,q))*(1.-smoothstep(20.,130.,nivel));
  float poca=smoothstep(.10,.18,g)*(1.-smoothstep(.36,.46,g))*smoothstep(.53,.62,a.g*.5+b.g*.5)*step(qf,q)*step(q,.97), esc=smoothstep(.60,.78,rz(vec2(f*9.,lr*.9+.3)).r)*smoothstep(1.4,1.02,q)*step(1.,q)*smoothstep(.5,.62,a.g);
  float calor=max(piso,max(poca*.86,esc*.6)); calor=max(calor,smoothstep(.10,.0,w)*step(qf,q)*.5*b.r);
  float rug=mix(q<1.?1.:.05+.55*smoothstep(1.5,1.,q),.02,max(piso,poca)); float apaga=1.-smoothstep(1.1,2.2,q+(a.g-.5)*.9);
  float alb=q<1.?mix(.62+.5*(cr-.4),.10,max(piso,poca)):mix(.30,.72,smoothstep(1.9,1.,q))*(.5+.95*cava);
#ifdef MASCARA
  o=vec4(rug,apaga,calor,clamp(alb,0.,1.));
#else
  float hb=textureLod(tBase,p/1400000.+.5,0.).r, ref=textureLod(tBase,vec2(.5),7.).r; o=vec4(h-(hb-ref)*(1.-smoothstep(.95,1.7,q)),0.,0.,1.);
#endif
}`;

// ---- cortina de ejeção: a cada altura, onde estão agora os pedaços lançados (raio, espessura, opacidade, linha do filamento)
export const G_CORT = `
uniform sampler2D tLoc,tFil; uniform vec4 uCo;   // altura máxima, ligada, raio máximo, ruído
float altL(vec3 q){ return (dot(q.xz,q.xz)+q.y*q.y+${2 * RL}.*q.y)/(length(vec3(q.x,q.y+${RL}.,q.z))+${RL}.); }
vec4 locC(float a){ return textureLod(tLoc,vec2(sqrt(clamp(a/uCo.x,0.,1.))*.99609+.00195,.5),0.); }
float densC(vec3 q,vec4 l,float lod,float a){ float r=length(q.xz), f=atan(q.z,q.x)/6.2831853; vec4 n=textureLod(tFil,vec2(f,l.w),lod); float x=(r-l.x*(1.+.12*(n.g-.5)))/(l.y*(.7+.6*n.r)), tp=uCo.x*(.16+.80*min(n.r,1.)); return l.z*exp(-.5*x*x)*n.r*(1.-smoothstep(tp*.35,tp,a)); }
float sombraC(vec3 q,vec3 S,float jit){ if(uCo.y<=0.) return 1.; float od=0.,t=0.; for(int i=0;i<26;i++){ vec3 p=q+S*t; float a=altL(p); if(a>uCo.x) break; vec4 l=locC(max(a,0.)); float r=length(p.xz), dt=clamp(.42*abs(r-l.x),l.y*.55,26000.); vec3 pm=p+S*dt*jit; float am=altL(pm); od+=densC(pm,locC(max(am,0.)),2.,am)*dt; t+=dt; if(r>uCo.z*1.2&&dot(p.xz,S.xz)>0.) break; } return exp(-od); }
`;

const G_TERR = `
uniform sampler2D tBase,tImpH,tImpM,tCrat,tRoc; uniform vec4 uImp;   // escala da cratera, calor, alcance dos raios, brilho dos raios
const float RL=${RL}.;
vec2 plano(vec3 q){ return q.xz*(RL/length(vec3(q.x,q.y+RL,q.z))); }
#ifdef GLOBO
${G_LOLA}
#endif
vec4 impM(vec2 p){ if(uImp.x<=0.) return vec4(0); vec2 q=p/uImp.x/300000.+.5, b=min(q,1.-q); return textureLod(tImpM,q,0.)*smoothstep(0.,.04,min(b.x,b.y)); }
float impH(vec2 p,float f){ if(uImp.x<=0.) return 0.; vec2 q=p/uImp.x/300000.+.5, b=min(q,1.-q); return textureLod(tImpH,q,log2(max(f/uImp.x/73.,1.))).r*uImp.x*smoothstep(0.,.04,min(b.x,b.y)); }
const mat2 G1=mat2(.8,.6,-.6,.8);
// relevo usado na malha e nas sombras (filtro isotrópico de largura f)
float relevo(vec2 p,float f,vec4 m){
#ifdef GLOBO
  float h=lola(vec3(p.x,sqrt(max(RL*RL-dot(p,p),0.)),p.y)/RL,f);
#else
  float h=textureLod(tBase,p/1400000.+.5,log2(max(f/342.,1.))).r+impH(p,f);
#endif
  float k=1.-m.g; if(f<2500.&&k>0.) h+=k*textureLod(tCrat,p/47000.,log2(max(f/11.5,1.))).r*47000.; if(f<500.&&k>0.) h+=k*textureLod(tCrat,G1*p/11000.+.31,log2(max(f/2.7,1.))).r*11000.;
  if(m.r>0.&&f<1500.) h+=m.r*((textureLod(tRoc,p/9100.+.13,log2(max(f/2.2,1.))).r-.55)*330.+(f<300.?(textureLod(tRoc,G1*p/2300.,log2(max(f/.56,1.))).r-.55)*75.:0.)); return h; }
`;
const V_TERR = `${G_TERR}
uniform vec3 uN,uE1,uE2,uCamL; uniform vec4 uFx,uFy; uniform float uH,uPas; out vec3 vP,vC;
void main(){ float a=mix(uFx.z,uFx.w,position.x), b=position.y, th; if(b<=uFy.x){ float ps=mix(uFx.x,uFx.y,b/max(uFy.x,1e-6)); th=asin(min(1.,(RL+uH)/RL*sin(ps)))-ps; } else th=mix(uFy.y,uFy.z,(b-uFy.x)/(1.-uFy.x));
  vec3 t=cos(a)*uE1+sin(a)*uE2, d=uN*cos(th)+t*sin(th); vec2 p=RL*d.xz; float s2=sin(th*.5), ds=length(vec2(uH+RL*2.*s2*s2,RL*sin(th))), f=ds*uPas; vec4 m=impM(p);
#ifdef GLOBO
  float h=lola(d,f);
#else
  float h=relevo(p,f,m);
#endif
  vC=uN*((h-uH)-(RL+h)*2.*s2*s2)+t*((RL+h)*sin(th)); vP=uCamL+vC; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*vC,1.); }`;
const F_TERR = `precision highp float; ${G_TERR}${G_CORT}
in vec3 vP,vC; out vec4 o; uniform sampler2D tCorM,tCorR; uniform vec3 uSol,uE; uniform vec4 uAmbL,uMag,uCla; uniform vec3 uJit; uniform float uPixT;
#ifndef GLOBO
uniform mat3 uGeoL; vec2 ll(vec3 d){ vec3 e=uGeoL*d; return vec2(atan(e.y,e.x),asin(clamp(e.z,-1.,1.)))*57.29578; }
#endif
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
vec3 planck(float T){ return vec3(1.,.394,.0705)*exp(-vec3(23587.,26208.,30744.)*(1./T-1./1800.)); }
#ifdef GLOBO
float hG(vec3 d,float f){ return lola(d,f); }
#endif
void main(){
  vec3 q0=vec3(vP.x,vP.y+RL,vP.z), N0=normalize(q0), d=normalize(vC); float dist=length(vC), pe=dist*uPixT; vec2 p=RL*N0.xz, gx=dFdx(p), gy=dFdy(p); vec4 m=impM(p); vec2 l=ll(N0);
  vec3 X0=normalize(vec3(1,0,0)-N0*N0.x), Z0=normalize(vec3(0,0,1)-N0*N0.z); float cs=max(dot(-d,N0),.05), f=max(pe/sqrt(cs)*.9,3.), e=f;
#ifdef GLOBO
  vec3 Y=abs(N0.y)<.4?vec3(0,1,0):vec3(0,0,1); X0=normalize(cross(Y,N0)); Z0=cross(X0,N0); e=max(f,500.); vec2 g=vec2(hG(normalize(N0+X0*e/RL),e)-hG(normalize(N0-X0*e/RL),e),hG(normalize(N0+Z0*e/RL),e)-hG(normalize(N0-Z0*e/RL),e))/(2.*e); { float k=smoothstep(1100000.,500000.,length(p))*step(0.,N0.y)*(1.-smoothstep(300.,1500.,f)); if(k>0.){ vec2 E=vec2(max(f,60.),0.); g+=k*vec2(textureLod(tCrat,(p+E)/47000.,log2(max(f/11.5,1.))).r-textureLod(tCrat,(p-E)/47000.,log2(max(f/11.5,1.))).r,textureLod(tCrat,(p+E.yx)/47000.,log2(max(f/11.5,1.))).r-textureLod(tCrat,(p-E.yx)/47000.,log2(max(f/11.5,1.))).r)*47000./(2.*E.x)*vec2(X0.x>0.?1.:-1.,1.); } }
#else
  vec2 E=vec2(e,0.); vec2 g=vec2(relevo(p+E,f,m)-relevo(p-E,f,m),relevo(p+E.yx,f,m)-relevo(p-E.yx,f,m))/(2.*e);
#endif
  vec3 N=normalize(N0-X0*g.x-Z0*g.y);
  // sombra do próprio relevo: caminha em direção ao sol
  float mu0=dot(N,uSol), som=1., ru=fract(ign(gl_FragCoord.xy)+uJit.z), h0=altL(vP);
  if(mu0>0.){ float s=max(f*1.4,8.), kk=pow(90000./s,1./float(PASSOS_SOM)), mn=1.; s*=pow(kk,ru); vec3 b0=vP+N0*f*.35;
    for(int i=0;i<PASSOS_SOM;i++){ vec3 q=b0+uSol*s; float a=altL(q); if(a>9500.) break; float fs=max(f,s*.045);
#ifdef GLOBO
      float hh=hG(normalize(vec3(q.x,q.y+RL,q.z)),fs);
#else
      vec2 pq=plano(q); float hh=relevo(pq,fs,impM(pq));
#endif
      mn=min(mn,(a-hh)/(s*.0062+f*.25)); if(mn<-1.) break; s*=kk; } som=smoothstep(-1.,1.,mn); }
  else som=0.;
#ifndef GLOBO
  som*=sombraC(vP,uSol,ru);
#endif
  // refletância da poeira lunar: Lunar-Lambert com realce de oposição
  vec3 cr=mix(texture(tCorM,vec2(l.x/360.+.5,l.y/180.+.5)).rgb,vec3(0),0.); vec2 ur=vec2(l.x+104.,l.y+10.)/60., br=min(ur,1.-ur); float kr=smoothstep(0.,.03,min(br.x,br.y)); if(kr>0.) cr=mix(cr,texture(tCorR,ur).rgb,kr); cr*=uAmbL.w;
  vec2 cc=textureGrad(tCrat,p/47000.,gx/47000.,gy/47000.).rg, cd=textureGrad(tCrat,G1*p/11000.+.31,G1*gx/11000.,G1*gy/11000.).rg; float fresco=(cc.g+cd.g*.7)*(1.-m.g); vec4 ro=textureGrad(tRoc,p/9100.+.13,gx/9100.,gy/9100.); cr*=1.+.55*min(fresco,1.4)+.16*(ro.g-.5);
  float r=length(p), fi=atan(p.y,p.x)/6.2831853, R6=60000.*max(uImp.x,.01); if(uImp.w>0.){ vec4 n=textureLod(tFil,vec2(fi,.42+.11*log(max(r,1000.)/60000.)),0.); float ra=smoothstep(uImp.z*1.02,uImp.z*.9,r)*pow(max(r/R6,1.),-1.15)*pow(n.r,1.7)*uImp.w; cr=mix(cr,vec3(.20,.194,.185),clamp(ra,0.,.8)*(1.-m.g*.5)); }
  cr=mix(cr,vec3(.205,.198,.187)*(m.a+.08)*(.7+.65*ro.r),smoothstep(0.,.7,m.g)*.92);
  float mu=max(dot(N,-d),.03), al=acos(clamp(dot(uSol,-d),-1.,1.)), L=clamp(1.-1.09*al+.79*al*al-.275*al*al*al,0.,1.), opo=(1.+.45*exp(-al/.075))*(1.-.16*al);
  vec3 c=cr*uE/3.14159*max(mu0,0.)*som*(2.*L/(max(mu0,0.)+mu+.03)+(1.-L))*opo;
  c+=cr*uAmbL.rgb*(.55+.45*dot(N,N0));
  // luz do clarão e do magma: fonte sobre o centro da cratera
  { vec3 v=vec3(0,uCla.w,0)-vP; float d2=dot(v,v); c+=cr/3.14159*uCla.rgb*max(dot(N,v)/sqrt(d2),0.)/(d2*1e-10+.004); }
  { vec3 v=vec3(0,2500.,0)-vP; float d2=dot(v,v); c+=cr/3.14159*uMag.rgb*max(dot(N,v)/sqrt(d2)+.15,0.)/(d2*1e-9+1.1)*smoothstep(1.35,.95,r/R6); }
#ifndef GLOBO
  if(m.b>.004&&uImp.y>0.){ // rocha derretida: crosta escura com trincas acesas
    vec4 t1=textureGrad(tRoc,p/15500.+.4,gx/15500.,gy/15500.), t2=textureGrad(tRoc,G1*p/4100.+.7,G1*gx/4100.,G1*gy/4100.); vec2 pc=p/52000.+.8; float corr=smoothstep(.46,.70,textureLod(tRoc,pc,1.).g+.10*(t1.g-.5)), vivo=clamp(uImp.y*1.5-.75+corr*.8+(t1.r-.5)*.5,0.,1.);
    vec3 crosta=planck(mix(1040.,1330.,t2.g*t1.r*1.5)), aceso=planck(mix(1560.,1880.,clamp(t1.r*.9+t2.r*.3,0.,1.))), fenda=planck(1960.); vec3 mg=mix(crosta,aceso,smoothstep(.25,.95,vivo)); mg=mix(mg,fenda,clamp(t1.b*(.55+.6*corr)+(t2.b*.42+t2.a*.16)*(.35+corr),0.,1.)*.92);
    float k=smoothstep(.03,.5,m.b); c=mix(c,c*.3,k)+mg*uMag.w*k*k; }
#endif
  o=vec4(max(c,0.),0.); }`;

// ---- céu da Lua para a composição: estrelas, Terra e, como reserva, a esfera lisa da Lua (reflexos da nave)
export const G_CEULUA = `
uniform vec3 uOrg,uTeD,uTe1,uTe2; uniform mat3 uTeG; uniform vec4 uTeP; uniform sampler2D tMu,tNM; uniform vec3 uLuaA; uniform vec4 uVap,uVaC;
vec3 terraCeu(vec3 d,inout vec3 c){ float s=uTeP.x; vec2 q=vec2(dot(d,uTe1),dot(d,uTe2))/s; float r=length(q); if(dot(d,uTeD)<0.||r>1.35) return c; float px=uPix/s;
  if(r<1.){ float z=sqrt(1.-r*r); vec3 n=normalize(uTe1*q.x+uTe2*q.y-uTeD*z), e=uTeG*n; vec2 l=vec2(atan(e.y,e.x)/6.2831853+.5,asin(clamp(e.z,-1.,1.))/3.14159265+.5); float lod=log2(max(px/max(z,.08)*16384./6.2831853,1.)); vec3 t=textureLod(tMu,l,lod).rgb; float nu=textureLod(tNM,l,max(lod-1.,0.)).r, mu=dot(n,uSol), dia=smoothstep(-.08,.25,mu);
    t=mix(t*1.5,vec3(.012,.035,.085),smoothstep(1.2,1.8,(t.b+.0002)/(t.g+.0007))*.6); vec3 L=mix(t,vec3(.78),pow(nu,.8)*.95)*max(mu,0.)*uE/3.14159; float at=pow(1.-z,2.2); L=mix(L,vec3(.20,.42,.95)*uE/3.14159*.62*dia,.16+.62*at); c=mix(c,L*uTeP.y,smoothstep(1.,1.-1.5*px,r)); }
  float ha=exp(-max(r-1.,0.)*95.)*smoothstep(1.-2.*px,1.,r); vec3 n=normalize(uTe1*q.x+uTe2*q.y); c+=vec3(.16,.40,1.)*uE*.11*ha*smoothstep(-.25,.4,dot(n,uSol))*uTeP.y; return c; }
vec3 fundo(vec3 ro,vec3 d,out float t){ t=1e7; vec3 q=uCam+uOrg+vec3(0,${RL}.,0); float b=dot(q,d), D=${RL}.*${RL}.-dot(q-b*d,q-b*d); if(D>0.&&b<0.){ vec3 n=normalize(q+d*(-b-sqrt(D))); return uLuaA*uE/3.14159*max(dot(n,uSol),0.); } vec3 c=CEU_FUNDO(d); terraCeu(d,c); return c; }
`;
export const G_VOLLUA = `${G_CORT}
uniform vec3 uMagV; uniform vec4 uClaV;
void volume(vec3 ro,vec3 d,float tmax,float jit,out vec3 L,out float T){ L=vec3(0); T=1.; vec3 q=ro+uOrg;
  // bolha de vapor incandescente: casca que se expande e apaga
  if(uVap.x>0.){ float R=uVap.x; vec2 e=esfera(q,d,R*1.7); float a=max(e.x,0.), z=min(e.y,tmax); if(e.x<1e8&&z>a){ float ds=(z-a)/20.; vec3 s=vec3(0); for(int i=0;i<20;i++){ vec3 p=q+d*(a+ds*(float(i)+jit)); float r=length(p)/R; s+=mix(vec3(1.,.42,.13),vec3(1.,.93,.86),exp(-r*r*3.5))*exp(-r*r*2.6)*smoothstep(-.03,.12,altL(p)/R); } L+=uVaC.rgb*s*ds/R; } }
  if(uCo.y<=0.) return; float Rb=length(vec2(uCo.x,uCo.z))*1.05; vec2 e=esfera(q,d,Rb); if(e.y<=0.||e.x>1e8) return; float t=max(e.x,0.), t1=min(e.y,tmax); if(t1<=t) return; float c=dot(d,uSol), fa=.62*(1.-.09)/pow(1.09-.6*c,1.5)+.38*(1.-.36)/pow(1.36-1.2*c,1.5); vec3 sol=uE*fa/12.566;
  t+=jit*2000.;
  for(int i=0;i<150;i++){ if(t>t1||T<.006) break; vec3 p=q+d*t; float a=altL(p); if(a>uCo.x){ t+=max((a-uCo.x)*.7,3000.); continue; } if(a<-6000.) break; vec4 l=locC(max(a,0.)); float r=length(p.xz), di=abs(r-l.x*(1.+.12*(textureLod(tFil,vec2(atan(p.z,p.x)/6.2831853,l.w),2.).g-.5))), dt=clamp(.5*(di-1.6*l.y),l.y*.22,45000.); dt=min(dt,t1-t+1.);
    if(di<4.2*l.y){ vec3 pm=p+d*dt*jit; float am=altL(pm); vec4 lm=locC(max(am,0.)); float s=densC(pm,lm,0.,am); { float n1=textureLod(uDet,vec3(pm.x,am,pm.z)/74000.,0.).g, n2=textureLod(uDet,vec3(pm.x,am,pm.z)/17000.+.4,0.).g; s*=max(0.,(n1*.6+n2*.55-.18)*2.1); } if(s>1e-9){
      float od=0.,u=l.y*.35; for(int j=0;j<6;j++){ vec3 w=pm+uSol*u; float aw=altL(w); if(aw>uCo.x) break; od+=densC(w,locC(max(aw,0.)),1.,aw)*u*.75; u*=1.9; }
      vec3 S=sol*(exp(-od)+.32*exp(-od*.3)+.05)+uAmbCima*.10; vec3 v=vec3(0,3000.,0)-pm; float d2=dot(v,v), den=sqrt(d2); float ot=densC(pm+v/den*l.y*1.2,lm,1.,am)*l.y*.8; S+=uMagV/(d2*1e-9+.8)*(.25+.75*exp(-ot)); S+=uClaV.rgb/(d2*1e-10+.01)*exp(-ot*.6);
      float Te=exp(-s*dt); L+=T*S*(1.-Te); T*=Te; } }
    t+=dt; }
}
`;

async function relevoBin(url, w, h, nuc) {
  const a = new Uint16Array(await (await fetch(url)).arrayBuffer()), f = new Float32Array(w * h); for (let i = 0; i < f.length; i++) f[i] = a[i] * .5 - 10000;
  const t = new THREE.DataTexture(f, w, h, THREE.RedFormat, THREE.FloatType); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; nuc.r.initTexture(t); t.image = { data: null, width: w, height: h }; return t;
}

export class Lua {
  static async cria(f) {
    const nuc = f.nuc, A = 'assets/lua/', L = new Lua(); L.nuc = nuc; const assa = (frag, uni, w, h, o, defs) => { const rt = nuc.rt(w, h, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: nuc.anis, ...o }), m = passeMat(frag, uni, defs); nuc.passe(m, rt, { ladr: 16 }); m.dispose(); nuc.espera(); return rt.texture; };
    const tMunH = await relevoBin(A + 'relevo_mundo.bin', 5760, 2880, nuc), tRegH = await relevoBin(A + 'relevo_regiao.bin', 3840, 3840, nuc), uGeoL = u(baseGeo(...ALVO)), fl = { type: THREE.FloatType }, bd = { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping };
    const tCrat = assa(F_CRAT, {}, 4096, 4096, { ...fl, format: THREE.RGFormat }), tRoc = assa(F_ROCHA, {}, 4096, 4096, {}), tFil = assa(F_FIL, {}, 4096, 256, { wrapT: THREE.ClampToEdgeWrapping });
    const tBase = assa(F_BASE, { tMunH: u(tMunH), tRegH: u(tRegH), uGeoL }, 4096, 4096, { ...fl, format: THREE.RedFormat, ...bd }), ui = { tBase: u(tBase), tRoc: u(tRoc) };
    const tImpH = assa(F_IMP, ui, 4096, 4096, { ...fl, format: THREE.RedFormat, ...bd }), tImpM = assa(F_IMP, ui, 4096, 4096, { type: THREE.UnsignedByteType, ...bd }, { MASCARA: 1 });
    const tCorM = await textura(A + 'mundo.jpg', nuc, { srgb: true }), tCorR = await textura(A + 'regiao.jpg', nuc, { srgb: true, repete: false });
    L.loc = new Float32Array(256 * 4); L.tLoc = new THREE.DataTexture(L.loc, 256, 1, THREE.RGBAFormat, THREE.FloatType); L.tLoc.minFilter = L.tLoc.magFilter = THREE.LinearFilter;
    L.uni = { tMunH: u(tMunH), tRegH: u(tRegH), uGeoL, tCrat: u(tCrat), tRoc: u(tRoc), tFil: u(tFil), tBase: u(tBase), tImpH: u(tImpH), tImpM: u(tImpM), tCorM: u(tCorM), tCorR: u(tCorR), tLoc: u(L.tLoc), uCo: u(new THREE.Vector4(1, 0, 1, 0)), uImp: u(new THREE.Vector4()), uSol: f.ceu.uni.uSol, uE: f.ceu.uni.uE,
      uN: u(new THREE.Vector3()), uE1: u(new THREE.Vector3()), uE2: u(new THREE.Vector3()), uCamL: u(new THREE.Vector3()), uFx: u(new THREE.Vector4()), uFy: u(new THREE.Vector4()), uH: u(0), uPas: u(.001), uPixT: u(.001), uAmbL: u(new THREE.Vector4(.05, .06, .08, .42)), uMag: u(new THREE.Vector4()), uCla: u(new THREE.Vector4()), uJit: u(new THREE.Vector3()) };
    const nu = 2200, nv = 1200, pos = new Float32Array(nu * nv * 3), ix = new Uint32Array((nu - 1) * (nv - 1) * 6); for (let j = 0, k = 0; j < nv; j++) for (let i = 0; i < nu; i++) { pos[k++] = i / (nu - 1); pos[k++] = j / (nv - 1); k++; } for (let j = 0, k = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) { const a = j * nu + i; ix[k++] = a; ix[k++] = a + 1; ix[k++] = a + nu; ix[k++] = a + 1; ix[k++] = a + nu + 1; ix[k++] = a + nu; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(ix, 1)); L.nu = nu; L.nv = nv;
    const mat = (globo) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: L.uni, vertexShader: 'precision highp float; precision highp sampler2D;\n' + V_TERR, fragmentShader: F_TERR, defines: globo ? { GLOBO: 1, PASSOS_SOM: 34 } : { PASSOS_SOM: 60 }, side: THREE.DoubleSide });
    L.perto = mat(false); L.globo = mat(true); L.obj = new THREE.Mesh(g, L.perto); L.obj.frustumCulled = false; L.org = new THREE.Vector3(); return L;
  }
  // opções da composição: céu com a Terra e a cortina volumétrica
  async opComp() {
    const nuc = this.nuc, A = 'assets/terra/'; this.tMu ??= await ladrilhos(nuc, ['O', 'L'].map((k) => `${A}mundo_${k}.jpg`), 8192, 2, 1, { srgb: true }); this.tNM ??= await textura(A + 'nuvens.jpg', nuc);
    const v = () => new THREE.Vector3(), w = () => new THREE.Vector4(); this.uc = { uOrg: u(this.org), uTeD: u(v()), uTe1: u(v()), uTe2: u(v()), uTeG: u(new THREE.Matrix3()), uTeP: u(new THREE.Vector4(.0175, 1, 0, 0)), tMu: u(this.tMu), tNM: u(this.tNM), uLuaA: u(new THREE.Vector3(.105, .101, .096)), uVap: u(w()), uVaC: u(w()), uMagV: u(v()), uClaV: u(w()), tLoc: this.uni.tLoc, tFil: this.uni.tFil, uCo: this.uni.uCo };
    return { semAtm: true, fundo: G_CEULUA, volume: G_VOLLUA, uniforms: this.uc };
  }
  // Terra no céu: direção (nos eixos da Lua), raio angular e o ponto do globo virado para nós
  poeTerra(dir, raio, lat, lon, gira = 0) {
    const q = this.uc, d = dir.clone().normalize(), n = new THREE.Vector3(0, 0, -1).addScaledVector(d, d.z).normalize(), x = n.clone().cross(d).negate(); q.uTeD.value.copy(d); const a = n.clone().applyAxisAngle(d, gira), b = d.clone().cross(a); q.uTe2.value.copy(a); q.uTe1.value.copy(b); q.uTeP.value.x = Math.sin(raio * Math.PI / 180);
    // geográfico = R · vetor: zênite do ponto (lat, lon) ↔ −d, norte ↔ a, leste ↔ b
    const B = baseGeo(lat, lon), L = new THREE.Matrix3().set(b.x, b.y, b.z, -d.x, -d.y, -d.z, -a.x, -a.y, -a.z); q.uTeG.value.multiplyMatrices(B, L); void x;
  }
  // liga a malha ao que a câmera vê: anéis uniformes na tela até o horizonte, mais uma faixa além dele
  ajusta(cam, h) {
    const q = this.uni, V3 = THREE.Vector3, c = new V3().copy(cam.position).add(this.org); q.uCamL.value.copy(c); const n = new V3(c.x, c.y + RL, c.z), H = n.length() - RL; n.normalize(); cam.updateMatrixWorld(true); const f = new V3(0, 0, -1).transformDirection(cam.matrixWorld);
    const e1 = f.clone().addScaledVector(n, -f.dot(n)); if (e1.lengthSq() < 1e-6) e1.set(0, 0, -1).addScaledVector(n, n.z); e1.normalize(); const e2 = n.clone().cross(e1).negate(); let a0 = 9, a1 = -9, p0 = 9, p1 = 0; const ty = Math.tan(cam.fov * Math.PI / 360) * 1.04, tx = ty * cam.aspect, d = new V3();
    for (let i = 0; i <= 96; i++) { const k = i / 24, s = Math.floor(k) % 4, x = k - Math.floor(k), [X, Y] = [[-1 + 2 * x, -1], [1, -1 + 2 * x], [1 - 2 * x, 1], [-1, 1 - 2 * x]][s]; d.set(X * tx, Y * ty, -1).transformDirection(cam.matrixWorld); const ps = Math.acos(limita(-d.dot(n), -1, 1)), a = Math.atan2(d.dot(e2), d.dot(e1)); p0 = Math.min(p0, ps); p1 = Math.max(p1, ps); if (ps < Math.PI / 2 + .3) { a0 = Math.min(a0, a); a1 = Math.max(a1, a); } }
    d.copy(n).negate().applyQuaternion(cam.quaternion.clone().invert()); if (d.z < 0 && Math.abs(d.x / d.z) < tx * 1.1 && Math.abs(d.y / d.z) < ty * 1.1) { p0 = 0; a0 = -Math.PI; a1 = Math.PI; }
    const hz = Math.asin(RL / (RL + H)), thH = Math.PI / 2 - hz, sk = (RL + H) / RL, th = (p) => Math.asin(Math.min(1, sk * Math.sin(p))) - p, folga = limita(7000 / H, .015, .22); p0 = Math.max(0, p0 - folga); if (p0 < .12) { p0 = 0; if (folga > .1) { a0 = Math.min(a0, -2.2); a1 = Math.max(a1, 2.2); } } let p = p1 + folga * .6, split = 1, tA = 0, tB = 0;
    if (p > hz - .004) { tA = Math.max(thH * .35, thH - .032); let lo = 0, hi = hz; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; th(m) < tA ? lo = m : hi = m; } p = lo; tB = thH + Math.min(.085, thH * .6 + .02); split = p0 < p ? .84 : 0; }
    const ma = (a1 - a0) * .03 + .01; q.uFx.value.set(p0, p, Math.max(-Math.PI, a0 - ma), Math.min(Math.PI, a1 + ma)); q.uFy.value.set(split, tA, tB, 0); q.uN.value.copy(n); q.uE1.value.copy(e1); q.uE2.value.copy(e2); q.uH.value = H; q.uPas.value = Math.max((a1 - a0) / this.nu, (p - p0) / this.nv / .84); q.uPixT.value = 2 * Math.tan(cam.fov * Math.PI / 360) / h; return H;
  }
  // Física da cortina no instante tau (s): cada pedaço sai do raio x com velocidade v(x) e voa em parábola na gravidade lunar
  cortina(tau) {
    const q = this.uni.uCo.value, D = this.loc; this.tau = tau; if (tau <= 0) { q.y = 0; return; }
    const pts = trajetorias(tau); if (pts.length < 4) { q.y = 0; return; } const zM = Math.max(9000, pts[0].z), rM = pts[0].r; let j = pts.length - 1;
    for (let i = 0; i < 256; i++) { const z = zM * (i / 255) ** 2; while (j > 0 && pts[j - 1].z < z) j--; const a = pts[j], b = pts[Math.max(0, j - 1)], k = b.z > a.z ? limita((z - a.z) / (b.z - a.z)) : 0; const o = i * 4; D[o] = mist(a.r, b.r, k); D[o + 1] = mist(a.s, b.s, k); D[o + 2] = mist(a.o, b.o, k) * suave(1, .72, i / 255); D[o + 3] = mist(a.y, b.y, k); }
    this.tLoc.needsUpdate = true; q.set(zM, 1, rM, 0);
  }
}

// escala de crateras (Housen/Holsapple): raio transiente 36 km, abertura em ~2 min, v ∝ x^(−1/μ), lançamento perto de 45°
export const RT = 36000, MU = .45, TF = .8 * Math.sqrt(RT / GRAV);
export const lanca = (k) => ({ x: k * RT, v: .62 * Math.sqrt(GRAV * RT) * Math.pow(k, -1 / MU) * Math.pow(1 - k, .25), T: TF * Math.pow(k, (1 + MU) / MU), a: (52 - 9 * k) * Math.PI / 180 });
export function trajetorias(tau) {
  const n = 420, l = []; for (let i = 0; i < n; i++) { const k = mist(.30, .985, i / (n - 1)), p = lanca(k), d = tau - p.T; if (d <= 0) continue; const r = p.x + p.v * Math.cos(p.a) * d, y = p.v * Math.sin(p.a) * d - .5 * GRAV * d * d, z = y + r * r / (2 * RL); if (z < -200) continue; l.push({ k, r, z: Math.max(z, 0), x: p.x }); }
  // massa por área: volume da casca escavada (∝ x² dx) espalhado na superfície que ela ocupa agora
  for (let i = 0; i < l.length; i++) { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], ds = Math.hypot(b.r - a.r, b.z - a.z) || 1, dk = b.k - a.k, p = l[i]; p.s = 600 + .024 * (p.r - p.x); const m = p.k * p.k * dk * RT ** 3 / (6.2832 * p.r * ds); p.o = Math.min(9, m * .055) / (2.5 * p.s) * suave(0, 6000, p.z + 2500) * suave(.30, .50, p.k); p.y = .25 + .5 * (p.k - .3) / .685; }
  return l;
}
// onde os pedaços estão caindo agora (m): até ali os raios claros já apareceram no chão
export function frente(tau) { let r = 0; for (let i = 0; i < 300; i++) { const k = mist(.2, .985, i / 299), p = lanca(k), v = p.v, c = Math.cos(p.a), s = Math.sin(p.a), tv = 2 * v * s / GRAV * (1 + v * v / (RL * GRAV) * .5); if (p.T + tv < tau) r = Math.max(r, p.x + v * c * tv); } return r; }

// pedras lançadas: pontos em parábola, quentes no começo e depois iluminados pelo sol; ao cair levantam uma pluma curta
export class Pedras {
  constructor(luz, lua, n = 70000) {
    const g = new THREE.BufferGeometry(), a = new Float32Array(n * 3), b = new Float32Array(n * 3), s = semente(77); for (let i = 0; i < n; i++) { const k = mist(.2, .97, Math.pow(s(), .8)); a[i * 3] = k; a[i * 3 + 1] = s() * 6.2831853; a[i * 3 + 2] = s(); b[i * 3] = s(); b[i * 3 + 1] = s(); b[i * 3 + 2] = Math.pow(s(), 6); } g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('sem', new THREE.BufferAttribute(b, 3));
    this.uni = { uTau: u(0), uCamL: lua.uni.uCamL, tProf: u(null), uDZ: u(new THREE.Vector2()), uPx: u(1), uSolE: u(new THREE.Vector3(20, 19, 18)), tFil: lua.uni.tFil, uTam: u(1) };
    const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.uni, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `in vec3 sem; uniform float uTau,uPx,uTam; uniform vec3 uCamL,uSolE; uniform highp sampler2D tProf; uniform sampler2D tFil; uniform vec2 uDZ; out vec4 vC; const float R=${RL}.,G=${GRAV};
        void main(){ float k=position.x, v=.62*${Math.sqrt(GRAV * RT).toFixed(3)}*pow(k,${(-1 / MU).toFixed(4)})*pow(1.-k,.25)*mix(.8,1.35,sem.x), T=${TF.toFixed(3)}*pow(k,${((1 + MU) / MU).toFixed(4)}), an=(52.-9.*k+(sem.y-.5)*22.)*.0174533, d=uTau-T; gl_Position=vec4(9.); gl_PointSize=1.; vC=vec4(0); if(d<=0.) return;
          float f=position.y, r=k*${RT}.+v*cos(an)*d, y=v*sin(an)*d-.5*G*d*d; vec2 c=vec2(cos(f),sin(f)); vec3 p=vec3(c.x*r,y,c.y*r); float al=y+r*r/(2.*R), den=textureLod(tFil,vec2(f/6.2831853>.5?f/6.2831853-1.:f/6.2831853,.4),0.).r; if(sem.z*.7+.3*position.z>den*.75) return; float tam=(120.+900.*sem.z)*uTam; vec3 cor; float A=1.;
          if(al<-1500.){ return; } float q=exp(-d/45.); cor=uSolE*.055+vec3(1.,.36,.07)*42.*q*q;
          vec4 w=vec4(mat3(viewMatrix)*(p-uCamL),1.); if(w.z>-10.) return; gl_Position=projectionMatrix*w; float z=-w.z, px=tam/(z*uPx); A=min(1.,px*px/2.2); gl_PointSize=max(px,1.5); vec2 uv=gl_Position.xy/gl_Position.w*.5+.5; ivec2 sz=textureSize(tProf,0), ip=ivec2(uv*vec2(sz)); if(ip.x<0||ip.y<0||ip.x>=sz.x||ip.y>=sz.y){ gl_Position=vec4(9.); return; } float pr=texelFetch(tProf,ip,0).r; if(pr>0.&&uDZ.x/(pr+uDZ.y)<z*.995){ gl_Position=vec4(9.); return; } vC=vec4(cor*A,A*.8); }`,
      fragmentShader: `precision highp float; in vec4 vC; out vec4 o; void main(){ vec2 q=gl_PointCoord*2.-1.; float a=smoothstep(1.,.35,dot(q,q)); if(a<=0.) discard; o=vC*a; }` });
    this.obj = new THREE.Points(g, mat); this.obj.frustumCulled = false; luz.add(this.obj);
  }
  pronto(nuc, cam, tau) { const q = this.uni, n = cam.near, f = cam.far; this.obj.visible = tau > 0; q.uTau.value = tau; q.tProf.value = nuc.rtCena.depthTexture; q.uDZ.value.set(f * n / (f - n), n / (f - n)); q.uPx.value = 2 * Math.tan(cam.fov * Math.PI / 360) / nuc.h; }
}

// Traço de luz entre dois pontos do espaço (disparo, faíscas): núcleo claro com halo
export class Tracos {
  constructor(luz, max = 8) {
    this.max = max; const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.d = ['A', 'B', 'C'].map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('i' + k, a); return a; });
    this.uni = { tProf: u(null), uDZ: u(new THREE.Vector2()), uPx: u(new THREE.Vector2()) };
    this.obj = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.uni, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertexShader: `in vec4 iA,iB,iC; uniform vec2 uPx; out vec2 vU; out vec3 vK; out float vZ,vW; void main(){ vec4 a=viewMatrix*vec4(iA.xyz,1.), b=viewMatrix*vec4(iB.xyz,1.); float la=iA.w, lb=iB.w; if(a.z>-.4){ float k=(-.4-a.z)/(b.z-a.z); a=mix(a,b,k); la=mix(la,lb,k); } if(b.z>-.4){ float k=(-.4-b.z)/(a.z-b.z); b=mix(b,a,k); lb=mix(lb,la,k); } vec4 c=mix(a,b,position.x); vec4 pa=projectionMatrix*a, pb=projectionMatrix*b; vec2 d=(pb.xy/pb.w-pa.xy/pa.w)*vec2(uPx.x,1.); d=length(d)>1e-6?normalize(d):vec2(1,0); float w=max(mix(la,lb,position.x)/-c.z,uPx.y*1.4)*projectionMatrix[1][1]; vec4 p=projectionMatrix*c; vec2 n=vec2(-d.y,d.x)*position.y*w*6.; vec2 ex=d*(position.x*2.-1.)*w*3.; p.xy+=(n+ex)/vec2(uPx.x,1.)*p.w; gl_Position=p; vU=vec2(position.x,position.y*6.); vK=iC.rgb*mix(iC.w,1.,position.x); vZ=-c.z; vW=w; }`,
      fragmentShader: `precision highp float; in vec2 vU; in vec3 vK; in float vZ,vW; out vec4 o; uniform highp sampler2D tProf; uniform vec2 uDZ; void main(){ float d=texelFetch(tProf,ivec2(gl_FragCoord.xy),0).r; if(d>0.&&uDZ.x/(d+uDZ.y)<vZ*.998) discard; float y=abs(vU.y), pt=smoothstep(0.,.02,vU.x)*smoothstep(1.,.985,vU.x); float n=exp(-y*y*2.2)*3.+exp(-y*1.1)*.28*smoothstep(6.,3.,y); o=vec4(vK*n*pt,0.); }` })); this.obj.frustumCulled = false; luz.add(this.obj); this.n = 0;
  }
  limpa() { this.n = 0; }
  poe(a, b, la, lb, cor, cauda = 0) { if (this.n >= this.max) return; const i = this.n++ * 4, [A, B, C] = this.d.map((x) => x.array); A.set([a.x, a.y, a.z, la], i); B.set([b.x, b.y, b.z, lb], i); C.set([cor[0], cor[1], cor[2], cauda], i); }
  pronto(nuc, cam) { this.obj.visible = this.n > 0; this.g.instanceCount = this.n; for (const a of this.d) a.needsUpdate = true; const n = cam.near, f = cam.far, q = this.uni; q.tProf.value = nuc.rtCena.depthTexture; q.uDZ.value.set(f * n / (f - n), n / (f - n)); q.uPx.value.set(nuc.w / nuc.h, 2 * Math.tan(cam.fov * Math.PI / 360) / nuc.h); }
}
