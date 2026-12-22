// Plasma da reentrada. A nave é desenhada vista de onde vem o ar; desse mapa saem a onda de choque colada no casco (envelope de paraboloides:
// a mesma forma r² ∝ x dos choques hipersônicos), a esteira que o gás quente deixa para trás e o caminho que o ar já correu sobre o casco (calor).
import { THREE, passeMat, u } from './nucleo.js';

const MEIA = 17, PROF = 24, LADO = 1024, RC = 1.3;   // meia largura do mapa (m), meia profundidade (m), texels, 2 × raio de curvatura do choque (m)

// dilatação separável: S(u) = max(h(u+r) - r²/RC)
const F_DILATA = `precision highp float; in vec2 vUv; out vec4 o; uniform highp sampler2D tex; uniform vec2 eixo; uniform float bruto;
float le(vec2 p){ if(bruto>.5){ float m=0.; for(int j=0;j<4;j++)for(int i=0;i<4;i++) m=max(m,textureLod(tex,p+(vec2(float(i),float(j))-1.5)*.25/${LADO}.,0.).r); return m>0.?(m*2.-1.)*${PROF}.:-99.; } return textureLod(tex,p,0.).r; }
void main(){ float s=-99., h=le(vUv); for(int i=-84;i<=84;i++){ float r=float(i)*${(4 * MEIA / LADO).toFixed(6)}; s=max(s,le(vUv+eixo*float(i)*2./${LADO}.)-r*r/${RC.toFixed(2)}); } o=vec4(s,h,0.,1.); }`;
// alisa o envelope e guarda: r = choque, g = cosseno entre a normal do choque e o ar, b = silhueta borrada, a = casco
const F_JUNTA = `precision highp float; in vec2 vUv; out vec4 o; uniform highp sampler2D tex,tH; const float P=1./${LADO}.;
float S(vec2 q){ float s=0.,w=0.; for(int y=-4;y<=4;y++)for(int x=-4;x<=4;x++){ float k=exp(-float(x*x+y*y)*.11); s+=k*textureLod(tex,q+vec2(float(x),float(y))*P*2.2,0.).r; w+=k; } return s/w; }
void main(){ float s=S(vUv), d=${(2 * MEIA / LADO * 8).toFixed(6)}; vec2 g=vec2(S(vUv+vec2(4.*P,0))-S(vUv-vec2(4.*P,0)),S(vUv+vec2(0,4.*P))-S(vUv-vec2(0,4.*P)))/d; float h=textureLod(tH,vUv,0.).g, b=0., w=0.; for(int y=-4;y<=4;y++)for(int x=-4;x<=4;x++){ float k=exp(-float(x*x+y*y)*.11); b+=k*step(-90.,textureLod(tH,vUv+vec2(float(x),float(y))*P*1.8,0.).g); w+=k; } o=vec4(s,1./sqrt(1.+dot(g,g)),b/w,max(h,-60.)); }`;
// r = metros que o ar correu sobre o casco desde o bordo de ataque (leque de cinco caminhos rumo ao nariz), b = casco
const F_CALOR = `precision highp float; in vec2 vUv; out vec4 o; uniform highp sampler2D tex; uniform vec2 uF;
void main(){ vec4 c=textureLod(tex,vUv,0.); float s=0.; for(int j=-2;j<=2;j++){ float a=float(j)*.17, L=22.; vec2 f=mat2(cos(a),sin(a),-sin(a),cos(a))*uF; for(int i=1;i<=80;i++){ float r=22.*pow(float(i)/80.,2.); if(textureLod(tex,vUv+f*r,0.).b<.5){ L=r; break; } } s+=L*.2; } o=vec4(s,c.g,c.a,c.b); }`;

