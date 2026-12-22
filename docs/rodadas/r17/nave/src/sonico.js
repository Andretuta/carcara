// Barreira do som: nuvem de condensação de Prandtl–Glauert marchada por raio, vapor sobre as asas e vórtices de ponta em curva forte, e a frente do cone de Mach.
// O ar que acelera em volta da nave esfria; onde a queda passa da distância até o ponto de orvalho viram gotículas. O choque recomprime, reaquece e a nuvem some num corte seco.
import { THREE, u, limita, suave, mist, tremor } from './nucleo.js';
import { ar, CARC, G0 } from './voo.js';

// Quanto condensa. ur: umidade relativa 0..1. Devolve raio da nuvem (m), dens 0..1, e a força do vapor da asa e do núcleo dos vórtices.
// ponytail: limiar de orvalho com decaimento radial ajustado a olho em fotos de caças; trocar por campo de pressão calculado se a nuvem virar o assunto do plano
export function condensa({ mach: M, ur = .85, alt = 0, n = 1 }) {
  const a = ar(alt), falta = Math.max(.3, (1 - ur) * 20);                                        // T − Td em K: 5 pontos de umidade por grau (Lawrence, 2005)
  const pico = 26 * Math.exp(-(((M - 1) / .046) ** 2)), exp = 1.3 + 9 * Math.abs(1 - M * M);    // o bolsão supersônico só existe perto de M = 1, e ali a perturbação alcança mais longe
  const W = Math.abs(n) * CARC.m * G0, esfria = (dp) => a.T * (1 - Math.pow(Math.max(.2, 1 - dp / a.p), .2857));   // expansão adiabática
  const vt = W / (a.rho * Math.max(20, M * a.som) * CARC.b * .785) / (2 * Math.PI * .18);                         // giro no núcleo do vórtice: Γ = L/(ρ·V·b·π/4), núcleo de 18 cm
  return { raio: Math.min(9.6, 1.95 * Math.pow(Math.max(1, pico / falta), 1 / exp)), dens: suave(0, 5, pico - falta), asa: suave(falta, falta + 9, esfria(2.2 * W / CARC.S)), ponta: suave(falta, falta + 9, esfria(.87 * a.rho * vt * vt)) };
}

