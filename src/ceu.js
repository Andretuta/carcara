// Céu: atmosfera por espalhamento físico (LUTs de Bruneton/Hillaire), nuvens volumétricas, estrelas e composição final da amostra.
import { THREE, passeMat, u } from './nucleo.js';

const PI = 'const float PI=3.14159265359;';
// ------------------------------------------------------------------ ruído 3D
const G_RUIDO = `
uvec3 pcg(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v; }
vec3 h33(vec3 p,float per){ ivec3 q=ivec3(mod(p,per)); return vec3(pcg(uvec3(q+ivec3(17,59,101))))/4294967295.; }
float worley(vec3 p,float per){ p*=per; vec3 i=floor(p),f=fract(p); float d=1.;
  for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec3 g=vec3(x,y,z); vec3 r=g+h33(i+g,per)-f; d=min(d,dot(r,r)); } return 1.-sqrt(d); }
float perlin(vec3 p,float per){ p*=per; vec3 i=floor(p),f=fract(p),w=f*f*f*(f*(f*6.-15.)+10.);
  #define G(o) dot(h33(i+o,per)*2.-1.,f-o)
  return mix(mix(mix(G(vec3(0,0,0)),G(vec3(1,0,0)),w.x),mix(G(vec3(0,1,0)),G(vec3(1,1,0)),w.x),w.y),mix(mix(G(vec3(0,0,1)),G(vec3(1,0,1)),w.x),mix(G(vec3(0,1,1)),G(vec3(1,1,1)),w.x),w.y),w.z); }
float wf(vec3 p,float f){ return worley(p,f)*.625+worley(p,f*2.)*.25+worley(p,f*4.)*.125; }
float pf(vec3 p,float f){ float s=0.,a=1.,n=0.; for(int i=0;i<6;i++){ s+=a*perlin(p,f); n+=a; a*=.55; f*=2.; } return s/n; }
`;
const F_RUIDO_BASE = `precision highp float; uniform float z; in vec2 vUv; out vec4 o; ${G_RUIDO}
void main(){ vec3 p=vec3(vUv,z); float pw=clamp(abs(pf(p,4.))*-1.6+1.,0.,1.); pw=mix(1.,pf(p,4.)*1.4+.5,1.); float w=wf(p,4.);
  o=vec4(clamp((pw-(w-1.))/(1.-(w-1.)),0.,1.),wf(p,8.),wf(p,16.),wf(p,24.)); }`;
const F_RUIDO_DET = `precision highp float; uniform float z; in vec2 vUv; out vec4 o; ${G_RUIDO}
void main(){ vec3 p=vec3(vUv,z); o=vec4(wf(p,3.),wf(p,6.),wf(p,12.),pf(p,4.)*.9+.5); }`;

function ruido3d(nuc, n, frag) {
  const rt = new THREE.WebGL3DRenderTarget(n, n, n, {
    format: THREE.RGBAFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
    wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false, generateMipmaps: false,
  });
  rt.texture.wrapR = THREE.RepeatWrapping;
  const m = passeMat(frag, { z: u(0) });
  for (let i = 0; i < n; i++) { m.uniforms.z.value = (i + .5) / n; if (i === n - 1) rt.texture.generateMipmaps = true; nuc.passe(m, rt, { camada: i }); }
  m.dispose();
  return rt.texture;
}

