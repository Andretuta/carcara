// Disparo do canhão no vácuo: canal de plasma que se torce e se rompe em contas (instabilidades "kink" e "sausage" de uma coluna com corrente),
// gás da boca que se abre em cone e quatro jatos do freio, e gotas de metal em linha reta, freadas só pela perda de calor. Tudo função pura do tempo.
import { THREE, u, semente } from './nucleo.js';
import { Tracos } from './particulas.js';

const G_PROF = 'uniform highp sampler2D tProf; uniform vec2 uDZ; float fundoZ(){ float d=texelFetch(tProf,ivec2(gl_FragCoord.xy),0).r; return d>0.?uDZ.x/(d+uDZ.y):1e9; }';
const ADIT = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };

const V_FIO = `uniform vec3 uB,uD,uX,uY; uniform float uDt,uComp,uForca; uniform vec2 uPx; out vec2 vU; out vec3 vK; out float vZ;
float h1(float n){ return fract(sin(n*127.1+311.7)*43758.5453); }
float r1(float x){ float i=floor(x),f=fract(x); f=f*f*f*(f*(f*6.-15.)+10.); return mix(h1(i),h1(i+1.),f)*2.-1.; }
// desvio lateral (m) do fio j na distância s: hélice que abre com o tempo e ondula em quatro escalas
vec3 pt(float s,float j){ float g=1.-exp(-uDt/.24), am=(.003+.34*pow(g,1.5))*(.18+.82*smoothstep(0.,7.,s))*(j<.5?.42:.55+.6*h1(j*5.3)), a=6.2832*s/(2.7+.41*j)+j*2.4+uDt*(mod(j,2.)<.5?3.:-3.);
  vec2 v=vec2(cos(a),sin(a))*(.55+.3*r1(s*.21+j*7.))+.5*vec2(r1(s*.83+j*17.+uDt),r1(s*.83+j*31.-uDt))+.20*vec2(r1(s*3.1+j*11.+uDt*2.),r1(s*3.1+j*53.))+.07*vec2(r1(s*11.+j*5.),r1(s*11.+j*71.));
  if(j>8.5) v=vec2(0); return uB+uD*s+(uX*v.x+uY*v.y)*am; }
void main(){ float k=position.x,j=position.z,t=uDt,s=exp(k*log(1.+uComp))-1.,e=.004+.006*s,g=1.-exp(-t/.25);
  vec4 a=viewMatrix*vec4(pt(max(0.,s-e),j),1.),b=viewMatrix*vec4(pt(s+e,j),1.),c=viewMatrix*vec4(pt(s,j),1.); vZ=-c.z; vU=vec2(position.y*6.,0.); vK=vec3(0); gl_Position=vec4(9.,9.,9.,1.); if(max(a.z,max(b.z,c.z))>-.06) return;
  vec4 pa=projectionMatrix*a,pb=projectionMatrix*b,p=projectionMatrix*c; vec2 d=(pb.xy/pb.w-pa.xy/pa.w)*vec2(uPx.x,1.); d=dot(d,d)>1e-14?normalize(d):vec2(1,0);
  float w=j<.5?mix(.017,.034,g):j<8.5?mix(.004,.013,h1(j*3.7))*(1.+1.2*g):mix(.16,.75,g), W=max(w,1.05*uPx.y*vZ), q=j<.5?pow(w/W,.62):w/W;
  float I=j<.5?1500.*exp(-t/.045)+120.*exp(-t/.17)+6.*exp(-t/.5):j<8.5?(330.*exp(-t/.07)+52.*exp(-t/.21)+3.4*exp(-t/.6))*(.3+1.1*h1(j*9.1)):15.*exp(-t/.05)+1.6*exp(-t/.22);
  float n=r1(s*1.7+j*13.),m=r1(s*5.9+j*29.),bd=mix(1.,2.3*pow(clamp(.5+.62*n+.42*m,0.,1.4),2.2),smoothstep(.03,.30,t)); if(j>8.5) bd=1.;
  float tc=t+.10*n; vec3 cor=mix(mix(vec3(.50,.76,1.),vec3(.58,.40,1.),smoothstep(.05,.24,tc)),vec3(1.,.38,.10),smoothstep(.26,.62,tc)); if(j<.5) cor=mix(vec3(.82,.92,1.),cor,smoothstep(.02,.14,t));
  vK=cor*I*bd*q*uForca*smoothstep(0.,.03,s)*smoothstep(1.,.93,k); vU.y=W;
  p.xy+=vec2(-d.y,d.x)*position.y*6.*W*projectionMatrix[1][1]/vZ/vec2(uPx.x,1.)*p.w; gl_Position=p; }`;
