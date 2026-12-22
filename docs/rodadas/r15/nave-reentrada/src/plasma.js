// Plasma da reentrada. A nave é desenhada vista de onde vem o ar; desse mapa saem a onda de choque colada no casco (envelope de paraboloides:
// a mesma forma r² ∝ x dos choques hipersônicos), a esteira que o gás quente deixa para trás e o caminho que o ar já correu sobre o casco (calor).
import { THREE, passeMat, u } from './nucleo.js';

const MEIA = 17, PROF = 24, LADO = 1024, RC = 3.4;   // meia largura do mapa (m), meia profundidade (m), texels, 2 × raio de curvatura do choque (m)

// dilatação separável: S(u) = max(h(u+r) - r²/RC)
const F_DILATA = `precision highp float; in vec2 vUv; out vec4 o; uniform highp sampler2D tex; uniform vec2 eixo; uniform float bruto;
float le(vec2 p){ if(bruto>.5){ float m=0.; for(int j=0;j<4;j++)for(int i=0;i<4;i++) m=max(m,textureLod(tex,p+(vec2(float(i),float(j))-1.5)*.25/${LADO}.,0.).r); return m>0.?(m*2.-1.)*${PROF}.:-99.; } return textureLod(tex,p,0.).r; }
void main(){ float s=-99., h=le(vUv); for(int i=-84;i<=84;i++){ float r=float(i)*${(4 * MEIA / LADO).toFixed(6)}; s=max(s,le(vUv+eixo*float(i)*2./${LADO}.)-r*r/${RC.toFixed(2)}); } o=vec4(s,h,0.,1.); }`;
// alisa o envelope e guarda: r = choque, g = cosseno entre a normal do choque e o ar, b = silhueta, a = casco
const F_JUNTA = `precision highp float; in vec2 vUv; out vec4 o; uniform highp sampler2D tex,tH; const float P=1./${LADO}.;
float S(vec2 q){ float s=0.,w=0.; for(int y=-4;y<=4;y++)for(int x=-4;x<=4;x++){ float k=exp(-float(x*x+y*y)*.11); s+=k*textureLod(tex,q+vec2(float(x),float(y))*P*2.2,0.).r; w+=k; } return s/w; }
void main(){ float s=S(vUv), d=${(2 * MEIA / LADO * 8).toFixed(6)}; vec2 g=vec2(S(vUv+vec2(4.*P,0))-S(vUv-vec2(4.*P,0)),S(vUv+vec2(0,4.*P))-S(vUv-vec2(0,4.*P)))/d; float h=textureLod(tH,vUv,0.).g; o=vec4(s,1./sqrt(1.+dot(g,g)),step(-90.,h),max(h,-60.)); }`;
// r = metros que o ar correu sobre o casco desde o bordo de ataque (leque de cinco caminhos rumo ao nariz), b = casco
const F_CALOR = `precision highp float; in vec2 vUv; out vec4 o; uniform highp sampler2D tex; uniform vec2 uF;
void main(){ vec4 c=textureLod(tex,vUv,0.); float s=0.; for(int j=-2;j<=2;j++){ float a=float(j)*.17, L=22.; vec2 f=mat2(cos(a),sin(a),-sin(a),cos(a))*uF; for(int i=1;i<=80;i++){ float r=22.*pow(float(i)/80.,2.); if(textureLod(tex,vUv+f*r,0.).b<.5){ L=r; break; } } s+=L*.2; } o=vec4(s,c.g,c.a,c.b); }`;