// ------------------------------------------------------------------ atmosfera
export const G_ATM = `
${PI}
const float RG=6371., RT=6471.;
const vec3 bR=vec3(5.802,13.558,33.1)*1e-3, bO=vec3(.650,1.881,.085)*1e-3;
const float bMs=3.996e-3, bMe=4.44e-3;
uniform float uMie;
vec2 uvTrans(float r,float mu){
  float H=sqrt(RT*RT-RG*RG), rho=sqrt(max(0.,r*r-RG*RG));
  float d=max(0.,-r*mu+sqrt(max(r*r*(mu*mu-1.)+RT*RT,0.)));
  float a=RT-r, b=rho+H;
  return vec2(.5/256.+clamp((d-a)/(b-a),0.,1.)*(255./256.), .5/64.+clamp(rho/H,0.,1.)*(63./64.));
}
void meio(float h,out vec3 sR,out float sM,out vec3 ext){
  float dR=exp(-max(h,0.)/8.), dM=exp(-max(h,0.)/1.2)*uMie, dO=max(0.,1.-abs(h-25.)/15.);
  sR=bR*dR; sM=bMs*dM; ext=sR+bMe*dM+bO*dO;
}
vec2 esfera(vec3 o,vec3 d,float R){ float b=dot(o,d); vec3 q=o-b*d; float D=R*R-dot(q,q); if(D<0.) return vec2(1e9,-1e9); D=sqrt(D); return vec2(-b-D,-b+D); }
`;
const F_TRANS = `precision highp float; in vec2 vUv; out vec4 o; ${G_ATM}
void main(){
  vec2 q=(gl_FragCoord.xy-.5)/vec2(255.,63.);
  float H=sqrt(RT*RT-RG*RG), rho=H*q.y, r=sqrt(rho*rho+RG*RG), a=RT-r, b=rho+H, d=a+q.x*(b-a);
  float mu=d<=0.?1.:clamp((H*H-rho*rho-d*d)/(2.*r*d),-1.,1.);
  vec3 od=vec3(0); const int N=64; float dt=d/float(N);
  for(int i=0;i<N;i++){ float t=(float(i)+.5)*dt; float ri=sqrt(r*r+t*t+2.*r*mu*t); vec3 sR,e; float sM; meio(ri-RG,sR,sM,e); od+=e*dt; }
  o=vec4(exp(-od),1.);
}`;
export const G_LUZSOL = `
uniform sampler2D uTrans,uMulti; uniform vec3 uSol; uniform vec3 uE;
vec3 transSol(float r,float mu){
  float s=RG/r, hz=-sqrt(max(0.,1.-s*s)); float v=smoothstep(hz-.006,hz+.006,mu);
  return textureLod(uTrans,uvTrans(r,max(mu,hz+.0005)),0.).rgb*v;
}
vec3 multi(float r,float muS){ return textureLod(uMulti,vec2(.5/32.+(muS*.5+.5)*(31./32.),.5/32.+clamp((r-RG)/(RT-RG),0.,1.)*(31./32.)),0.).rgb; }
`;
const F_MULTI = `precision highp float; in vec2 vUv; out vec4 o; ${G_ATM} uniform sampler2D uTrans;
vec3 tS(float r,float mu){ float s=RG/r,hz=-sqrt(max(0.,1.-s*s)); return textureLod(uTrans,uvTrans(r,max(mu,hz+.0005)),0.).rgb*smoothstep(hz-.006,hz+.006,mu); }
void main(){
  vec2 q=(gl_FragCoord.xy-.5)/31.; float muS=q.x*2.-1., r=RG+max(.002,q.y*(RT-RG)); vec3 sol=vec3(sqrt(max(0.,1.-muS*muS)),muS,0.), p0=vec3(0,r,0);
  vec3 L2=vec3(0),fm=vec3(0); const int K=8;
  for(int a=0;a<K;a++) for(int b=0;b<K;b++){
    float th=(float(a)+.5)/float(K)*2.*PI, cz=1.-2.*(float(b)+.5)/float(K), sz=sqrt(1.-cz*cz); vec3 d=vec3(cos(th)*sz,cz,sin(th)*sz);
    vec2 g=esfera(p0,d,RG), t=esfera(p0,d,RT); bool chao=g.x>0.&&g.x<1e8; float T1=chao?g.x:t.y; const int N=20; float dt=T1/float(N);
    vec3 L=vec3(0),f=vec3(0),T=vec3(1);
    for(int i=0;i<N;i++){ vec3 p=p0+d*(float(i)+.3)*dt; float ri=length(p); vec3 sR,e; float sM; meio(ri-RG,sR,sM,e); vec3 s=sR+sM, Te=exp(-e*dt);
      vec3 S=s*tS(ri,dot(p,sol)/ri)/(4.*PI); vec3 ie=1./max(e,vec3(1e-7)); L+=T*(S-S*Te)*ie; f+=T*(s-s*Te)*ie; T*=Te; }
    if(chao){ vec3 p=p0+d*T1; float mu=dot(normalize(p),sol); L+=T*tS(RG+.001,mu)*max(mu,0.)*.3/PI; }
    L2+=L; fm+=f; }
  L2/=float(K*K); fm/=float(K*K); o=vec4(L2/(1.-fm),1.);
}`;

export class Ceu {
  constructor(nuc) {
    this.nuc = nuc;
    this.ruido = ruido3d(nuc, 128, F_RUIDO_BASE);
    this.detalhe = ruido3d(nuc, 64, F_RUIDO_DET);
    this.trans = nuc.rt(256, 64); this.multi = nuc.rt(32, 32);
    this.mT = passeMat(F_TRANS, { uMie: u(1) }); this.mM = passeMat(F_MULTI, { uMie: u(1), uTrans: u(this.trans.texture) });
    this.uni = {
      uMie: u(1), uTrans: u(this.trans.texture), uMulti: u(this.multi.texture), uSol: u(new THREE.Vector3(0, 1, 0)), uE: u(new THREE.Vector3(20, 20, 20)),
      uRuido: u(this.ruido), uDet: u(this.detalhe), uCentro: u(new THREE.Vector3(0, -6371000, 0)), uKm: u(.001),
    };
    this.mie(1);
  }
  mie(v) {
    if (this.mieAtual === v) return; this.mieAtual = v;
    this.uni.uMie.value = this.mT.uniforms.uMie.value = this.mM.uniforms.uMie.value = v;
    this.nuc.passe(this.mT, this.trans); this.nuc.passe(this.mM, this.multi);
  }
}

