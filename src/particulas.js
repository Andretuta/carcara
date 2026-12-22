// Partículas macias iluminadas: atlas de 4096² com 16 tufos volumétricos assados na GPU. Posições calculadas em JS como função pura do tempo.
import { THREE, passeMat, u } from './nucleo.js';

const F_ATLAS = `precision highp float; precision highp sampler3D; uniform highp sampler3D uR,uD; uniform float tipo; in vec2 vUv; out vec4 o;
float den(vec3 p,vec3 s){ float r=length(p); if(r>1.) return 0.; vec3 q=p*.21+s; vec4 b=textureLod(uR,q,0.); float n=b.r*.75+b.g*.35; vec3 d=textureLod(uD,p*.55+s*1.7,0.).rgb, d2=textureLod(uD,p*1.6+s*2.3,0.).rgb; float e=(1.-d.r)*.5+(1.-d.g)*.28+(1.-d2.g)*.22;
  float x=(1.-r)*1.55-.28+(n-.62)*1.6-e*mix(.75,1.15,tipo); return clamp(x*mix(2.2,3.6,tipo),0.,1.); }
void main(){ vec2 g=vUv*4.; vec2 c=floor(g); vec2 p2=(fract(g)*2.-1.)*1.04; vec3 s=vec3(c.x*.271+.13,c.y*.317+.41,c.x*c.y*.093+.2); float rr=dot(p2,p2); if(rr>=1.){ o=vec4(0); return; }
  float zm=sqrt(1.-rr), T=1.; vec3 L=vec3(0); const int K=72; float dt=2.*zm/float(K);
  for(int i=0;i<K;i++){ vec3 p=vec3(p2,zm-(float(i)+.5)*dt); float w=den(p,s); if(w>0.){ float a=0.,b=0.,f=0.; for(int j=1;j<=8;j++){ float l=float(j)*.1; a+=den(p+vec3(l,0,0),s); b+=den(p+vec3(0,l,0),s); f+=den(p+vec3(0,0,l),s); } float st=w*7.; float Te=exp(-st*dt); vec3 I=exp(-vec3(a,b,f)*.1*4.2); L+=T*(1.-Te)*I; T*=Te; } }
  float A=1.-T; o=vec4(A>0.?L/A:vec3(0),A); }`;

