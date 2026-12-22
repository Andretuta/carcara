// Plasma da reentrada. A nave é desenhada vista de onde vem o ar; desse mapa sai a onda de choque colada no casco (envelope de paraboloides:
// a mesma forma r² ∝ x dos choques hipersônicos) e a esteira que o gás quente deixa para trás.
import { THREE, passeMat, u } from './nucleo.js';

const MEIA = 17, PROF = 24, LADO = 512, RC = 3.4;   // meia largura do mapa (m), meia profundidade (m), texels, 2 × raio de curvatura do choque (m)

// dilatação separável: S(u) = max(h(u+r) - r²/RC)
const F_DILATA = `precision highp float; in vec2 vUv; out vec4 o; uniform highp sampler2D tex; uniform vec2 eixo; uniform float bruto;
float le(vec2 p){ if(bruto>.5){ float m=0.; for(int j=0;j<4;j++)for(int i=0;i<4;i++) m=max(m,textureLod(tex,p+(vec2(float(i),float(j))-1.5)*.25/${LADO}.,0.).r); return m>0.?(m*2.-1.)*${PROF}.:-99.; } return textureLod(tex,p,0.).r; }
void main(){ float s=-99., h=le(vUv); for(int i=-84;i<=84;i++){ float r=float(i)*${(2 * MEIA / LADO).toFixed(6)}; s=max(s,le(vUv+eixo*float(i)/${LADO}.)-r*r/${RC.toFixed(2)}); } o=vec4(s,h,0.,1.); }`;
// alisa o envelope e guarda: r = choque, g = cosseno entre a normal do choque e o ar, b = silhueta, a = casco
const F_JUNTA = `precision highp float; in vec2 vUv; out vec4 o; uniform highp sampler2D tex,tH; const float P=1./${LADO}.;
float S(vec2 q){ float s=0.,w=0.; for(int y=-3;y<=3;y++)for(int x=-3;x<=3;x++){ float k=exp(-float(x*x+y*y)*.16); s+=k*textureLod(tex,q+vec2(float(x),float(y))*P*1.4,0.).r; w+=k; } return s/w; }
void main(){ float s=S(vUv), d=${(2 * MEIA / LADO * 4).toFixed(6)}; vec2 g=vec2(S(vUv+vec2(2.*P,0))-S(vUv-vec2(2.*P,0)),S(vUv+vec2(0,2.*P))-S(vUv-vec2(0,2.*P)))/d; float h=textureLod(tH,vUv,0.).g; o=vec4(s,1./sqrt(1.+dot(g,g)),step(-90.,h),max(h,-60.)); }`;