// ------------------------------------------------------------------ composição de uma amostra
export const G_NUVEM = `
#ifndef COM_RUIDO
uniform highp sampler3D uRuido,uDet;
#endif
uniform vec4 uNv;    // base km, topo km, cobertura, densidade
uniform vec4 uNv2;   // deslocamento xyz (km), escala
uniform vec4 uNv3;   // detalhe, cirro, furo raio km, tipo (0 estrato .. 1 cumulo)
uniform vec3 uFuro;
uniform vec2 uMiolo;   // por dentro: quanto a densidade varia (fiapos e bolsões), quanto escurece com a profundidade
uniform vec4 uEst; uniform vec3 uEstD,uEstX;   // esteira da nave: posição (km), força; direção do voo; direita
float gPerto=0.;   // 1 junto da câmera: liga a camada mais fina de detalhe
float rm(float v,float a,float b,float c,float d){ return c+(v-a)*(d-c)/(b-a); }
float coberturaPadrao(vec2 q){
  float a=textureLod(uRuido,vec3(q*.013,.37),0.).r, b=textureLod(uRuido,vec3(q*.041+.31,.71),0.).g;
  return clamp(uNv.z+(a-.55)*1.1+(b-.45)*.5,0.,1.);
}
#ifndef COBERTURA
#define COBERTURA(q) coberturaPadrao(q)
#endif
#ifndef TOPO
#define TOPO(c) mix(.3,1.,uNv3.w*smoothstep(.45,1.,c))
#endif
#ifndef GT
float gT=0.;   // distância da amostra (km): o detalhe fino some aos poucos
#define GT(t) gT=t
#endif
// q em km locais (x,z planos; y altitude)
float densNuvem(vec3 q,bool fino){
  float h=(q.y-uNv.x)/(uNv.y-uNv.x); if(h<=0.||h>=1.) return 0.;
  float corte=1.;
  if(uEst.w>0.){ vec3 e=q-uEst.xyz; float at=-dot(e,uEstD); if(at>-.02&&at<1.6){ vec3 rv=e+uEstD*at; float r=length(rv);   // a nave abre um túnel e deixa dois redemoinhos
    if(r<.09){ vec3 gira=vec3(0); for(float sg=-1.;sg<2.;sg+=2.){ vec3 v=rv-uEstX*sg*(.0065+.006*smoothstep(0.,.3,at)); float th=-sg*uEst.w*3.6*exp(-dot(v,v)/(2.4e-4+3e-4*at))*smoothstep(0.,.05,at)*(1.+at*2.); gira+=v*(cos(th)-1.)+cross(uEstD,v)*sin(th); }
      q+=gira; float R=.0075*smoothstep(-.016,.006,at)*(1.+1.5*smoothstep(0.,.45,at)), n=textureLod(uDet,q*9.,0.).g*.6+textureLod(uDet,q*31.,0.).g*.4;
      corte=mix(1.,smoothstep(R*.5,R*1.25,r+(n-.58)*R*4.2),uEst.w*(1.-smoothstep(.7,1.6,at))); if(corte<=0.) return 0.; } } }
  vec3 s=(q+uNv2.xyz)*uNv2.w;
  float c=COBERTURA(s.xz); if(uNv3.z>0.) c*=smoothstep(uNv3.z*.45,uNv3.z,length(q.xz-uFuro.xz));
  if(c<=.01) return 0.;
  float topo=TOPO(c);
  if(h>topo) return 0.;
  float g=smoothstep(0.,.07,h)*(1.-smoothstep(topo*.45,topo,h));
  #ifndef LONGE
  vec4 b=textureLod(uRuido,s*.16,0.);
#else
  float lg=LONGE; vec3 w=torce(s); vec4 b=clamp(((textureLod(uRuido,w*.16,0.)+textureLod(uRuido,vec3(w.x*.8-w.z*.6,w.y*1.3,w.x*.6+w.z*.8)*.117+vec3(.37,.11,.73),0.))*.5-.55)*1.5+.55,0.,1.); b=mix(b,vec4(.80,.5,.5,.5),lg);   // duas grades giradas: sem repetição visível
#endif
  float base=clamp(rm(b.r,(b.g*.625+b.b*.25+b.a*.125)-1.,1.,0.,1.),0.,1.);
  base=clamp(rm(base*g,1.-c,1.,0.,1.),0.,1.)*c;
  if(base<=0.) return 0.;
  vec3 d=textureLod(uDet,s*.8,0.).rgb;
#ifdef LONGE
  d=mix(d,vec3(.5),lg);
#endif
  float e=mix(d.r*.625+d.g*.25+d.b*.125,1.-(d.r*.625+d.g*.25+d.b*.125),clamp(h*5.+.3,0.,1.));
  base=rm(base,e*uNv3.x*.55,1.,0.,1.); if(base<=0.) return 0.;
  if(fino&&base<.6){ vec3 d2=textureLod(uDet,s*3.3,0.).rgb, d3=textureLod(uDet,s*11.3,0.).rgb; base=rm(base,((1.-d2.r)*.5+(1.-d2.g)*.3+(1.-d3.r)*.28)*uNv3.x*.5*(1.-base)*(1.-smoothstep(26.,45.,gT)),1.,0.,1.); }
  float x=clamp(base*4.,0.,1.);
  if(fino&&gPerto>0.&&x<1.){ vec3 d4=textureLod(uDet,s*31.,0.).rgb,d5=textureLod(uDet,s*83.,0.).rgb; x=clamp(rm(x,((1.-d4.r)*.55+(1.-d4.b)*.3+(1.-d5.g)*.35)*1.1*gPerto*(1.-x),1.,0.,1.),0.,1.); x=mix(x,smoothstep(0.,.5,x),gPerto); }
  if(uMiolo.x>0.) x*=mix(1.,.03+1.2*smoothstep(.44,.74,textureLod(uDet,q*vec3(5.,4.,5.),0.).r*.6+textureLod(uDet,q*17.+.3,0.).r*.4),uMiolo.x);
  return x*mix(.6,1.3,h)*uNv.w*corte;
}
`;