const F = `precision highp float; precision highp sampler3D;
in vec3 vL; out vec4 o; uniform mat4 uMat; uniform vec3 uOlho,uFrente,uJit,uSolL,uSolE,uCima,uBaixo,uK,uCx; uniform highp sampler2D tProf,uS0; uniform mat4 uSM0; uniform vec3 uSV,uChq; uniform vec2 uDZ;
uniform highp sampler3D uRuido,uDet; uniform float uT,uR,uR2,uZc,uDen,uAsa,uPonta,uPix,uVel;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float hg(float c,float g){ float g2=g*g; return (1.-g2)/(12.566*pow(max(1.+g2-2.*g*c,1e-3),1.5)); }
// umidade do ar: metade parada no mundo (a nave atravessa e a nuvem tremula), metade presa ao escoamento; esticada na direção do voo
float umid(vec3 p){ vec3 w=(uMat*vec4(p,1.)).xyz; float a=atan(p.y,p.x);
  return textureLod(uRuido,vec3(w.xy*.047,w.z*.0087),0.).r*.5+textureLod(uDet,vec3(p.xy*.075,p.z*.022-uT*.9),0.).g*.3+textureLod(uDet,vec3(p.xy*.23,w.z*.017),0.).r*.2; }
// anel cônico: nasce esfiapado na frente inclinada, engrossa e acaba no choque em z = zc
float cone(vec3 p,float zc,float R){
  float r=length(p.xy), Ra=R*(1.+.12*p.y/max(r,.4)); if(r>Ra) return 0.;
  float zs=zc+.0045*r*r, ini=zs-(Ra-r)*.8-.3; if(p.z<ini||p.z>zs+.06) return 0.;
  float n=umid(p); n+=(textureLod(uDet,vec3(p.xy/max(r,.5)*1.9,p.z*.05-uT*.35),0.).r-.55)*.42*smoothstep(.8,3.,r);   // estrias presas à nave
  float s=(p.z-ini)/(zs-ini), loc=max(.2,Ra-(zs-p.z)/.8), casca=smoothstep(.2,.92,r/loc);
  return smoothstep(.02,.6,s+(n-.62)*1.5)*mix(.34,1.,casca)*(.5+.5*s)*(.45+n)*smoothstep(0.,.16,1.-r/Ra+(n-.62)*.35)*smoothstep(zs+.06,zs-.05,p.z);
}
// lençol sobre o extradorso: colado no bordo de ataque, engrossa e se desfaz para trás
float lencol(vec3 p){
  float a=abs(p.x); if(a<1.5||a>8.9||p.z<.5||p.z>12.5||p.y<-.4||p.y>2.) return 0.;
  float k=p.z-mix(.8,6.2,(a-1.8)/6.8), y=p.y+.3*pow(clamp((a-3.6)/5.,0.,1.),1.3)-.12-(a<4.2?.85*(1.-pow(abs(a-2.9)/1.3,2.)):0.); if(k<0.||y<0.) return 0.;
  float n=textureLod(uDet,vec3(p.x*.62,p.y*.7,p.z*.035-uT*1.3),0.).r*.55+textureLod(uDet,vec3(p.x*.21,p.y*.3,p.z*.05-uT*2.1),0.).g*.35+umid(p)*.25, h=.09+.085*k*(.6+.7*n); return smoothstep(0.,.5,k)*exp(-y*y/(h*h))*(1.-smoothstep(7.6,12.2,p.z+(n-.6)*4.))*smoothstep(.50,.82,n+.10*uAsa)*1.5;
}
float dens(vec3 p){ float d=0.; if(uDen>0.){ d=cone(p,uZc,uR)*uDen; if(uR2>.3&&p.z<-4.) d+=cone(p-vec3(0.,.25,0.),-5.,uR2)*uDen*.5*smoothstep(-.2,.7,p.y); } if(uAsa>.01) d+=lencol(p)*uAsa*1.6; return d; }
float naSombra(vec3 p){ vec4 q=uSM0*(uMat*vec4(p,1.)); vec2 c=q.xy*.5+.5; if(uSV.x<=0.||min(min(c.x,c.y),min(1.-c.x,1.-c.y))<0.||q.z>=1.) return 1.; return step(textureLod(uS0,c,0.).r,q.z+uSV.x); }
vec3 luz(vec3 F3,float od,float lz){ return uSolE*(lz*F3.x*exp(-od)+mix(.35,1.,lz)*(.6*F3.y*exp(-od*.45)+.45*F3.z*exp(-od*.15))); }   // o espalhamento múltiplo ainda clareia a parte que a nave sombreia
// núcleo do vórtice de ponta: linha P0 + z·s + K·s², integrada direto (gaussiana), sem passo de marcha
float fio(vec3 P0,vec3 d,float tm){
  float s=0.,t=0.; vec3 P; vec3 T; for(int i=0;i<4;i++){ P=P0+vec3(0.,0.,s)+uK*s*s; T=normalize(vec3(0.,0.,1.)+2.*uK*s); vec3 w=uOlho-P; float b=dot(d,T), x=dot(d,w), e=dot(T,w), q=max(1.-b*b,1e-3); t=(b*e-x)/q; s=clamp(s+(e-b*x)/q,0.,150.); }
  P=P0+vec3(0.,0.,s)+uK*s*s; t=dot(P-uOlho,d); if(t<0.||t>tm) return 0.; float D=length(uOlho+d*t-P), w=.05+.0022*s, wp=max(w,uPix*t*.8), sn=max(length(cross(d,T)),.05);
  float n=textureLod(uDet,vec3(s*.031-uT*uVel*.031,P0.x*.1,.4),0.).g; return 26.*w*1.772*w/wp/sn*exp(-D*D/(wp*wp))*smoothstep(0.,.5,s)*exp(-s/38.)*(1.-smoothstep(110.,150.,s))*(.35+1.1*n);
}
// frente de choque: o ar comprimido desvia a luz e deixa um risco claro colado num escuro, visível só de perfil
void frente(vec3 d,float z0,float k,float f,float tm,inout vec3 L,inout float T){
  vec3 e=uOlho-vec3(0.,0.,z0); float k2=k*k, A=dot(d.xy,d.xy)-k2*d.z*d.z, B=dot(e.xy,d.xy)-k2*e.z*d.z; if(abs(A)<1e-4) return; float t=-B/A; if(t<=0.||t>tm) return; vec3 p=e+d*t; if(p.z<=0.) return;
  float r=length(p.xy), w=max(.09+.003*r,uPix*t*1.2), x=(r-p.z*k)/sqrt(1.+k2)/w; f*=pow(max(r,2.)/6.,-.75)*smoothstep(.6,1.6,r)*(1.-smoothstep(uChq.y*.6,uChq.y,r)); f*=.45+1.1*textureLod(uDet,vec3(p.xy*.03,uT*1.7),0.).g; L+=T*mix(uBaixo,uCima,.6)*.20*f*exp(-x*x); T*=1.-min(.6,.19*f*exp(-(x+1.7)*(x+1.7)));
}
void main(){
  vec3 d=normalize(vL-uOlho); float dep=texelFetch(tProf,ivec2(gl_FragCoord.xy),0).r, tm=dep>0.?uDZ.x/(dep+uDZ.y)/max(1e-4,dot(d,uFrente)):1e9;
  float c=dot(d,uSolL), T=1.; vec3 L=vec3(0.), F3=vec3(mix(hg(c,.8),hg(c,-.25),.3),mix(hg(c,.45),hg(c,-.1),.4),.0796);
  if(uChq.x>0.){ frente(d,-12.,uChq.z,uChq.x,tm,L,T); frente(d,.6,uChq.z,uChq.x*.5,tm,L,T); frente(d,11.6,uChq.z,uChq.x*.8,tm,L,T); }
  vec3 a=(vec3(-uCx.x,-uCx.x,uCx.y)-uOlho)/d, b=(vec3(uCx.x,uCx.x,uCx.z)-uOlho)/d, n=min(a,b), f=max(a,b); float t0=max(max(n.x,n.y),max(n.z,0.)), t1=min(min(f.x,min(f.y,f.z)),tm);
  if(t1>t0&&uDen+uAsa>.01){ float j=fract(ign(gl_FragCoord.xy)+uJit.z), dt=(t1-t0)/float(PASSOS);
    for(int i=0;i<PASSOS;i++){ vec3 p=uOlho+d*(t0+dt*(float(i)+j)); float w=dens(p)*SIGMA; if(w<.002) continue;
      float od=0.; for(int s=0;s<4;s++) od+=dens(p+uSolL*(.35+1.1*float(s)+.8*uJit.x))*SIGMA*1.1; float alt=.5+.5*clamp(p.y/6.,-1.,1.);
      vec3 S=luz(F3,od,naSombra(p))+mix(uBaixo,uCima,.35+.4*alt)*(.55+.45*exp(-w*2.)); float Te=exp(-w*dt); L+=T*S*(1.-Te); T*=Te; if(T<.01) break; } }
  if(uPonta>.01){ float od=(fio(vec3(8.62,-.30,8.2),d,tm)+fio(vec3(-8.62,-.30,8.2),d,tm))*uPonta, Te=exp(-od); L+=T*(luz(F3,.2,1.)+mix(uBaixo,uCima,.6))*(1.-Te); T*=Te; }
  if(T>.9995&&L.r<1e-4) discard; o=vec4(L,1.-T);
}`;

