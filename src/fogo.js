// Jato dos motores. O escoamento médio (células de choque, camada de mistura, cor) é assado num mapa z × r;
// o volume é marchado por raio lendo esse mapa e a turbulência, e o fundo atrás dele sai desviado pelo calor.
import { THREE, passeMat, u, tremor, suave } from './nucleo.js';
import { chamaDe } from './bocal.js';

// Forma do jato, comum ao mapa e ao volume: z em m a partir da boca, negativo dentro do bocal.
const G_FORMA = `uniform float uRe,uK,uTg,uComp,uSol; uniform vec4 uBo; const float ZB=2.;   // uBo: z da dobradiça, z da garganta, raio da garganta, z dos anéis de chama
float raioJ(float z){ return uRe+uK*log(1.+max(z,0.)*uTg/uK); }                      // meia altura da camada de mistura
float camada(float z){ z=max(z,0.); return .03+.055*z*(1.-uSol)+.42*uSol*(raioJ(z)-uRe); }   // espessura dela; no vácuo o gás se dilui sem borda
float borda(float z){ return z<0.?(z<uBo.y?mix(.785,uBo.z,clamp((z-uBo.x)/(uBo.y-uBo.x),0.,1.)):mix(uBo.z,uRe+.06,(z-uBo.y)/-uBo.y)):raioJ(z)+2.*camada(z); }`;