/* Monta o shader de composição de uma cena.
   op: nuvens, neblina (GLSL de float densNeb(vec3 p)), sombraSol (GLSL de float visSol(vec3 p)), fundo (GLSL de vec3 fundo(...)), defs */
export function materialComposicao(ceu, op = {}) {
  const D = { PASSOS_ATM: op.passosAtm || 14, PASSOS_NUV: op.passosNuv || 128, LIM_NUV: op.limNuv || '1e9', SIGMA_NUV: op.sigmaNuv || '55.', PASSOS_LUZ: op.passosLuz || 6, PASSOS_NEB: op.passosNeb || 20, ALCANCE: op.alcance || '140.', ...(op.defs || {}) };
  if (op.nuvens) D.NUVENS = 1;
  if (op.neblina) D.NEBLINA = 1;
  if (op.semAtm) D.SEM_ATM = 1;
  if (op.ao !== false) D.AO = 1;
  const uni = {
    ...ceu.uni,
    tCor: u(null), tProf: u(null), uProjInv: u(new THREE.Matrix4()), uCamW: u(new THREE.Matrix4()), uCamD: u(new THREE.Matrix4().multiplyScalar(0)), uCam: u(new THREE.Vector3()), uDZ: u(new THREE.Vector2()),
    uRes: u(new THREE.Vector2()), uJit: u(new THREE.Vector3()), uPix: u(0), uTempo: u(0), uAm: u(0),
    uNv: u(new THREE.Vector4(1.5, 4, .5, 1)), uNv2: u(new THREE.Vector4(0, 0, 0, 1)), uNv3: u(new THREE.Vector4(.45, 0, 0, 1)), uFuro: u(new THREE.Vector3()), uMiolo: u(new THREE.Vector2()), uEst: u(new THREE.Vector4()), uEstD: u(new THREE.Vector3(0, 0, -1)), uEstX: u(new THREE.Vector3(1, 0, 0)), uLzP: u([0, 1, 2].map(() => new THREE.Vector4())), uLzC: u([0, 1, 2].map(() => new THREE.Vector3())),
    uAmbCima: u(new THREE.Vector3(.3, .45, .8)), uAmbBaixo: u(new THREE.Vector3(.1, .12, .12)), uChao: u(new THREE.Vector3(.05, .07, .04)),
    uAO: u(new THREE.Vector2(.9, 2)), uEstrelas: u(0), uSolDisco: u(1), uHalo: u(0), uVia: u(null),
    uNeb: u(new THREE.Vector4(0, 60, 8000, .6)), uNebCor: u(new THREE.Vector3(1, 1, 1)),
    ...(op.uniforms || {}),
  };
  const frag = `precision highp float; precision highp int; precision highp sampler3D;
in vec2 vUv; out vec4 o;
uniform sampler2D tCor; uniform highp sampler2D tProf; uniform mat4 uProjInv,uCamW,uCamD; uniform vec3 uCam; uniform vec2 uDZ,uRes,uAO; uniform vec3 uJit; uniform float uPix,uTempo,uKm,uAm,uEstrelas,uSolDisco,uHalo;
uniform vec3 uCentro,uAmbCima,uAmbBaixo,uChao,uNebCor; uniform vec4 uNeb; uniform sampler2D uVia;
${G_ATM}${G_LUZSOL}${op.cobertura || ''}${G_NUVEM}
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float hg(float c,float g){ float g2=g*g; return (1.-g2)/(4.*PI*pow(max(1.+g2-2.*g*c,1e-4),1.5)); }
float distZ(float d){ return uDZ.x/(d+uDZ.y); }
uint hu(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v.x^v.y^v.z; }
vec3 h3(uvec3 v){ uint a=hu(v); return vec3(a&1023u,(a>>10u)&1023u,(a>>20u)&1023u)/1023.; }
vec3 estrelas(vec3 d){
  vec3 a=abs(d); float m=max(a.x,max(a.y,a.z)); vec2 q; uint f;
  if(a.x==m){ q=d.zy/d.x; f=d.x>0.?0u:1u; } else if(a.y==m){ q=d.xz/d.y; f=d.y>0.?2u:3u; } else { q=d.xy/d.z; f=d.z>0.?4u:5u; }
  vec3 c=vec3(0);
  for(int l=0;l<3;l++){ float n=l==0?26.:(l==1?70.:170.); vec2 g=(q*.5+.5)*n; ivec2 i=ivec2(floor(g));
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ ivec2 k=i+ivec2(x,y); vec3 r=h3(uvec3(k.x+900,k.y+900,int(f)+l*7)); vec2 e=(g-vec2(k)-r.xy)/n*2./uPix;
      float mag=pow(r.z,l==0?5.:7.)*(l==0?9.:(l==1?2.4:.8))+.02; vec3 tom=mix(vec3(1.,.78,.56),vec3(.68,.82,1.),fract(r.z*37.)); c+=tom*mag*exp(-dot(e,e)*(l==0?.7:1.1)); } }
  return c;
}
${op.sombraSol || 'float visSol(vec3 p){ return 1.; }'}
${op.neblina || ''}
vec3 noCentro(vec3 p){ return (p-uCentro)*uKm; }

// atmosfera ao longo do raio, em km a partir do centro do planeta
void atmosfera(vec3 ro,vec3 d,float tmax,float jit,out vec3 L,out vec3 T){
  L=vec3(0); T=vec3(1);
#ifndef SEM_ATM
  vec2 a=esfera(ro,d,RT); if(a.y<=0.||a.x>1e8) return; float t0=max(0.,a.x), t1=min(a.y,tmax); if(t1<=t0) return;
  float c=dot(d,uSol), fR=3./(16.*PI)*(1.+c*c), fM=mix(hg(c,.8),hg(c,-.2),.12), ant=t0; float ex=t0>0.?1.2:2.;
  for(int i=0;i<PASSOS_ATM;i++){
    float tb=t0+(t1-t0)*pow((float(i)+1.)/float(PASSOS_ATM),ex), tm=t0+(t1-t0)*pow((float(i)+jit)/float(PASSOS_ATM),ex), dt=tb-ant; ant=tb;
    vec3 p=ro+d*tm; float r=max(length(p),RG+.0005), mu=dot(p,uSol)/r; vec3 sR,e; float sM; meio(r-RG,sR,sM,e);
    vec3 S=uE*(transSol(r,mu)*VIS_ATM(p)*(sR*fR+sM*fM)+multi(r,mu)*(sR+sM)), Te=exp(-e*dt); L+=T*(S-S*Te)/max(e,vec3(1e-7)); T*=Te;
  }
#endif
}

#ifdef NUVENS
uniform vec4 uLzP[3]; uniform vec3 uLzC[3];   // luzes dentro da nuvem (km): motores e relâmpago; w = quanto a nuvem apaga a luz
float profLuz(vec3 q,vec3 s,float jit,float st){ float od=0.,t=0.; for(int i=0;i<PASSOS_LUZ;i++){ od+=densNuvem(q+s*(t+st*jit),i<3)*st; t+=st; st*=2.25; } return od; }
void nuvens(vec3 ro,vec3 d,float tmax,float jit,out vec3 L,out float T,out float tm){
  L=vec3(0); T=1.; tm=0.; float r0=length(ro); vec2 A=esfera(ro,d,RG+uNv.x), B=esfera(ro,d,RG+uNv.y); if(B.y<=0.||B.x>1e8) return;
  float ta,tb; if(r0<RG+uNv.x){ ta=A.y; tb=B.y; } else if(r0>RG+uNv.y){ ta=B.x; tb=(A.x<1e8&&A.x>0.)?A.x:B.y; } else { ta=0.; tb=(A.x<1e8&&A.x>0.)?A.x:B.y; }
  tb=min(tb,min(tmax,ta+ALCANCE)); if(tb<=ta||ta>ALCANCE*1.6) return;
  float c=dot(d,uSol), som=0., lim=(tb-ta)*LIM_NUV, passo=ta>.5?min(max(.05,ta*.02),max(.03,lim)):.01, t=ta+passo*jit; bool dentro=false; int vazio=0; vec3 cima=normalize(ro);
  #define QN(ts) vec3(ro.x+d.x*(ts),length(ro+d*(ts))-RG,ro.z+d.z*(ts))
  for(int i=0;i<PASSOS_NUV;i++){
    if(t>tb) break; bool fino=t<45.; gPerto=smoothstep(.9,.12,t); GT(t); float w=densNuvem(QN(t),fino);
    if(!dentro){
      if(w<=0.){ passo=t<.6?max(.01,t*.05):min(max(.03,t*.02),max(.03,lim)); t+=passo; continue; }
      float a=max(ta,t-passo), b=t; for(int k=0;k<4;k++){ float m=.5*(a+b); if(densNuvem(QN(m),fino)>0.) b=m; else a=m; }
      if(t>.06&&t<30.&&densNuvem(QN(b+passo*.6),fino)<=0.){ t+=passo; continue; }   // fiapo mais fino que o passo: só parte dos raios o acharia e ele viraria pontilhado
      dentro=true; vazio=0; t=b+max(.003,min(.01,t*.02)+min(t*.0032*step(3.,t),lim))*jit; continue;
    }
    float dt=max(max(.0035,min(.012,t*.02)),min(t*.0045,lim))*(1.+2.*(1.-T));
    if(w<=0.){ if(++vazio>3){ dentro=false; passo=dt; } t+=dt*1.4; continue; } vazio=0;
    vec3 q=QN(t); float r=q.y+RG, hh=(q.y-uNv.x)/(uNv.y-uNv.x), s=w*SIGMA_NUV, od=profLuz(q,uSol,fract(jit+float(i)*.618),t<1.5?.012:t<60.?.03:.10)*SIGMA_NUV;
    vec3 sol=uE*transSol(r,dot(ro+d*t,uSol)/r)*mix(1.,exp(-min(od,120.)*.012),uMiolo.y); float a=1.,b=1.,g=1.,l=0.; for(int k=0;k<4;k++){ l+=a*mix(hg(c,.82*g),hg(c,-.25*g),.32)*exp(-od*b); a*=.62; b*=.33; g*=.55; }
    float po=1.-exp(-s*.03-od*.4); vec3 S=(sol*l*mix(1.,.35+po*1.1,.5-.5*c)+mix(uAmbBaixo,uAmbCima,clamp(hh*1.1+.12,0.,1.))*mix(.35,1.,hh)*(.65+.35*exp(-w*2.5))*exp(-min(od,160.)*.02*uMiolo.y))*s;
    for(int k=0;k<3;k++) if(uLzC[k].x+uLzC[k].y+uLzC[k].z>0.){ vec3 v=uLzP[k].xyz-q; float d2=dot(v,v); S+=uLzC[k]*s*exp(-sqrt(d2)*uLzP[k].w)/(12.566*(d2+1.6e-5)); }
    float Te=exp(-s*dt); vec3 I=(S-S*Te)/s; L+=T*I; float pes=T*(1.-Te); tm+=pes*t; som+=pes; T*=Te; if(T<.005){ T=0.; break; }
    t+=dt;
  }
  tm=som>0.?tm/som:ta;
}
#endif

#ifdef AO
float oclusao(vec3 pv,float ruido){
  vec2 px=1./uRes; ivec2 q=ivec2(gl_FragCoord.xy);
  #define PV(uv,z) ((uProjInv*vec4((uv)*2.-1.,1.,1.)).xyz)
  vec3 r0=PV(vUv+vec2(px.x,0),0.), r1=PV(vUv-vec2(px.x,0),0.), r2=PV(vUv+vec2(0,px.y),0.), r3=PV(vUv-vec2(0,px.y),0.);
  #define AT(V,OF) (V/-V.z*distZ(texelFetch(tProf,q+OF,0).x))
  vec3 a=AT(r0,ivec2(1,0))-pv,b=pv-AT(r1,ivec2(-1,0)),c=AT(r2,ivec2(0,1))-pv,d=pv-AT(r3,ivec2(0,-1));
  vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
  float raio=min(uAO.y/(-pv.z)/uPix,uRes.y*.09); if(raio<2.) return 1.;
  float oc=0.; const int M=8;
  for(int i=0;i<M;i++){ float an=(float(i)+ruido)*2.39996+uJit.x*6.283, rr=raio*sqrt((float(i)+.5+uJit.y*.5)/float(M)); vec2 uv=vUv+vec2(cos(an),sin(an))*rr*px; if(any(lessThan(uv,vec2(0)))||any(greaterThan(uv,vec2(1)))) continue;
    vec3 rs=PV(uv,0.); vec3 s=rs/-rs.z*distZ(textureLod(tProf,uv,0.).r)-pv; float l=length(s); oc+=max(0.,dot(n,s)/(l+1e-4)-.08)*smoothstep(uAO.y*1.3,uAO.y*.3,l); }
  return clamp(1.-oc/float(M)*1.9*uAO.x,0.,1.);
}
#endif
${op.fundo || `
vec3 fundo(vec3 ro,vec3 d,out float t){ // ro em km do centro
  vec2 g=esfera(ro,d,RG); t=1e7;
  if(g.x>0.&&g.x<1e8){ t=g.x; vec3 n=normalize(ro+d*t); float mu=dot(n,uSol); return uChao/PI*(uE*transSol(RG+.001,mu)*max(mu,0.)+uAmbCima*PI); }
  return CEU_FUNDO(d); }`}
${op.volume || ''}
void main(){
  float dep=texelFetch(tProf,ivec2(gl_FragCoord.xy),0).r; vec4 cor4=texelFetch(tCor,ivec2(gl_FragCoord.xy),0); vec3 cor=cor4.rgb;
  vec3 rv=(uProjInv*vec4(vUv*2.-1.,1.,1.)).xyz; rv/=-rv.z; float el=length(rv); vec3 d=normalize(mat3(uCamW)*rv);
  vec3 ro=noCentro(uCam); float r0=length(ro); if(r0<RG+.0008) ro*=(RG+.0008)/r0;
  float ru=fract(ign(gl_FragCoord.xy)+uJit.z), ru2=fract(ign(gl_FragCoord.yx+61.7)+uJit.z);
  bool tem=dep>0.; float z=distZ(dep), tw=z*el, tk=tem?tw*uKm:1e7;
#ifdef AO
  if(tem&&uAO.x>0.&&cor4.a>.5) cor*=oclusao(rv*z,ru);
#endif
  if(!tem) cor=fundo(ro,d,tk);
  vec3 L,T; atmosfera(ro,d,tk,ru,L,T); cor=cor*T+L;
#ifdef NUVENS
  vec3 Ln; float Tn,tn; nuvens(ro+uCamD[3].xyz*uKm*(ru-.5),normalize(mat3(uCamW)*rv+mat3(uCamD)*rv*(ru-.5)),tk,ru2,Ln,Tn,tn);   // cada pixel olha a nuvem num instante próprio dentro da subamostra: borda rápida vira borrão, não escada
  if(Tn<1.){ vec3 La,Ta; atmosfera(ro,d,tn,ru,La,Ta); cor=Ln*Ta+La*(1.-Tn)+Tn*cor; }
#endif
#ifdef NEBLINA
  { float tf=min(tem?tw:1e9,uNeb.z); if(d.y<-1e-4&&!tem) tf=min(tf,max(0.,(uCam.y-uNeb.x)/-d.y+20.)); float Tt=1.; vec3 Lf=vec3(0); float c=dot(d,uSol), fa=mix(hg(c,uNeb.w),hg(c,-.1),.35), ant=0.; vec3 sol=uE*transSol(RG+max(0.,uCam.y*uKm)+.01,uSol.y);
    for(int i=0;i<PASSOS_NEB;i++){ float k=(float(i)+1.)/float(PASSOS_NEB), tb=tf*k*k, km=(float(i)+ru2)/float(PASSOS_NEB), tm=tf*km*km, dt=tb-ant; ant=tb; vec3 p=uCam+d*tm; float s=densNeb(p); if(s<=1e-7) continue;
      vec3 S=uNebCor*(sol*fa*visSol(p)+mix(uAmbBaixo,uAmbCima,.65)*.9)*s; float Te=exp(-s*dt); Lf+=Tt*(S-S*Te)/s; Tt*=Te; }
    cor=cor*Tt+Lf; }
#endif
  ${op.volume ? '{ vec3 Lv; float Tv; volume(uCam,d,tem?tw:1e9,ru2,Lv,Tv); cor=cor*Tv+Lv; }' : ''}
  o=vec4(cor,1.);
}`;
  D.VIS_ATM = undefined; delete D.VIS_ATM;
  const m = passeMat(`#define VIS_ATM(p) ${op.visAtm || '1.'}\n#define CEU_FUNDO(d) ${op.ceuFundo || 'ceuPadrao(d)'}\nvec3 ceuPadrao(vec3 d);\n` + frag + `
vec3 ceuPadrao(vec3 d){ vec3 c=vec3(0); if(uEstrelas>0.) c+=estrelas(d)*uEstrelas; float k=dot(d,uSol); if(uSolDisco>0.){ float a=acos(clamp(k,-1.,1.)); float x=a/.00465; c+=uE*uSolDisco*uHalo*(exp(-x*.13)+.16*exp(-x*.035));   /* auréola: o aerossol do mar espalha quase tudo para a frente; o brilho da lente (F_DESCE) corta o disco em 70 e não a faz */
 if(x<1.4) c+=uE*uSolDisco*900.*(1.-smoothstep(.9,1.15,x))*(.45+.55*sqrt(max(0.,1.-min(x,1.)*min(x,1.)))); } return c; }`, uni, D);
  return m;
}