const atlas = new Map();
function pegaAtlas(nuc, ceu, tipo) {
  if (atlas.has(tipo)) return atlas.get(tipo);
  const rt = nuc.rt(4096, 4096, { type: THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); rt.texture.anisotropy = 16;
  nuc.passe(passeMat(F_ATLAS, { uR: u(ceu.ruido), uD: u(ceu.detalhe), tipo: u(tipo) }), rt, { ladr: 16 }); atlas.set(tipo, rt.texture); return rt.texture;
}

export class Tufos {
  // max: quantidade máxima; aditivo: brasas/faíscas
  constructor(nuc, ceu, luz, max, { tipo = 0, aditivo = false, liso = false } = {}) {
    this.max = max; this.A = new Float32Array(max * 4); this.B = new Float32Array(max * 4); this.C = new Float32Array(max * 4);
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.at = ['A', 'B', 'C'].map((k) => { const a = new THREE.InstancedBufferAttribute(this[k], 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('i' + k, a); return a; });
    this.uni = { tA: u(pegaAtlas(nuc, ceu, tipo)), tProf: u(null), uDZ: u(new THREE.Vector2()), uSolV: u(new THREE.Vector3()), uSolE: u(new THREE.Vector3(18, 17, 15)), uAmb: u(new THREE.Vector3(2, 3, 5)), uCor: u(new THREE.Vector3(1, 1, 1)), uSuave: u(2), uFase: u(.6), uGan: u(1) };
    this.mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: this.uni, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, defines: { ...(aditivo && { ADIT: 1 }), ...(liso && { LISO: 1 }) },
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: aditivo ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor,
      // iA: xyz, raio | iB: rotação, célula, alfa, estica (passo do obturador / raio) | iC: direção do esticão (mundo) xyz, brilho próprio
      vertexShader: `in vec4 iA,iB,iC; out vec2 vU; out vec2 vP; out vec4 vQ; out float vZ; out float vE; flat out vec2 vRot;
        void main(){ vec4 c=viewMatrix*vec4(iA.xyz,1.); float cs=cos(iB.x),sn=sin(iB.x); vec2 p=position.xy; vP=p; vec2 e=vec2(1,0); vec3 dv=(viewMatrix*vec4(iC.xyz,0.)).xyz; vec2 d2=dv.xy-c.xy/c.z*dv.z; float l=length(d2); if(iB.w>0.&&l>1e-5) e=d2/l; float est=1.+iB.w*l;
          vec2 q=vec2(p.x*est,p.y); vec2 w=vec2(q.x*e.x-q.y*e.y,q.x*e.y+q.y*e.x); c.xy+=w*iA.w; vec2 r=vec2(p.x*cs-p.y*sn,p.x*sn+p.y*cs)*.98; float ce=iB.y; vU=(vec2(mod(ce,4.),floor(ce/4.))+r*.5+.5)/4.; vQ=iB; vZ=-c.z; vE=iC.w; vRot=vec2(cs,sn); vP=vec2(.245*(est-1.)/est,0.); gl_Position=projectionMatrix*c; }`,
      fragmentShader: `precision highp float; in vec2 vU; in vec2 vP; in vec4 vQ; in float vZ; in float vE; flat in vec2 vRot; out vec4 o; uniform sampler2D tA; uniform highp sampler2D tProf; uniform vec2 uDZ; uniform vec3 uSolV,uSolE,uAmb,uCor; uniform float uSuave,uFase,uGan;
        void main(){ float m=max(length(dFdx(vU)),length(dFdy(vU))); vec4 t=textureGrad(tA,vU,vRot*(m+vP.x),vec2(-vRot.y,vRot.x)*m);   /* vP.x: dois passos do obturador no sentido do esticao, senao o miolo do tufo sai repetido */
#ifdef LISO
          vec2 g=fract(vU*4.)*2.-1.; float g2=dot(g,g); t=vec4(vec3(.8),exp(-g2*4.5)*smoothstep(1.,.1,g2));
#endif
          float a=t.a*vQ.z; if(a<.002) discard; float d=texelFetch(tProf,ivec2(gl_FragCoord.xy),0).r; if(d>0.){ float z=uDZ.x/(d+uDZ.y); a*=clamp((z-vZ)/uSuave,0.,1.); } a*=smoothstep(.3,uSuave*1.2+.3,vZ);
          #ifdef ADIT
          o=vec4(uCor*vE*a*uGan,0.);
          #else
          // três luzes assadas: direita, cima e frente; gira a luz para o espaço do tufo
          vec2 s=vec2(uSolV.x*vRot.x-uSolV.y*vRot.y,uSolV.x*vRot.y+uSolV.y*vRot.x); float lx=s.x>0.?t.r:1.-t.r*.75, ly=s.y>0.?t.g:1.-t.g*.75; vec3 w=vec3(abs(s),abs(uSolV.z)); float lz=uSolV.z>0.?t.b:pow(1.-t.a,1.2)*1.2+.12; float l=dot(vec3(lx,ly,lz),w*w)/max(dot(w,w),1e-3);
          float tras=max(-uSolV.z,0.); float fr=1.+uFase*6.*pow(tras,8.)*(1.-t.a*.6); vec3 c=uCor*(uSolE*l*.28*fr+uAmb*(.45+.55*t.b))+uCor*vE; o=vec4(c*a,a);
          #endif
        }`,
    });
    this.obj = new THREE.Mesh(g, this.mat); this.obj.frustumCulled = false; luz.add(this.obj); this.n = 0; this.geo = g;
  }
  limpa() { this.n = 0; }
  poe(x, y, z, r, alfa, rot, cel, est = 0, dx = 0, dy = 0, dz = 0, e = 0) {
    if (this.n >= this.max || alfa <= .002) return; const i = this.n++ * 4, { A, B, C } = this;
    A[i] = x; A[i + 1] = y; A[i + 2] = z; A[i + 3] = r; B[i] = rot; B[i + 1] = cel; B[i + 2] = alfa; B[i + 3] = est; C[i] = dx; C[i + 1] = dy; C[i + 2] = dz; C[i + 3] = e;
  }
  pronto(nuc, cam, sol, ordena = true) {
    const n = this.n, q = this.uni; this.obj.visible = n > 0; this.geo.instanceCount = n; if (!n) return;
    if (ordena) {
      const v = cam.matrixWorldInverse.elements, k = new Float32Array(n), id = new Uint32Array(n), { A } = this; for (let i = 0; i < n; i++) { k[i] = v[2] * A[i * 4] + v[6] * A[i * 4 + 1] + v[10] * A[i * 4 + 2]; id[i] = i; }
      id.sort((a, b) => k[a] - k[b]); for (const nm of ['A', 'B', 'C']) { const s = this[nm], d = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const a = id[i] * 4, b = i * 4; d[b] = s[a]; d[b + 1] = s[a + 1]; d[b + 2] = s[a + 2]; d[b + 3] = s[a + 3]; } s.set(d); }
    }
    for (const a of this.at) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
    const ne = cam.near, f = cam.far; q.uDZ.value.set(f * ne / (f - ne), ne / (f - ne)); q.tProf.value = nuc.rtCena.depthTexture; q.uSolV.value.copy(sol).transformDirection(cam.matrixWorldInverse);
  }
}