export const G_PLASMA = `
uniform sampler2D tPl; uniform mat4 uPlM; uniform vec4 uPl,uPlE;   // uPl: brilho por fora, tempo, afastamento do choque (m), brilho por dentro da cabine; uPlE: lado da nave e centro da esteira no mapa; uPlM: mundo -> mapa (por fora) ou mundo -> cabine
#define VAZ 130.
vec3 corPl(float k){ return mix(mix(vec3(1.,.40,.115),vec3(1.,.185,.042),smoothstep(0.,.42,k)),vec3(.82,.055,.035),smoothstep(.38,1.,k)); }
float crista(float n,float k){ return max(0.,1.-abs(n*2.-1.)*k); }
float nD(vec3 p){ return textureLod(uDet,p,0.).a; }
// por dentro: línguas de gás que sobem do nariz e passam por cima da cobertura. Eixos da cabine (nariz em -z): W = rumo do gás, n = distância da linha de corrente ao olho, l = quanto o gás já subiu acima da beira do vidro
vec3 linguas(vec3 o,vec3 d,float jit){ const vec3 W=vec3(0.,.602,.799),Q=vec3(0.,.799,-.602); float b=dot(d,Q), tp=uPl.y; if(b<.04) return vec3(0); vec3 s=vec3(0); float t=.5/b;
  for(int i=0;i<44;i++){ float dt=t*.062; vec3 p=o+d*(t+dt*jit); t+=dt; float n=dot(p,Q), a=dot(p,W), l=max(a+2.36*n,0.); if(n>6.5) break;
    float z=a-tp*10., u0=l/n; vec2 q=vec2(p.x,n);
    q+=(vec2(nD(vec3(q*.11,z*.085)),nD(vec3(q.yx*.11+.5,z*.085+.3)))-.5)*min(.3+1.1*l,3.4)*1.3;
    q+=(vec2(nD(vec3(q*.42,z*.32)),nD(vec3(q.yx*.42+.5,z*.32+.3)))-.5)*min(.1+.34*l,1.1);
    float h=.42+1.45*pow(clamp(nD(vec3(q*.15+.2,tp*.55))*2.4-.75,0.,1.),1.4), u=u0/h, env=exp(-u*u*1.3)+.03*exp(-u0*.6);   // a altura da língua muda umas 3 vezes por segundo
    float f1=crista(nD(vec3(q*.23+.1,z*.085)),2.4), f2=crista(nD(vec3(q*.75+.4,z*.27)),2.2), f3=crista(nD(vec3(q*2.3,z*.8)),2.), bu=smoothstep(.38,.60,nD(vec3(q*.27+.6,z*.12)));
    float lf=3.0*(f1-.62)+3.3*(f2-.62)/(1.+dt*dt*4.)+3.2*(f3-.6)/(1.+dt*dt*26.), es=env*(1.+3.*exp(-u0*2.6))*exp(lf)*mix(.04,1.,bu)*mix(.35,1.,smoothstep(-1.1,-.3,p.x/n));
    s+=mix(corPl(clamp(.20+.42*u-.13*lf,0.,1.)),vec3(1.,.13,.24),smoothstep(.6,1.5,u)*.65)*es*dt; }
  return s; }
void volume(vec3 ro,vec3 d,float tmax,float jit,out vec3 L,out float T){ L=vec3(0); T=1.; jit=fract(ign(gl_FragCoord.xy+17.3)+uJit.z);
  if(uPl.w>0.&&tmax>7.){ vec3 s=linguas((uPlM*vec4(ro,1.)).xyz,mat3(uPlM)*d,jit)*.05; L=s/(1.+dot(s,vec3(.35,.5,.15))*.55)*uPl.w; }
  if(uPl.x<=0.) return;
  vec3 q0=(uPlM*vec4(ro,1.)).xyz, q1=mat3(uPlM)*d; vec3 a=vec3(q0.xy*${MEIA}.,(q0.z*2.-1.)*${PROF}.), v=vec3(q1.xy*${MEIA}.,q1.z*${2 * PROF}.);
  // cilindro em volta do eixo do escoamento
  const float R=${(MEIA * .97).toFixed(2)}; float A=dot(v.xy,v.xy), B=dot(a.xy,v.xy), C=dot(a.xy,a.xy)-R*R, D=B*B-A*C; if(D<=0.) return; D=sqrt(D); float t0=max((-B-D)/A,0.), t1=min((-B+D)/A,tmax);
  float za=(${PROF - 9}.-a.z)/v.z, zb=(-420.-a.z)/v.z; t0=max(t0,min(za,zb)); t1=min(t1,max(za,zb)); if(t1<=t0) return;
  float t=t0, dt=.1, lad=mix(.42,1.,abs(v.z)); vec3 s=vec3(0), h=vec3(0); bool fora=true;
  for(int i=0;i<PASSOS_PL;i++){ vec3 p=a+v*(t+dt*jit); vec2 w=p.xy/${2 * MEIA}.+.5; vec4 c=textureLod(tPl,w,0.); float x=c.r+uPl.z-p.z;
    // passo miúdo na camada de choque, que tem palmos de espessura, e largo na esteira
    if(x<0.){ fora=true; t+=dt; dt=clamp(-x*.42,.05,3.); if(t>t1) break; continue; }
    if(fora&&dt>.06){ dt=.05; continue; } fora=false;   /* entrou com o passo largo de fora: refaz miudo, senao a primeira amostra pesa demais e o brilho sai tramado */
    float bor=1.-smoothstep(R*.70,R,length(p.xy)), tras=max(c.a-p.z,0.), som=smoothstep(.0,.8,tras)*step(.5,c.b), z=p.z+uPl.y*VAZ;
    // camada de choque: o brilho cai muito rápido com a inclinação do choque, então acende o nariz e os bordos e deixa ver a barriga
    float gp=pow(c.g,8.); h+=(vec3(.62,.34,1.)*exp(-pow((x-.05)/.06,2.))*.05+mix(vec3(1.,.25,.08),vec3(1.,.54,.27),gp)*smoothstep(.02,.14,x)*exp(-x/.22))*gp*(1.-som)*smoothstep(0.,.35,c.b)*mix(1.,.3,smoothstep(.60,1.,c.b))*(c.b>.5?exp(-max(c.r-c.a-.12,0.)*5.):1.)*dt*bor;
    if(x>.2&&!(c.b>.5&&c.a<p.z+.05)){
      // gás que escapa pelos bordos: afunila atrás da nave, enrola em dois vórtices, ondula, se parte e se mistura
      float af=mix(1.,.34,smoothstep(1.,38.,x))+max(x-60.,0.)*.0022; vec2 l=uPlE.xy, b=uPlE.zw, q=b+(p.xy-b)/af; float lt=dot(q-b,l), sg=lt>0.?1.:-1.; vec2 k=b+l*sg*4.4, r=q-k; float th=sg*1.1*(1.-exp(-x/45.))*exp(-dot(r,r)/9.)*smoothstep(0.,14.,x); q=k+vec2(r.x*cos(th)-r.y*sin(th),r.x*sin(th)+r.y*cos(th));
      q+=(vec2(nD(vec3(q*.021,z*.0062)),nD(vec3(q.yx*.021+.5,z*.0062+.3)))-.5)*min(.35+.13*x,10.)*1.35; q+=(vec2(nD(vec3(q*.095,z*.026)),nD(vec3(q.yx*.095+.5,z*.026+.3)))-.5)*min(.20+.085*x,3.4)*1.35; q+=(vec2(nD(vec3(q*.34+.2,z*.095)),nD(vec3(q.yx*.34+.7,z*.095+.6)))-.5)*min(.06+.03*x,.9)*1.35;
      float lod=min(2.4+.22*min(x,8.)+x*.025,6.), m=textureLod(tPl,q/${2 * MEIA}.+.5,lod).b, be=4.*m*(1.-m)*smoothstep(.15,1.2,x);
      float perfil=be*(exp(-x/1.7)*1.7+exp(-x/26.)*.09*smoothstep(4.,18.,x))*1.2+m*m*smoothstep(5.,30.,x)*(exp(-x/42.)+exp(-x/160.)*.10)*1.6;
      if(perfil>.0006){ // cada tamanho de fio some quando o passo da marcha o pula, senão vira pontilhado
        float f1=crista(nD(vec3(q*.060,z*.0105)),2.6), f2=crista(nD(vec3(q*.23+.3,z*.050)),2.5), f3=crista(nD(vec3(q*.80+.7,z*.17)),2.4), n1=textureLod(uRuido,vec3(q*.024+.2,z*.0085),0.).g;
        float lf=(2.9*(f1-.62)/(1.+dt*dt*.36)+2.9*(f2-.62)/(1.+dt*dt*1.8)+2.3*(f3-.6)/(1.+dt*dt*12.)+4.4*(n1-.47))*1.15, es=perfil*(1.-.99*som*exp(-tras*tras/170.))*smoothstep(0.,16.,t+1.);
        s+=(corPl(clamp(.6+x*.007-.17*lf-.34*m*smoothstep(3.,22.,x),0.,1.))*exp(lf)*.07+vec3(.85,.17,.24)*.013)*es*dt*bor; } }
    t+=dt; dt=(.085+max(0.,x-1.)*.020)*lad; if(x<.6) dt=min(dt,.05); else if(x>1.) dt=max(dt,.13); if(t>=t1) break; dt=min(min(dt,5.),t1-t); }   /* o ultimo passo para na superficie: inteiro, ele desenhava aneis no casco */
  h*=4.5; L+=(s/(1.+dot(s,vec3(.35,.5,.15))*1.)+h/(1.+dot(h,vec3(.35,.5,.15))*.45))*uPl.x; }   // o gás grosso satura na própria cor em vez de estourar em bege
`;