// liga uma câmera/quadro nos uniforms da composição e desenha
export function compoe(nuc, m, cam, t, ladr = 4) {
  const q = m.uniforms;
  q.tCor.value = nuc.rtCena.texture; q.tProf.value = nuc.rtCena.depthTexture;
  q.uProjInv.value.copy(cam.projectionMatrixInverse); q.uCamW.value.copy(cam.matrixWorld); q.uCam.value.setFromMatrixPosition(cam.matrixWorld);
  if (nuc.camAnt) { const M = cam.matrixWorld.elements; M.forEach((v, k) => { q.uCamD.value.elements[k] = v - nuc.camAnt[k]; }); nuc.camAnt = [...M]; }
  const n = cam.near, f = cam.far; q.uDZ.value.set(f * n / (f - n), n / (f - n));
  q.uRes.value.set(nuc.w, nuc.h); q.uJit.value.fromArray(nuc.jit); q.uPix.value = 2 * Math.tan(cam.fov * Math.PI / 360) / nuc.h; q.uTempo.value = t; q.uAm.value = nuc.am;
  nuc.passe(m, nuc.rtComp, { ladr });
}

// quanto sol atravessa a nuvem até um ponto e a densidade ali: devolve [luz 0..1, densidade]
let mCons = null, rtCons = null;
export function consultaNuvem(nuc, m, pos, sol, cam = pos) {   // [luz no ponto, densidade no ponto, visibilidade câmera→ponto, luz na câmera]
  mCons ??= passeMat(`precision highp float; precision highp sampler3D; out vec4 o; uniform vec3 uP,uS,uQ; uniform float uSg; ${G_NUVEM}
float luzEm(vec3 p){ float od=0.; for(int i=0;i<48;i++){ float a=(float(i)+.5)/48.; od+=densNuvem(p+uS*a*a*5.,true)*2.*a/48.*5.; } return exp(-od*9.)*.94+.06*exp(-od*1.2); }
void main(){ float w=0., v=0., L=distance(uP,uQ); for(int i=0;i<27;i++) w+=densNuvem(uP+(vec3(i%3,(i/3)%3,i/9)-1.)*.006,true)/27.; for(int i=0;i<72;i++) v+=densNuvem(mix(uQ,uP,(float(i)+.5)/72.),true); o=vec4(luzEm(uP),w,exp(-v/72.*L*uSg),luzEm(uQ)); }`, { uP: u(new THREE.Vector3()), uS: u(new THREE.Vector3()), uQ: u(new THREE.Vector3()), uSg: u(55) });
  rtCons ??= nuc.rt(1, 1, { type: THREE.FloatType }); const q = mCons.uniforms; for (const k of ['uNv', 'uNv2', 'uNv3', 'uFuro', 'uMiolo', 'uRuido', 'uDet', 'uEst', 'uEstD', 'uEstX']) q[k] = m.uniforms[k];
  const f = q.uEst.value.w; q.uEst.value.w = 0; q.uP.value.copy(pos).multiplyScalar(.001); q.uQ.value.copy(cam).multiplyScalar(.001); q.uSg.value = parseFloat(m.defines.SIGMA_NUV); q.uS.value.copy(sol); nuc.passe(mCons, rtCons); q.uEst.value.w = f;
  const v = new Float32Array(4); nuc.r.readRenderTargetPixels(rtCons, 0, 0, 1, 1, v); return v;
}