export const G_PLASMA = `
uniform sampler2D tPl; uniform mat4 uPlM; uniform vec4 uPl; uniform vec3 uPlAr;   // uPl: brilho por fora, tempo, afastamento do choque (m), brilho por dentro da cabine
vec3 corPl(float x){ vec3 c=mix(vec3(1.,.62,.36),vec3(1.,.34,.075),smoothstep(.2,4.,x)); c=mix(c,vec3(1.,.17,.075),smoothstep(4.,17.,x)); return mix(c,vec3(.55,.10,.34),smoothstep(16.,75.,x)); }
void volume(vec3 ro,vec3 d,float tmax,float jit,out vec3 L,out float T){ L=vec3(0); T=1.;
  if(uPl.w>0.&&tmax>3.){ // da cabine: o gás sai do ponto de estagnação, embaixo do nariz, e passa em riscos pelo vidro
    vec3 A=uPlAr, X=normalize(cross(A,vec3(.03,1.,.02))), Y=cross(X,A); float ct=dot(d,A), th=acos(clamp(ct,-1.,1.)); vec2 f=normalize(vec2(dot(d,X),dot(d,Y))+1e-5); float tt=uPl.y;
    float w=.10*textureLod(uRuido,vec3(f*.35,th*.35-tt*.5),0.).g; vec3 q=vec3(f*(.62+w),th*.16-tt*.95); float a=textureLod(uRuido,q,0.).g, b=textureLod(uDet,vec3(f*1.9+w,th*.30-tt*1.7),0.).r, c=textureLod(uRuido,vec3(f*2.1,th*.10-tt*1.3),0.).b;
    float r=pow(clamp((a-.28)*1.9,0.,1.),1.5)*(.5+1.1*(1.-b))+.7*pow(clamp((c-.38)*2.6,0.,1.),2.5), base=smoothstep(2.05,.25,th); float e=base*base*(.34+1.7*r)+.5*exp(-th*th*5.);
    L+=uPl.w*e*mix(vec3(1.,.36,.12),vec3(1.,.66,.46),clamp(base*.7+r*.6-.25,0.,1.))+uPl.w*vec3(.34,.16,.42)*.16*smoothstep(2.6,1.2,th)*(.5+r); return; }
  if(uPl.x<=0.) return;
  vec3 q0=(uPlM*vec4(ro,1.)).xyz, q1=mat3(uPlM)*d; vec3 a=vec3(q0.xy*${MEIA}.,(q0.z*2.-1.)*${PROF}.), v=vec3(q1.xy*${MEIA}.,q1.z*${2 * PROF}.);
  // cilindro em volta do eixo do escoamento
  const float R=${(MEIA * .97).toFixed(2)}; float A=dot(v.xy,v.xy), B=dot(a.xy,v.xy), C=dot(a.xy,a.xy)-R*R, D=B*B-A*C; if(D<=0.) return; D=sqrt(D); float t0=max((-B-D)/A,0.), t1=min((-B+D)/A,tmax);
  float za=(${PROF - 9}.-a.z)/v.z, zb=(-210.-a.z)/v.z; t0=max(t0,min(za,zb)); t1=min(t1,max(za,zb)); if(t1<=t0) return;
  float dt=(t1-t0)/float(PASSOS_PL); vec3 s=vec3(0);
  for(int i=0;i<PASSOS_PL;i++){ vec3 p=a+v*(t0+dt*(float(i)+jit)); vec2 w=p.xy/${2 * MEIA}.+.5; vec4 c=textureLod(tPl,w,0.); float x=c.r+uPl.z-p.z; if(x<0.) continue;
    float bor=1.-smoothstep(R*.72,R,length(p.xy)), ax=p.z*.0042+uPl.y*.62; float n1=textureLod(uRuido,vec3(p.xy*.061,ax),0.).g, n2=textureLod(uRuido,vec3(p.yx*.23+.3,ax*1.7),0.).b, n3=textureLod(uDet,vec3(p.xy*.62,ax*2.6),0.).r;
    float fio=pow(clamp((n1-.24)*1.9,0.,1.),2.4)*(.16+2.6*pow(clamp((n2-.24)*1.8,0.,1.),2.6))*(.25+1.5*pow(1.-n3,1.6));
    float lod=clamp(1.6+x*.05,0.,5.5), m=textureLod(tPl,w,lod).b, m0=textureLod(tPl,w,2.).b, beira=4.*m*(1.-m), atras=smoothstep(.2,2.,c.a-p.z)*step(.5,c.b);
    float frente=pow(c.g,2.6)*exp(-x*1.5)*smoothstep(.02,.5,m0)*(1.-atras);                     // camada de choque: mais quente onde o ar bate de frente
    float linha=exp(-x*x*26.)*c.g*.13*smoothstep(.0,.3,m0+.12);                                     // a própria frente de choque
    float est=(beira*exp(-x/12.)*.62+m*exp(-x/40.)*.20*(1.-atras*.6)+beira*exp(-x/110.)*.075)*(.035+1.9*fio)*mix(.30,1.,smoothstep(1.5,8.,x))*(1.-.85*atras*exp(-max(c.a-p.z,0.)/9.));   // gás que escapa pelas bordas e a esteira
    s+=(corPl(x*1.2+(1.-c.g)*7.)*frente*.95+vec3(.50,.42,1.)*linha*.8+corPl(x+7.*(1.-n1))*est)*bor; }
  L+=s*dt*uPl.x; }
`;

export class Plasma {
  constructor(nuc) {
    this.nuc = nuc; const rt = (o) => nuc.rt(LADO, LADO, { type: THREE.FloatType, ...o });
    this.a = rt(); this.b = rt(); this.c = rt({ generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.mX = passeMat(F_DILATA, { tex: u(null), eixo: u(new THREE.Vector2(1, 0)), bruto: u(1) }); this.mY = passeMat(F_DILATA, { tex: u(null), eixo: u(new THREE.Vector2(0, 1)), bruto: u(0) }); this.mJ = passeMat(F_JUNTA, { tex: u(null), tH: u(null) });
    this.uni = { tPl: u(this.c.texture), uPlM: u(new THREE.Matrix4()), uPl: u(new THREE.Vector4(0, 0, .34, 0)), uPlAr: u(new THREE.Vector3(0, 0, -1)) };
    this.op = { volume: G_PLASMA, defs: { PASSOS_PL: 110 }, uniforms: this.uni };
  }
  // ar = direção (mundo) de onde vem o ar; b = cena base com a nave já posicionada
  mapa(b, ar) {
    const g = b.nave.grupo, p = g.parent, n = this.nuc; b.soNave.add(g); g.updateMatrixWorld(true);
    b.so.faz(1, b.soNave, new THREE.Vector3().setFromMatrixPosition(g.matrixWorld), ar, MEIA, PROF); b.so.desliga(1); if (p) p.add(g);
    this.uni.uPlM.value.copy(b.so.uni.uSM1.value); this.uni.uPlAr.value.copy(ar);
    this.mX.uniforms.tex.value = b.so.uni.uS1.value; n.passe(this.mX, this.a); this.mY.uniforms.tex.value = this.a.texture; n.passe(this.mY, this.b); this.mJ.uniforms.tex.value = this.b.texture; this.mJ.uniforms.tH.value = this.a.texture; n.passe(this.mJ, this.c);
  }
}