const F_FIO = `precision highp float; in vec2 vU; in vec3 vK; in float vZ; out vec4 o; ${G_PROF}
void main(){ if(fundoZ()<vZ*.998) discard; float y=abs(vU.x); o=vec4(vK*(exp(-y*y*2.2)*3.+exp(-y*1.1)*.28*smoothstep(6.,3.,y)),0.); }`;

const F_GAS = `precision highp float; precision highp sampler3D; in vec3 vP; out vec4 o; ${G_PROF}
uniform vec3 uOlho,uFr,uB,uD,uX,uY,uJit; uniform float uR,uDt,uForca; uniform highp sampler3D uRuido;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
void main(){ vec3 d=normalize(vP-uOlho), q=uOlho-uB, D=vec3(dot(d,uX),dot(d,uY),dot(d,uD)), Q=vec3(dot(q,uX),dot(q,uY),dot(q,uD)); float R=uR*1.5, b=dot(Q,D), k=b*b-dot(Q,Q)+R*R; if(k<=0.) discard; k=sqrt(k);
  float t0=max(-b-k,0.), t1=min(-b+k,fundoZ()/max(dot(d,uFr),1e-3)); if(t1<=t0) discard; const int N=104; float ds=(t1-t0)/float(N), j=fract(ign(gl_FragCoord.xy)+uJit.z); vec3 L=vec3(0);
  for(int i=0;i<N;i++){ vec3 p=Q+D*(t0+ds*(float(i)+j)); float r=length(p); vec3 n=p/max(r,1e-4); float th=acos(clamp(n.z,-1.,1.)), az=atan(n.y,n.x);
    float fr=exp(-th*th/.13), la=exp(-(th-1.40)*(th-1.40)/.035)*(.25+.75*pow(abs(cos(2.*az+.785)),4.)), nz=textureLod(uRuido,n*.31+vec3(.2,.5,.1),0.).g;
    float A=(fr+.62*la+.12*exp(-th*th/1.2))*(.45+1.15*nz), x=r/max(uR*A,1e-3); if(x>1.) continue; float lg=log(r+.06);
    float f1=textureLod(uRuido,n*.9+vec3(0.,0.,lg*.09-uDt*.5),0.).g-.45, f2=textureLod(uRuido,n*2.6+vec3(.4,.1,lg*.2-uDt*.8),0.).b-.45, f3=textureLod(uRuido,n*7.+vec3(.7,.3,lg*.4),0.).b-.45, fib=exp(f1*7.+f2*8.+f3*5.);
    float e=(1./(x*x*8.+.02)*smoothstep(1.,.45,x)+.8*exp(-(x-.84)*(x-.84)/.012))*fib;
    float fri=smoothstep(.10,.45,uDt); vec3 c=mix(mix(vec3(.86,.93,1.),vec3(.36,.46,1.),smoothstep(0.,.7,x)),vec3(.62,.34,.95),fri*.75); c=mix(c,mix(vec3(1.,.66,.34),vec3(1.,.27,.07),clamp(x*.8+fri*.6,0.,1.)),clamp(la*1.35,0.,.95)); L+=c*min(e,60.); }
  o=vec4(L*ds/uR*uForca,0.); }`;