// Solução linear do jato supersônico (Prandtl–Pack): soma de modos de Bessel. Cada modo morre rio abaixo na proporção da
// sua frequência, por isso a primeira célula tem cones e disco nítidos e as seguintes encurtam, amaciam e somem.
// O .6 na fase desfaz parte do giro que a teoria linear dá a cada foco: o choque real repete o "X" em todas as células.
const F_MAPA = `precision highp float; in vec2 vUv; out vec4 o; uniform float uL0,uForca,uAm,uLf,uDen,uDiv,uLos; uniform vec3 uEst; uniform vec3 cNuc,cBor,cAzul; ${G_FORMA}
const float PI=3.14159265;
float J0(float x){ if(x<3.){ x*=x/9.; return 1.+x*(-2.2499997+x*(1.2656208+x*(-.3163866+x*(.0444479-x*.0039444)))); } return .79788456*(1.-.00692/(x*x)*9.)/sqrt(x)*cos(x-.78539816-.125/x); }
void main(){
  float z=mix(-ZB,uComp,vUv.x), zp=max(z,0.), B=raioJ(zp), dl=camada(zp), r=vUv.y*borda(z), e=min(r/B,1.), k=zp/uComp;
  float f=zp/uL0*(1.+zp/(14.*uL0)), s=0., w=0.;   // s: pressão; w: a mesma onda atrasada pela queima, que deixa cauda depois de cada disco
  for(int n=1;n<=24;n++){ float a=(float(n)-.25)*PI, q=a+.125/a-.0807/(a*a*a), l=q*.45, g=(q+.6)*f, h=(n%2==1?-1.:1.)*sqrt(2.*PI/q)*exp(-(.05+uAm*q)*f-pow(float(n)/15.,2.))*J0(q*e); s+=h*cos(g); w+=h*(cos(g)+l*sin(g))/(1.+l*l); }
  float nuc=1.-smoothstep(B-1.6*dl,B-.1*dl,r), per=1.-smoothstep(B-2.2*dl,B+.4*dl,r); s*=nuc; w*=nuc; s=s>0.?2.*(1.-exp(-s/2.)):s;
  float fim=1.-smoothstep(.5,1.,k), den=pow(uRe/B,2.6);
  vec3 cB=cBor*mix(vec3(1.),vec3(1.,.85,.62),min(zp/uLf*.4,1.)), cN=mix(cB*1.7,cNuc,sqrt(den));
  // pós-combustor: o que a foto mostra é o losango cheio (dois cones de luz encostados no disco de Mach), mais fraco e mole a cada célula; as ondas finas da teoria ficam só por baixo
  float fn=floor(f*.5), ph=f-2.*fn-1., am=exp(-fn*.30), mo=1.+.15*fn, los=am*(1.35*pow(max(0.,1.-abs(ph)/(ph<0.?.90:1.12)-e/(.88*mo)),1.5)+.34*exp(-pow(e/.36,2.))), dis=am*exp(-pow(ph/(.09*mo),2.)-pow(e/(.24*mo),2.));
  s*=mix(1.,s>0.?.34:.16,uLos); w*=mix(1.,w>0.?.34:.16,uLos);
  vec3 E=(cN*exp(uForca*s)*.3+mix(cB,cN,.3)*exp(uForca*w)*.28)*per*exp(-zp/uLf)*mix(1.,.80,uLos)+uLos*nuc*(cN*los*8.+mix(cN,vec3(1.,.62,.24),.6)*dis*3.)*exp(-zp/(uLf*1.7));
  E+=cB*.5*exp(-pow((r-B+.8*dl)/dl,2.))*(1.-exp(-zp/1.6))*exp(-zp/(uLf*1.6));   // combustível que sobra queima na borda
  E+=cAzul*per*2./(1.+2.*exp(uForca*w))*exp(-zp/(uRe*4.))*smoothstep(.1,1.5,zp); E*=fim*den;
  E*=mix(.22,1.,smoothstep(-.05,.6,z));   // a expansão no divergente esfria o gás; ele volta a brilhar no primeiro choque
  // dentro do bocal: folhas de chama presas nos três anéis, que se abrem e enchem a câmara até a garganta; no divergente só o miolo, longe das pétalas
  float ca=0.;
  if(z<0.){ float d=z-uBo.w, R=borda(z), rs=r/R*.785, la=.020+.13*max(d,0.), dv=smoothstep(uBo.y-.12,uBo.y+.22,z); ca=1.-dv; vec3 y=(rs-vec3(.5,.24,.72))/la; float an=dot(exp(-y*y),uEst);
    vec3 I=cNuc*(uDen*(.30*uEst.x+1.5*an)*smoothstep(.02,.16,d)*ca*(1.-smoothstep(R*.94,R,r))+uDiv*dv*(1.-smoothstep(R*.45,R*.92,r))); E=mix(I,E*(1.-smoothstep(R*.6,R*.97,r)*smoothstep(0.,-.3,z)),smoothstep(-.35,0.,z)); }
  if(z<0.&&vUv.y>.995) E=vec3(0.);   // por fora da parede do bocal não há gás; sem isto a última linha do mapa se repete até a borda do volume e vira um risco na boca do motor
  o=vec4(E,z<0.?mix(.5,.9,ca):smoothstep(B-1.9*dl,B-.2*dl,r));
}`;