// altura do topo das nuvens (km) em n pontos entre a e b (x,z em km)
let mPer = null, rtPer = null;
export function perfilNuvem(nuc, m, a, b, n = 256) {
  mPer ??= passeMat(`precision highp float; precision highp sampler3D; in vec2 vUv; out vec4 o; uniform vec4 uL; ${G_NUVEM}
void main(){ vec2 p=mix(uL.xy,uL.zw,vUv.x); float h=0.; for(int i=0;i<600;i++){ float y=mix(uNv.y,uNv.x,float(i)/600.); if(densNuvem(vec3(p.x,y,p.y),true)>.08){ h=y; break; } } o=vec4(h); }`, { uL: u(new THREE.Vector4()) });
  if (!rtPer || rtPer.width !== n) rtPer = nuc.rt(n, 1, { type: THREE.FloatType }); const q = mPer.uniforms; for (const k of ['uNv', 'uNv2', 'uNv3', 'uFuro', 'uMiolo', 'uRuido', 'uDet', 'uEst', 'uEstD', 'uEstX']) q[k] = m.uniforms[k];
  const f = q.uEst.value.w; q.uEst.value.w = 0; q.uL.value.set(a[0], a[1], b[0], b[1]); nuc.passe(mPer, rtPer); q.uEst.value.w = f;
  const v = new Float32Array(4 * n); nuc.r.readRenderTargetPixels(rtPer, 0, 0, n, 1, v); return Array.from({ length: n }, (_, i) => v[i * 4]);
}