export class Disparo {
  constructor(nuc, ceu, luz) {
    const V3 = () => u(new THREE.Vector3()), V2 = () => u(new THREE.Vector2()), q = this.uni = { uB: V3(), uD: V3(), uX: V3(), uY: V3(), uOlho: V3(), uFr: V3(), uJit: V3(), uDt: u(0), uComp: u(4000), uForca: u(1), uR: u(1), uPx: V2(), uDZ: V2(), tProf: u(null), uRuido: u(ceu.ruido) };
    const NJ = 10, NS = 1100, P = new Float32Array(NJ * (NS + 1) * 6), I = []; let o = 0;
    for (let j = 0; j < NJ; j++) for (let i = 0; i <= NS; i++) { const v = o / 3; for (const l of [-1, 1]) { P[o++] = i / NS; P[o++] = l; P[o++] = j; } if (i < NS) I.push(v, v + 1, v + 2, v + 2, v + 1, v + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(I);
    this.fios = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...q }, vertexShader: V_FIO, fragmentShader: F_FIO, side: THREE.DoubleSide, ...ADIT }));
    this.gas = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...q, uForca: u(0) }, side: THREE.BackSide, ...ADIT, vertexShader: 'out vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: F_GAS }));
    for (const m of [this.fios, this.gas]) { m.frustumCulled = false; m.visible = false; m.renderOrder = 20; luz.add(m); }
    // gotas: 7 em 10 para a frente, o resto pelos furos do freio de boca; velocidade log-uniforme e tamanho em mm
    const s = semente(909); this.got = new Tracos(luz, 520); this.g = Array.from({ length: 500 }, () => { const la = s() < .3, th = la ? 1.4 + (s() - .5) * .5 : .02 + .42 * s() ** 1.8, az = la ? (Math.floor(s() * 4) + .5) * Math.PI / 2 + (s() - .5) * .7 : s() * 6.2832; return { x: Math.sin(th) * Math.cos(az), y: Math.sin(th) * Math.sin(az), z: Math.cos(th), v: (la ? 9 : 26) * Math.exp(s() * 2.7), a: .18 + 1.5 * s() ** 3, T: 2700 + 700 * s() }; });
    this.ini = new THREE.Vector3(); this.fim = new THREE.Vector3(); this.dv = new THREE.Vector3();
  }
  apaga() { this.fios.visible = this.gas.visible = this.got.obj.visible = false; }
  // boca e dir no mundo; dt em s desde o tiro; dA = duração de uma amostra do obturador
  pronto(nuc, cam, { boca, dir, dt, dA, forca = 1 }) {
    this.apaga(); if (dt < 0) return; const q = this.uni, n = cam.near, f = cam.far, h = Math.abs(dir.y) > .9 ? _x.set(1, 0, 0) : _x.set(0, 1, 0);
    q.uB.value.copy(boca); q.uD.value.copy(dir); q.uX.value.crossVectors(h, dir).normalize(); q.uY.value.crossVectors(dir, q.uX.value); q.uDt.value = dt; q.uForca.value = forca; q.tProf.value = nuc.rtCena.depthTexture; q.uDZ.value.set(f * n / (f - n), n / (f - n)); q.uPx.value.set(nuc.w / nuc.h, 2 * Math.tan(cam.fov * Math.PI / 360) / nuc.h); q.uJit.value.fromArray(nuc.jit);
    q.uOlho.value.setFromMatrixPosition(cam.matrixWorld); q.uFr.value.set(0, 0, -1).transformDirection(cam.matrixWorld);
    this.fios.visible = dt < 3; const R = q.uR.value = 6 * (1 - Math.exp(-dt / .075)) + 3 * dt + .05; const G = this.gas; G.material.uniforms.uForca.value = forca * (70 * Math.exp(-dt / .04) + 5 * Math.exp(-dt / .16) + .5 * Math.exp(-dt / .5)); G.visible = dt < 1.8; G.position.copy(boca); G.scale.setScalar(R * 1.52); G.updateMatrixWorld(true);
    // gotas: T cai por radiação (dT/dt ∝ −T⁴/raio); brilho pela lei de Planck em três comprimentos de onda
    const t = this.got, px = q.uPx.value.y, X = q.uX.value, Y = q.uY.value; t.limpa(); for (const k of this.g) {
      const T = k.T / Math.cbrt(1 + 3 * 4.05e-11 * .3 / k.a * k.T ** 3 * dt), d = this.dv.set(0, 0, 0).addScaledVector(X, k.x).addScaledVector(Y, k.y).addScaledVector(dir, k.z), p = this.ini.copy(boca).addScaledVector(d, k.v * dt), z = p.distanceTo(q.uOlho.value), L = Math.max(k.v * dA, .012);
      const rv = .0035 + .0045 * k.a, e = forca * 260 * Math.min(1, rv / (1.4 * px * z)) * Math.min(1, .5 / Math.max(L, .1) + .12); t.poe(p, this.fim.copy(p).addScaledVector(d, L), rv, rv, [.62, .54, .46].map((l) => e * Math.exp(7.486 - 14388 / (l * T)) * (.62 / l) ** 5), .9);
    } t.pronto(nuc, cam);
  }
}
const _x = new THREE.Vector3();