export const G_PLASMA = `
uniform sampler2D tPl; uniform mat4 uPlM; uniform vec4 uPl,uPlE; uniform vec3 uPlAr; uniform float uK[16];   // uPl: brilho por fora, tempo, afastamento do choque (m), brilho por dentro da cabine; uPlE: lado da nave e centro da esteira no mapa
#define VAZ 230.
vec3 corPl(float k){ return mix(mix(vec3(1.,.50,.19),vec3(1.,.205,.046),smoothstep(0.,.40,k)),vec3(.80,.050,.022),smoothstep(.38,1.,k)); }
float crista(float n,float k){ return max(0.,1.-abs(n*2.-1.)*k); }
void volume(vec3 ro,vec3 d,float tmax,float jit,out vec3 L,out float T){ L=vec3(0); T=1.;
  if(uPl.x<=0.) return; jit=fract(ign(gl_FragCoord.xy+17.3)+uJit.z);
  vec3 q0=(uPlM*vec4(ro,1.)).xyz, q1=mat3(uPlM)*d; vec3 a=vec3(q0.xy*${MEIA}.,(q0.z*2.-1.)*${PROF}.), v=vec3(q1.xy*${MEIA}.,q1.z*${2 * PROF}.);
  // cilindro em volta do eixo do escoamento
  const float R=${(MEIA * .97).toFixed(2)}; float A=dot(v.xy,v.xy), B=dot(a.xy,v.xy), C=dot(a.xy,a.xy)-R*R, D=B*B-A*C; if(D<=0.) return; D=sqrt(D); float t0=max((-B-D)/A,0.), t1=min((-B+D)/A,tmax);
  float za=(${PROF - 9}.-a.z)/v.z, zb=(-420.-a.z)/v.z; t0=max(t0,min(za,zb)); t1=min(t1,max(za,zb)); if(t1<=t0) return;
  float t=t0, dt=.1, lad=mix(.42,1.,abs(v.z)); vec3 s=vec3(0);
  for(int i=0;i<PASSOS_PL;i++){ vec3 p=a+v*(t+dt*jit); vec2 w=p.xy/${2 * MEIA}.+.5; vec4 c=textureLod(tPl,w,0.); float x=c.r+uPl.z-p.z;
    // passo miúdo na camada de choque, que tem palmos de espessura, e largo na esteira
    if(x<0.){ t+=dt; dt=clamp(-x*.42,.07,3.); if(t>t1) break; continue; }
    float bor=1.-smoothstep(R*.70,R,length(p.xy)), tras=max(c.a-p.z,0.), som=smoothstep(.0,.8,tras)*step(.5,c.b), z=p.z+uPl.y*VAZ;
    // camada de choque: o brilho cai muito rápido com a inclinação do choque, então acende o nariz e os bordos e deixa ver a barriga
    float g=c.g, gp=pow(g,uK[6]), m2=textureLod(tPl,w,3.).b; vec3 e=(vec3(.62,.34,1.)*exp(-pow((x-.07)/.075,2.))*uK[5]+mix(vec3(1.,.27,.10),vec3(1.,.52,.27),gp)*smoothstep(.03,.20,x)*exp(-x/uK[7]))*gp*(1.-som)*smoothstep(.0,.25,m2)*mix(1.,uK[13],smoothstep(.60,1.,m2))*uK[1];
    float frente=c.b*step(c.a,p.z+.05); if(x>.25&&frente<.5){
      // gás que escapa pelos bordos: afunila atrás da nave, enrola em dois vórtices, ondula, se parte e se mistura
      float af=mix(1.,uK[8],smoothstep(3.,60.,x))+max(x-60.,0.)*.0022; vec2 l=uPlE.xy, b=uPlE.zw, q=b+(p.xy-b)/af; float lt=dot(q-b,l), sg=lt>0.?1.:-1.; vec2 k=b+l*sg*4.4, r=q-k; float th=sg*uK[9]*(1.-exp(-x/45.))*exp(-dot(r,r)/9.)*smoothstep(0.,14.,x); q=k+vec2(r.x*cos(th)-r.y*sin(th),r.x*sin(th)+r.y*cos(th));
      vec2 o1=vec2(textureLod(uDet,vec3(q*.021,z*.0068),0.).a,textureLod(uDet,vec3(q.yx*.021+.5,z*.0068+.3),0.).a)-.5; q+=o1*min(.4+.13*x,8.)*uK[10];
      vec2 o2=vec2(textureLod(uDet,vec3(q*.085,z*.026),0.).a,textureLod(uDet,vec3(q.yx*.085+.5,z*.026+.3),0.).a)-.5; q+=o2*min(.08+.05*x,2.4)*uK[10];
      vec2 wq=q/${2 * MEIA}.+.5; float lod=clamp(2.2+x*.05,0.,6.), m=textureLod(tPl,wq,lod).b, be=4.*m*(1.-m);
      float beira=be*smoothstep(.2,1.6,x), perfil=beira*(exp(-x/7.)*uK[3]+exp(-x/40.)*.12*uK[3])+m*sqrt(m)*(1.-exp(-x/20.))*(exp(-x/48.)+exp(-x/150.)*.12)*uK[4];
      if(perfil>.0006){ float solto=smoothstep(4.,60.,x);
        float f1=crista(textureLod(uDet,vec3(q*.052,z*mix(.0060,.013,solto)),0.).a,2.6), f2=crista(textureLod(uDet,vec3(q*.17+.3,z*mix(.019,.045,solto)),0.).a,2.4), f3=crista(textureLod(uDet,vec3(q*.55+.7,z*mix(.06,.17,solto)),0.).a,2.2), n1=textureLod(uRuido,vec3(q*.030+.2,z*.009),0.).g;
        float lf=(3.1*(f1-.62)+2.5*(f2-.62)+1.5*(f3-.6)+4.*(n1-.46))*uK[2], es=perfil*exp(lf)*(1.-uK[11]*som*exp(-tras/16.));
        e+=corPl(clamp(uK[12]+x*.008-.17*lf,0.,1.))*es*uK[0]; } e+=vec3(1.,.30,.27)*beira*exp(-x/16.)*uK[14]; }
    s+=e*dt*bor; t+=dt; dt=(.085+max(0.,x-1.)*.024)*lad; if(x>1.) dt=max(dt,.13); dt=min(dt,5.); if(t>t1) break; }
  L+=s*uPl.x; }
`;