// Pontos de luz com halo (luzes de navegação, faróis, estrelas próximas). Testa a profundidade no centro do ponto.
export class Brilhos {
  constructor(luz, max = 24) {
    this.max = max; this.P = new Float32Array(max * 4); this.K = new Float32Array(max * 3); const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.aP = new THREE.InstancedBufferAttribute(this.P, 4); this.aK = new THREE.InstancedBufferAttribute(this.K, 3); g.setAttribute('iP', this.aP); g.setAttribute('iK', this.aK);
    this.uni = { tProf: u(null), uDZ: u(new THREE.Vector2()), uRes: u(new THREE.Vector2()) };
    this.obj = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.uni, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertexShader: `in vec4 iP; in vec3 iK; out vec2 vP; out vec3 vK; uniform highp sampler2D tProf; uniform vec2 uDZ,uRes;
        void main(){ vec4 c=viewMatrix*vec4(iP.xyz,1.), q=projectionMatrix*c; vP=position.xy; float vis=0.; if(q.w>0.){ vec2 uv=q.xy/q.w*.5+.5; for(int i=0;i<9;i++){ vec2 o=vec2(float(i%3)-1.,float(i/3)-1.)*max(1.5,uRes.y*.0012); ivec2 k=ivec2(uv*uRes+o); if(k.x<0||k.y<0||k.x>=int(uRes.x)||k.y>=int(uRes.y)){ vis+=.11; continue; } float d=texelFetch(tProf,k,0).r; vis+=(d<=0.||uDZ.x/(d+uDZ.y)>-c.z-.3)?.111:0.; } }
          vK=iK*vis; q.xy+=position.xy*vec2(uRes.y/uRes.x,1.)*iP.w*q.w; gl_Position=vis>0.?q:vec4(9.); }`,
      fragmentShader: `in vec2 vP; in vec3 vK; out vec4 o; void main(){ float r=length(vP); if(r>1.) discard; float a=atan(vP.y,vP.x); float e=pow(abs(cos(a*3.+.4)),60.)*.5+pow(abs(cos(a*2.+1.1)),90.)*.3; float b=smoothstep(1.,.2,r); o=vec4(vK*(exp(-r*r*900.)*2.+b*b*(.0011/(r*r+.0012)*.55+e*.012/(r+.03))),0.); }` }));
    this.obj.frustumCulled = false; luz.add(this.obj); this.n = 0;
  }
  limpa() { this.n = 0; }
  // tam = raio do halo em fração da altura do quadro
  poe(x, y, z, tam, r, g, b) { if (this.n >= this.max || r + g + b < .01) return; const i = this.n++; this.P.set([x, y, z, tam], i * 4); this.K.set([r, g, b], i * 3); }
  pronto(nuc, cam) { this.obj.visible = this.n > 0; this.geo.instanceCount = this.n; this.aP.needsUpdate = this.aK.needsUpdate = true; const n = cam.near, f = cam.far, q = this.uni; q.tProf.value = nuc.rtCena.depthTexture; q.uDZ.value.set(f * n / (f - n), n / (f - n)); q.uRes.value.set(nuc.w, nuc.h); }
}