const F = `precision highp float; precision highp sampler3D;
in vec3 vL; out vec4 o; uniform vec3 uOlho,uFrente,uJit; uniform vec2 uDZ,uRes,uVai; uniform highp sampler2D tProf; uniform sampler2D tFundo,tMapa; uniform highp sampler3D uRuido,uDet;
uniform float uPot,uFog,uAb,uFim,uCalor,uPix,uLado; uniform vec3 uTeto; ${G_FORMA}
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float dist(float d){ return uDZ.x/(d+uDZ.y); }
// trecho do raio dentro do cone r=a+b·(z+ZB) e entre z=-ZB e z=fim
vec2 trecho(vec3 d,float a,float b,float fim){
  float x=(-ZB-uOlho.z)/d.z, y=(fim-uOlho.z)/d.z, ro=a+b*(uOlho.z+ZB), A=dot(d.xy,d.xy)-b*b*d.z*d.z, B=dot(uOlho.xy,d.xy)-b*d.z*ro, D=B*B-A*(dot(uOlho.xy,uOlho.xy)-ro*ro);
  vec2 t=vec2(max(min(x,y),0.),max(x,y)); if(D<0.) return vec2(0.); if(abs(A)<1e-6) A=1e-6; D=sqrt(D); x=(-B-D)/A; y=(-B+D)/A;
  if(A>0.) return vec2(max(t.x,x),min(t.y,y)); return d.z>0.?vec2(max(t.x,max(x,y)),t.y):vec2(t.x,min(t.y,min(x,y)));
}
void main(){
  vec3 d=normalize(vL-uOlho); if(abs(d.z)<1e-5) d.z=1e-5; float esc=max(1e-4,dot(d,uFrente)), dep=texelFetch(tProf,ivec2(gl_FragCoord.xy),0).r, tf=dep>0.?dist(dep)/esc:1e9;
  vec2 h=trecho(d,uRe*1.5,uAb*1.3+.05,uFim); h.y=min(h.y,tf); if(h.y<=h.x) discard;
  float j=fract(ign(gl_FragCoord.xy)+uJit.z); vec3 L=vec3(0);
  vec2 t=trecho(d,max(uRe*1.12,.80),uAb,uComp); t.y=min(t.y,tf);
  if(t.y>t.x){ int n=int(clamp((t.y-t.x)/.045,10.,float(PASSOS)*(1.-.5*uSol))); float dt=(t.y-t.x)/float(n);
    for(int i=0;i<n;i++){
      vec3 p=uOlho+d*(t.x+dt*(float(i)+j)); vec3 q=vec3(uLado,uLado,p.z*.055-uVai.x); p.xy+=(sin(6.2832*(q.z*vec2(3.,4.)+uLado))+.7*sin(6.2832*(q.z*vec2(8.,7.)+uLado*3.)))*.0065*max(p.z-1.,0.);   // o eixo ondula rio abaixo
      float bo=borda(p.z), r=length(p.xy)/bo, dl=camada(p.z)/bo;
      float ca=smoothstep(uBo.y+.25,uBo.y-.15,p.z); q.xy+=p.xy/bo*mix(.5,2.4,ca); float a=textureLod(uRuido,q,0.).g-.45, b=textureLod(uRuido,q*vec3(2.,2.,2.)+.37,0.).b-.45;
      vec4 m=textureLod(tMapa,vec2((p.z+ZB)/(uComp+ZB),r+(a*5.+b*2.5)*dl*smoothstep(.15,.7,r)),0.);
      if(ca>0.) m.rgb*=1.+.45*ca*cos(12.*atan(p.y,p.x));   // os 12 braços também seguram chama
      L+=m.rgb*mix(1.,min(exp(a*9.+b*7.-.6),5.),m.a)*dt;
    } }
  // calor: o desvio muda a cada amostra do quadro e vira borrão na soma; cada amostra já espalha o seu em 4 leituras
  vec2 v=vec2(0); for(int i=0;i<3;i++){ vec3 p=uOlho+d*mix(h.x,h.y,(float(i)+uJit.z)/3.); float bo=borda(p.z)*1.3; v+=(textureLod(uDet,vec3(p.xy*.5,p.z*.16-uVai.y)+uLado,0.).rg-.45)*(1.-smoothstep(.35,1.,length(p.xy)/bo))*exp(-max(p.z,0.)*1.6/uFim); }
  v*=uCalor/uPix*(1.-min(1.,h.x/tf)); vec3 fu=vec3(0); for(int i=0;i<4;i++){ vec2 x=gl_FragCoord.xy+v*(.7+.2*float(i)); float dq=texelFetch(tProf,clamp(ivec2(x),ivec2(0),ivec2(uRes)-1),0).r; fu+=textureLod(tFundo,(dq>0.&&dist(dq)<h.x*esc?gl_FragCoord.xy:x)/uRes,0.).rgb*.25; }
  vec3 T=exp(-L*uPot/uTeto);   // gás espesso satura na cor do corpo negro em vez de estourar
  o=vec4(fu*mix(vec3(1.),T,uFog)+uTeto*(1.-T)*uFog,1.);
}`;