export class Plasma {
  constructor(nuc) {
    this.nuc = nuc; const rt = (o) => nuc.rt(LADO, LADO, { type: THREE.FloatType, ...o });
    this.a = rt(); this.b = rt(); this.c = rt({ generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.d = rt();
    this.mX = passeMat(F_DILATA, { tex: u(null), eixo: u(new THREE.Vector2(1, 0)), bruto: u(1) }); this.mY = passeMat(F_DILATA, { tex: u(null), eixo: u(new THREE.Vector2(0, 1)), bruto: u(0) }); this.mJ = passeMat(F_JUNTA, { tex: u(null), tH: u(null) }); this.mC = passeMat(F_CALOR, { tex: u(this.c.texture), uF: u(new THREE.Vector2()) });
    this.uni = { tPl: u(this.c.texture), uPlM: u(new THREE.Matrix4()), uPl: u(new THREE.Vector4(0, 0, .34, 0)), uPlE: u(new THREE.Vector4(1, 0, 0, 0)), uPlAr: u(new THREE.Vector3(0, 0, -1)), uK: u([.075, 2.2, 1.5, 1.5, 1.4, .25, 8, .34, .42, 1.4, 1, .93, .40, .3, .02, 0]) };
    this.op = { volume: G_PLASMA, defs: { PASSOS_PL: 190 }, uniforms: this.uni };
  }
  // ar = direção (mundo) de onde vem o ar; b = cena base com a nave já posicionada
  mapa(b, ar) {
    const g = b.nave.grupo, p = g.parent, n = this.nuc, M = this.uni.uPlM.value; b.soNave.add(g); g.updateMatrixWorld(true);
    b.so.faz(1, b.soNave, new THREE.Vector3().setFromMatrixPosition(g.matrixWorld), ar, MEIA, PROF); b.so.desliga(1); if (p) p.add(g);
    M.copy(b.so.uni.uSM1.value); this.uni.uPlAr.value.copy(ar);
    // eixos da nave dentro do mapa: nariz (para medir o caminho do ar) e asa (para os vórtices)
    const e = M.elements, no = (x, y, z) => { const v = new THREE.Vector3(x, y, z).transformDirection(g.matrixWorld); return [e[0] * v.x + e[4] * v.y + e[8] * v.z, e[1] * v.x + e[5] * v.y + e[9] * v.z]; }, F = no(0, 0, -1), A = no(1, 0, 0), l = Math.hypot(...A); this.mC.uniforms.uF.value.set(F[0] * .5, F[1] * .5); this.uni.uPlE.value.set(A[0] / l, A[1] / l, -F[0] * MEIA * 4, -F[1] * MEIA * 4);
    this.mX.uniforms.tex.value = b.so.uni.uS1.value; n.passe(this.mX, this.a); this.mY.uniforms.tex.value = this.a.texture; n.passe(this.mY, this.b); this.mJ.uniforms.tex.value = this.b.texture; this.mJ.uniforms.tH.value = this.a.texture; n.passe(this.mJ, this.c); n.passe(this.mC, this.d);
    b.nave.uni.tCal.value = this.d.texture; b.nave.uni.uPlM.value.copy(M);
  }
}