export class Plasma {
  constructor(nuc) {
    this.nuc = nuc; const rt = (o) => nuc.rt(LADO, LADO, { type: THREE.FloatType, ...o });
    this.a = rt(); this.b = rt(); this.c = rt({ generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.d = rt();
    this.mX = passeMat(F_DILATA, { tex: u(null), eixo: u(new THREE.Vector2(1, 0)), bruto: u(1) }); this.mY = passeMat(F_DILATA, { tex: u(null), eixo: u(new THREE.Vector2(0, 1)), bruto: u(0) }); this.mJ = passeMat(F_JUNTA, { tex: u(null), tH: u(null) }); this.mC = passeMat(F_CALOR, { tex: u(this.c.texture), uF: u(new THREE.Vector2()) });
    this.uni = { tPl: u(this.c.texture), uPlM: u(new THREE.Matrix4()), uPl: u(new THREE.Vector4(0, 0, .14, 0)), uPlE: u(new THREE.Vector4(1, 0, 0, 0)) };
    this.op = { volume: G_PLASMA, defs: { PASSOS_PL: 230 }, uniforms: this.uni };
  }
  // ar = direção (mundo) de onde vem o ar; b = cena base com a nave já posicionada
  mapa(b, ar) {
    const g = b.nave.grupo, p = g.parent, n = this.nuc, M = this.uni.uPlM.value; b.soNave.add(g); g.updateMatrixWorld(true);
    b.so.faz(1, b.soNave, new THREE.Vector3().setFromMatrixPosition(g.matrixWorld), ar, MEIA, PROF); b.so.desliga(1); if (p) p.add(g);
    M.copy(b.so.uni.uSM1.value);
    // eixos da nave dentro do mapa: nariz (para medir o caminho do ar) e asa (para os vórtices)
    const e = M.elements, no = (x, y, z) => { const v = new THREE.Vector3(x, y, z).transformDirection(g.matrixWorld); return [e[0] * v.x + e[4] * v.y + e[8] * v.z, e[1] * v.x + e[5] * v.y + e[9] * v.z]; }, F = no(0, 0, -1), A = no(1, 0, 0), l = Math.hypot(...A); this.mC.uniforms.uF.value.set(F[0] * .5, F[1] * .5); this.uni.uPlE.value.set(A[0] / l, A[1] / l, -F[0] * MEIA * 4, -F[1] * MEIA * 4);
    this.mX.uniforms.tex.value = b.so.uni.uS1.value; n.passe(this.mX, this.a); this.mY.uniforms.tex.value = this.a.texture; n.passe(this.mY, this.b); this.mJ.uniforms.tex.value = this.b.texture; this.mJ.uniforms.tH.value = this.a.texture; n.passe(this.mJ, this.c); n.passe(this.mC, this.d);
    b.nave.uni.tCal.value = this.d.texture; b.nave.uni.uPlM.value.copy(M);
  }
}