export class Sonico {
  // nave: instância de Nave; so: Sombras (a nave escurece a própria nuvem); luz: THREE.Scene dos volumes desenhados depois da composição
  constructor(nuc, ceu, nave, so, luz, passos = 44, sigma = .62) {
    this.nave = nave; this.a = new THREE.Vector3(); this.sol = new THREE.Vector3(0, 1, 0);
    this.uni = {
      uS0: so.uni.uS0, uSM0: so.uni.uSM0, uSV: so.uni.uSV, uRuido: u(ceu.ruido), uDet: u(ceu.detalhe), tProf: u(null), uDZ: u(new THREE.Vector2()), uMat: u(new THREE.Matrix4()), uOlho: u(new THREE.Vector3()), uFrente: u(new THREE.Vector3()), uJit: u(new THREE.Vector3()),
      uSolL: u(new THREE.Vector3()), uSolE: u(new THREE.Vector3()), uCima: u(new THREE.Vector3()), uBaixo: u(new THREE.Vector3()), uK: u(new THREE.Vector3()), uCx: u(new THREE.Vector3(10, -10, 10)), uChq: u(new THREE.Vector3(0, 60, 1)),
      uT: u(0), uR: u(0), uR2: u(0), uZc: u(6), uDen: u(0), uAsa: u(0), uPonta: u(0), uPix: u(.001), uVel: u(300), uMeia: u(new THREE.Vector4(62, 62, -13, 170)),
    };
    const m = this.obj = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: this.uni, defines: { PASSOS: passos, SIGMA: sigma.toFixed(3) }, side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'uniform vec4 uMeia; out vec3 vL; void main(){ vL=vec3(position.xy*2.*uMeia.xy,mix(uMeia.z,uMeia.w,position.z+.5)); gl_Position=projectionMatrix*modelViewMatrix*vec4(vL,1.); }', fragmentShader: F,
    }));
    m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = -1; luz.add(m);   // antes dos jatos
  }
  // b: base da cena (sol, céu). mach, n (fator de carga), a (aceleração em m/s², curva os vórtices) e vel vêm de atitudeEm; ur: umidade; forca: 0 desliga
  estado({ t, b, mach, n = 1, ur = .85, alt = 0, vel = mach * ar(alt).som, a = null, forca = 1 }) {
    const q = this.uni, c = condensa({ mach, ur, alt, n }), R = c.raio * (1 + .06 * tremor(t * 7.3, 23)), zc = mist(3.2, 9.3, limita((mach - .94) / .11)) + .2 * tremor(t * 9.1, 21) + .06 * tremor(t * 31, 22);
    q.uT.value = t; q.uR.value = R; q.uDen.value = c.dens * forca; q.uZc.value = zc; q.uR2.value = c.dens > 0 ? R * .24 * suave(.955, .985, mach) * (1 - suave(1, 1.03, mach)) : 0; q.uAsa.value = c.asa * forca; q.uPonta.value = c.ponta * forca; q.uVel.value = vel;
    const meia = Math.max(c.dens > 0 ? R * 1.14 : 0, c.asa > .01 ? 9 : 0) || 1; q.uCx.value.set(meia, c.dens > 0 ? (q.uR2.value > .3 ? -10 : zc - R * .92 - .4) : .4, Math.max(c.dens > 0 ? zc + .8 : 0, c.asa > .01 ? 12.5 : 0) || 1);
    q.uChq.value.set(forca * suave(1.002, 1.03, mach), 60, Math.tan(Math.asin(1 / Math.max(1.0005, mach)))); this.a.copy(a || this.a.set(0, 0, 0)).multiplyScalar(-.5 / vel ** 2);
    q.uSolE.value.set(b.dl.color.r, b.dl.color.g, b.dl.color.b); q.uCima.value.copy(b.amb.cima || q.uCima.value); q.uBaixo.value.copy(b.amb.baixo || q.uBaixo.value); this.sol.copy(b.sol); this.info = c; this.obj.visible = forca > 0 && (c.dens > 0 || c.asa > .01 || c.ponta > .01 || q.uChq.value.x > 0);
  }
  // por amostra, com a câmera já posicionada
  liga(nuc, cam) {
    const q = this.uni, g = this.nave.grupo, m = this.obj, n = cam.near, f = cam.far; g.updateMatrixWorld(); m.matrix.copy(g.matrixWorld); m.matrixWorld.copy(g.matrixWorld); m.matrixWorldNeedsUpdate = false; q.uMat.value.copy(g.matrixWorld);
    q.tProf.value = nuc.rtCena.depthTexture; q.uDZ.value.set(f * n / (f - n), n / (f - n)); q.uJit.value.fromArray(nuc.jit); q.uPix.value = 2 * Math.tan(cam.fov * Math.PI / 360) / nuc.h;
    const inv = new THREE.Matrix4().copy(g.matrixWorld).invert(); q.uOlho.value.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(inv); q.uFrente.value.set(0, 0, -1).transformDirection(cam.matrixWorld).transformDirection(inv); q.uSolL.value.copy(this.sol).transformDirection(inv);
    q.uK.value.copy(this.a).transformDirection(inv).multiplyScalar(this.a.length());
  }
}