// Ambiente do céu num cubo, para reflexo e luz indireta (PMREM). Usa a mesma composição sem geometria.
export class Ambiente {
  constructor(nuc, lado = 256) {
    this.nuc = nuc;
    this.cubo = new THREE.WebGLCubeRenderTarget(lado, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.pm = new THREE.PMREMGenerator(nuc.r);
    this.vazio = nuc.rt(4, 4, { depthBuffer: true }); this.vazio.depthTexture = new THREE.DepthTexture(4, 4, THREE.FloatType);
    nuc.r.setRenderTarget(this.vazio); nuc.r.setClearColor(0, 0); nuc.r.clear(true, true, false);
    this.cam = new THREE.PerspectiveCamera(90, 1, .1, 10); this.rt = null;
    this.peq = nuc.rt(1, 1, { type: THREE.FloatType });
    this.media = passeMat('uniform samplerCube c; uniform float s; in vec2 vUv; out vec4 o; void main(){ vec3 a=vec3(0); float w=0.; for(int i=0;i<96;i++){ float z=(float(i)+.5)/96.; float r=sqrt(1.-z*z), p=float(i)*2.39996; vec3 d=vec3(r*cos(p),s*z,r*sin(p)); a+=min(textureLod(c,d,3.).rgb,vec3(60.))*z; w+=z; } o=vec4(a/w,1.); }', { c: u(null), s: u(1) });
  }
  faz(mat, pos, solDisco = 0) {
    const n = this.nuc, c = this.cam, q = mat.uniforms, a = n.rtCena, b = n.rtComp, w = n.w, h = n.h, jit = n.jit, sd = q.uSolDisco.value, ao = q.uAO.value.x, es = q.uEstrelas.value;
    n.rtCena = this.vazio; n.w = n.h = this.cubo.width; n.jit = [.5, .5, .5]; q.uSolDisco.value = solDisco; q.uAO.value.x = 0; q.uEstrelas.value = 0;
    // faces na convenção do three (cubemap com x invertido)
    const F = [[[-1, 0, 0], [0, -1, 0]], [[1, 0, 0], [0, -1, 0]], [[0, 1, 0], [0, 0, 1]], [[0, -1, 0], [0, 0, -1]], [[0, 0, 1], [0, -1, 0]], [[0, 0, -1], [0, -1, 0]]];
    for (let i = 0; i < 6; i++) {
      c.up.fromArray(F[i][1]); c.position.copy(pos); c.lookAt(pos.x + F[i][0][0], pos.y + F[i][0][1], pos.z + F[i][0][2]); c.scale.set(1, 1, 1); c.updateMatrixWorld(true); c.updateProjectionMatrix();
      q.tCor.value = this.vazio.texture; q.tProf.value = this.vazio.depthTexture; q.uProjInv.value.copy(c.projectionMatrixInverse); q.uCamW.value.copy(c.matrixWorld); q.uCam.value.copy(pos);
      q.uDZ.value.set(1, 1); q.uRes.value.set(n.w, n.h); q.uJit.value.set(.5, .5, .5); q.uPix.value = 2 / n.h;
      n.passe(mat, this.cubo, { camada: i });
    }
    n.rtCena = a; n.w = w; n.h = h; n.jit = jit; q.uSolDisco.value = sd; q.uAO.value.x = ao; q.uEstrelas.value = es;
    const novo = this.pm.fromCubemap(this.cubo.texture, this.rt); this.rt = novo;
    const ler = (s) => { this.media.uniforms.c.value = this.cubo.texture; this.media.uniforms.s.value = s; n.passe(this.media, this.peq); const v = new Float32Array(4); n.r.readRenderTargetPixels(this.peq, 0, 0, 1, 1, v); return new THREE.Vector3(v[0], v[1], v[2]); };
    this.cima = ler(1); this.baixo = ler(-1);
    return novo.texture;
  }
}