// Traço de luz entre dois pontos do espaço (disparo, faíscas): núcleo claro com halo
export class Tracos {
  constructor(luz, max = 16) {
    this.max = max; const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.d = ['A', 'B', 'C'].map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('i' + k, a); return a; });
    this.uni = { tProf: u(null), uDZ: u(new THREE.Vector2()), uPx: u(new THREE.Vector2()) };
    this.obj = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.uni, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertexShader: `in vec4 iA,iB,iC; uniform vec2 uPx; out vec3 vU; out vec3 vK; out float vZ; void main(){ vec4 a=viewMatrix*vec4(iA.xyz,1.), b=viewMatrix*vec4(iB.xyz,1.); float la=iA.w, lb=iB.w; if(a.z>-.4){ float k=(-.4-a.z)/(b.z-a.z); a=mix(a,b,k); la=mix(la,lb,k); } if(b.z>-.4){ float k=(-.4-b.z)/(a.z-b.z); b=mix(b,a,k); lb=mix(lb,la,k); } vec4 c=mix(a,b,position.x); vec4 pa=projectionMatrix*a, pb=projectionMatrix*b; vec2 d=(pb.xy/pb.w-pa.xy/pa.w)*vec2(uPx.x,1.); d=length(d)>1e-6?normalize(d):vec2(1,0); float w=max(mix(la,lb,position.x)/-c.z,uPx.y*1.4)*projectionMatrix[1][1]; vec4 p=projectionMatrix*c; vec2 n=vec2(-d.y,d.x)*position.y*w*6.; vec2 ex=d*(position.x*2.-1.)*w*3.; p.xy+=(n+ex)/vec2(uPx.x,1.)*p.w; gl_Position=p; float W=w*-c.z; vU=vec3(position.x,position.y*6.*W,W); /* largura exata mesmo em cone */ vK=iC.rgb*mix(iC.w,1.,position.x); vZ=-c.z; }`,
      fragmentShader: `precision highp float; in vec3 vU; in vec3 vK; in float vZ; out vec4 o; uniform highp sampler2D tProf; uniform vec2 uDZ; void main(){ float d=texelFetch(tProf,ivec2(gl_FragCoord.xy),0).r; if(d>0.&&uDZ.x/(d+uDZ.y)<vZ*.998) discard; float y=abs(vU.y/vU.z), pt=smoothstep(0.,.02,vU.x)*smoothstep(1.,.985,vU.x); float n=exp(-y*y*2.2)*3.+exp(-y*1.1)*.28*smoothstep(6.,3.,y); o=vec4(vK*n*pt,0.); }` })); this.obj.frustumCulled = false; luz.add(this.obj); this.n = 0;
  }
  limpa() { this.n = 0; }
  poe(a, b, la, lb, cor, cauda = 0) { if (this.n >= this.max) return; const i = this.n++ * 4, [A, B, C] = this.d.map((x) => x.array); A.set([a.x, a.y, a.z, la], i); B.set([b.x, b.y, b.z, lb], i); C.set([cor[0], cor[1], cor[2], cauda], i); }
  pronto(nuc, cam) { this.obj.visible = this.n > 0; this.g.instanceCount = this.n; for (const a of this.d) a.needsUpdate = true; const n = cam.near, f = cam.far, q = this.uni; q.tProf.value = nuc.rtCena.depthTexture; q.uDZ.value.set(f * n / (f - n), n / (f - n)); q.uPx.value.set(nuc.w / nuc.h, 2 * Math.tan(cam.fov * Math.PI / 360) / nuc.h); }
}