export class Jatos {
  // nave: instância de Nave; luz: THREE.Scene onde os volumes são desenhados depois da composição
  constructor(nuc, ceu, nave, luz, passos = 72) {
    this.nave = nave; this.l = []; const V3 = () => new THREE.Vector3(), V2 = () => new THREE.Vector2();
    this.rt = nuc.rt(1536, 256); this.rt.texture.wrapS = this.rt.texture.wrapT = THREE.ClampToEdgeWrapping;
    const forma = { uRe: u(.85), uK: u(.01), uTg: u(0), uComp: u(14), uSol: u(0), uBo: u(new THREE.Vector4(-1.2, -.8, .5, -1.7)) };
    this.mapa = passeMat(F_MAPA, { ...forma, uL0: u(1), uForca: u(1), uAm: u(.1), uLf: u(4), uDen: u(1), uDiv: u(.1), uLos: u(0), uEst: u(V3()), cNuc: u(V3()), cBor: u(V3()), cAzul: u(V3()) });
    this.uni = { ...forma, tProf: u(null), tFundo: u(null), tMapa: u(this.rt.texture), uRuido: u(ceu.ruido), uDet: u(ceu.detalhe), uDZ: u(V2()), uRes: u(V2()), uJit: u(V3()), uVai: u(V2()), uFog: u(1), uAb: u(.1), uFim: u(20), uRaio: u(1), uCalor: u(0), uPix: u(.001), uTeto: u(V3()) };
    for (const [i, b] of [nave.bocaL, nave.bocaR].entries()) {
      const uni = { ...this.uni, uOlho: u(V3()), uFrente: u(V3()), uPot: u(1), uLado: u(i * .43) };
      const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3, uniforms: uni, defines: { PASSOS: passos }, side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
        vertexShader: 'uniform float uRaio,uFim; out vec3 vL; void main(){ vL=vec3(position.xy*2.*uRaio,(position.z+.5)*(uFim+2.)-2.); gl_Position=projectionMatrix*modelViewMatrix*vec4(vL,1.); }', fragmentShader: F,
      }));
      // o fundo refratado é uma cópia do que já foi composto
      m.onBeforeRender = (r) => {
        if (this.fu?.image.width !== nuc.w || this.fu.image.height !== nuc.h) { this.fu?.dispose(); this.fu = new THREE.FramebufferTexture(nuc.w, nuc.h); this.fu.type = THREE.HalfFloatType; this.fu.minFilter = this.fu.magFilter = THREE.LinearFilter; this.uni.tFundo.value = this.fu; }
        r.copyFramebufferToTexture(this.fu);
      };
      m.frustumCulled = false; m.matrixAutoUpdate = false; m.userData.b = b; luz.add(m); this.l.push(m);
    }
  }
  // pres: 1 no nível do mar .. 0 no vácuo; modo 0 pós-combustor (laranja), 1 foguete a metano (azul-violeta);
  // brilho: 1 de dia .. 1,7 à noite, quando a câmera enxerga a cauda fraca e a pluma parece mais longa (em altitude, 1 também no escuro)
  estado({ t, pot = 1, pres = 1, modo = 0, comp = null, abertura = .6, brilho = 1 }) {
    const q = this.uni, g = this.mapa.uniforms, mix = (a, b) => a + (b - a) * modo, exp = 1.004 / (pres + .004);
    // razão de pressão → Mach do jato expandido → comprimento da célula
    const npr = mix(2.3 + 1.1 * pot, 12 + 9 * pot) * exp, beta = Math.sqrt(6.667 * (npr ** .2308 - 1) - 1), Re = q.uRe.value = .585 + .355 * this.nave.uni.uAb.value;
    const bo = this.nave.bocal.est, zb = this.nave.bocaL.z, fogo = chamaDe(pot, modo); q.uBo.value.set(10.43 - zb, bo.z8 - zb, bo.r8, 9.9 - zb);   // o volume acompanha o bocal do quadro
    q.uK.value = Re * (exp ** .3 - 1) + .01; q.uTg.value = .22 * Math.log(exp); q.uSol.value = (1 - pres) ** 6; g.uL0.value = 1.22 * Re * exp ** .3 * beta;
    q.uComp.value = comp ?? (7 + 11 * pot) * (1 + (1 - pres) * 1.6) * Math.min(1, .5 + .3 * brilho); q.uAb.value = .17 + q.uTg.value * 1.7; q.uFim.value = q.uComp.value * 1.5; q.uRaio.value = Re * 1.5 + (q.uAb.value * 1.3 + .05) * (q.uFim.value + 2);
    const ganho = 1 + 8 * (1 - pres) ** 4; g.uDen.value = 5.5 / ganho; g.uDiv.value = .4 / ganho;   // a câmara não muda com a altitude
    const es = Math.max(bo.estagio, modo); g.uEst.value.set(suave(0, .2, es), suave(.2, .6, es), suave(.6, 1, es));   // acende pelo anel do ignitor, depois o de dentro e por fim o de fora
    g.uForca.value = mix(2.3, 1.8); g.uLos.value = 1 - modo; g.uAm.value = .016; g.uLf.value = q.uComp.value * .19;
    g.cNuc.value.set(mix(1, .5), mix(.43, .38), mix(.075, .72)); g.cBor.value.set(mix(.54, .2), mix(.145, .1), mix(.01, .42)); g.cAzul.value.set(mix(.03, .09), mix(.03, .11), mix(.095, .5));
    q.uTeto.value.set(mix(17, 13), mix(8.6, 9.5), mix(2.9, 15));
    q.uVai.value.set((t * 120 * .055) % 1, (t * 45 * .16) % 1); q.uCalor.value = .02 * (pres * pot) ** .5;   // sem ar em volta, ou com o motor apagado, não há o que refratar
    // o gás que se abre em altitude fica ralo; o ganho segura a pluma visível, como a exposição da câmera faria
    this.l.forEach((m, i) => { m.material.uniforms.uPot.value = .6 * fogo * brilho * ganho * (1 + .07 * tremor(t * 9, i * 3)); });
    this.nave.uni.uJatoC.value.set(mix(1, .5), mix(.35, .5), mix(.085, 1)).multiplyScalar(brilho ** .5 * (.4 + .6 * pres ** .4) * (1 + .07 * tremor(t * 9, 1)));   // luz do jato na traseira da nave
  }
  // por amostra, com a câmera já posicionada
  liga(nuc, cam) {
    const q = this.uni, n = cam.near, f = cam.far, k = Object.values(this.mapa.uniforms).map((x) => x.value.toArray?.() ?? x.value).join(); if (k !== this.k) { this.k = k; nuc.passe(this.mapa, this.rt); }
    q.tProf.value = nuc.rtCena.depthTexture; q.uDZ.value.set(f * n / (f - n), n / (f - n)); q.uJit.value.fromArray(nuc.jit); q.uRes.value.set(nuc.w, nuc.h); q.uPix.value = 2 * Math.tan(cam.fov * Math.PI / 360) / nuc.h;
    const pos = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld), fr = new THREE.Vector3(0, 0, -1).transformDirection(cam.matrixWorld);
    this.nave.grupo.updateMatrixWorld();
    for (const m of this.l) {
      m.matrix.makeTranslation(m.userData.b.x, m.userData.b.y, m.userData.b.z).premultiply(this.nave.grupo.matrixWorld); m.matrixWorld.copy(m.matrix); m.matrixWorldNeedsUpdate = false;
      const inv = m.matrix.clone().invert(); m.material.uniforms.uOlho.value.copy(pos).applyMatrix4(inv); m.material.uniforms.uFrente.value.copy(fr).transformDirection(inv);
    }
  }
}
