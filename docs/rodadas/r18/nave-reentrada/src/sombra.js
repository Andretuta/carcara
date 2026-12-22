// Sombra do sol em até 3 cascatas (mapas ortográficos) + remendo dos materiais padrão do three.
import { THREE, u } from './nucleo.js';

export const G_SOMBRA = `
uniform highp sampler2D uS0,uS1,uS2; uniform mat4 uSM0,uSM1,uSM2; uniform vec3 uST,uSV; uniform vec3 uSJ;
float sIgn(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float sLe(highp sampler2D s,vec4 q,float v,float tx,float raio){
  vec3 p=q.xyz*.5+.5; vec2 bd=min(p.xy,1.-p.xy); if(v<=0.||min(bd.x,bd.y)<.004+.08*fract(sIgn(gl_FragCoord.yx)+uSJ.y)||q.z>=1.) return -1.;
  float a=(sIgn(gl_FragCoord.xy)+uSJ.z)*6.2831853, r=0.; const int M=5;
  for(int i=0;i<M;i++){ float an=a+float(i)*2.39996, rr=raio*sqrt((float(i)+uSJ.x)/float(M)); r+=step(textureLod(s,p.xy+vec2(cos(an),sin(an))*rr*tx,0.).r,q.z+v); }
  return r/float(M);
}
float sombraSol(vec3 pw){
  float r=sLe(uS0,uSM0*vec4(pw,1.),uSV.x,uST.x,2.2), a=r>=0.?r:1.; if(a<=0.) return 0.;
#ifndef SOMBRA_UMA
  r=sLe(uS1,uSM1*vec4(pw,1.),uSV.y,uST.y,1.8); if(r>=0.) return min(r,a);
  r=sLe(uS2,uSM2*vec4(pw,1.),uSV.z,uST.z,1.6); if(r>=0.) return min(r,a);
#endif
  return a;
}
`;

export class Sombras {
  constructor(nuc, lados = [4096, 4096, 4096]) {
    this.nuc = nuc;
    const vazia = new THREE.DataTexture(new Float32Array([0]), 1, 1, THREE.RedFormat, THREE.FloatType); vazia.needsUpdate = true;
    this.uni = {
      uS0: u(vazia), uS1: u(vazia), uS2: u(vazia), uSM0: u(new THREE.Matrix4()), uSM1: u(new THREE.Matrix4()), uSM2: u(new THREE.Matrix4()),
      uST: u(new THREE.Vector3(1, 1, 1)), uSV: u(new THREE.Vector3()), uSJ: u(new THREE.Vector3(.5, .5, .5)),
    };
    this.rts = lados.map((l) => {
      if (!l) return null;
      const rt = new THREE.WebGLRenderTarget(l, l, { format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, generateMipmaps: false });
      rt.depthTexture = new THREE.DepthTexture(l, l, THREE.FloatType); rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.NearestFilter;
      return rt;
    });
    this.cams = lados.map(() => new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1));
    this.mat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  }
  // desenha `cena` (já com materiais de profundidade ou com o material simples) na cascata i, centrada em c
  faz(i, cena, c, sol, meia, prof, { simples = true, vies = .0015, limpa = true } = {}) {
    const cam = this.cams[i], rt = this.rts[i], r = this.nuc.r, tx = 2 * meia / rt.width;
    cam.left = cam.bottom = -meia; cam.right = cam.top = meia; cam.near = 0; cam.far = 2 * prof;
    cam.up.set(0, 1, 0); if (Math.abs(sol.y) > .98) cam.up.set(0, 0, 1);
    cam.position.copy(sol).multiplyScalar(prof).add(c); cam.lookAt(c); cam.updateMatrixWorld(true);
    // prende o centro na grade do mapa para a sombra não cintilar
    const e = cam.matrixWorld.elements, X = new THREE.Vector3(e[0], e[1], e[2]), Y = new THREE.Vector3(e[4], e[5], e[6]);
    const px = cam.position.dot(X), py = cam.position.dot(Y);
    cam.position.addScaledVector(X, Math.round(px / tx) * tx - px).addScaledVector(Y, Math.round(py / tx) * tx - py);
    cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
    r.setRenderTarget(rt); if (limpa) { r.setClearColor(0, 0); r.clear(true, true, false); }
    const o = cena.overrideMaterial; if (simples) cena.overrideMaterial = this.mat;
    r.render(cena, cam); cena.overrideMaterial = o;
    this.uni['uS' + i].value = rt.depthTexture;
    this.uni['uSM' + i].value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    // com profundidade invertida o z do recorte já vai de 0 a 1; guarda z em [0,1] e xy em [-1,1]
    this.uni.uST.value.setComponent(i, 1 / rt.width); this.uni.uSV.value.setComponent(i, vies);
  }
  desliga(i) { this.uni.uSV.value.setComponent(i, 0); }
}

// Acrescenta a sombra (e trechos extras) num MeshStandardMaterial/MeshPhysicalMaterial.
export function remenda(mat, sombras, { cab = '', vtxCab = '', vtx = '', cor = '', norm = '', rug = '', emi = '', uniforms = {}, luzMul = '1.', chave = '', depois = '', ao = '' } = {}) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, sombras.uni, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nout vec3 vPW; out vec3 vPO; out vec3 vNO;\n${vtxCab}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvPO=position; vNO=normal;\n${vtx}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n{ vec4 w4=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n w4=instanceMatrix*w4;\n#endif\n vPW=(modelMatrix*w4).xyz; }`);
    const luz = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight ); if(UNROLLED_LOOP_INDEX==0){ gSomb=sombraSol(vPW)*(${luzMul}); directLight.color*=gSomb; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nin vec3 vPW; in vec3 vPO; in vec3 vNO; float gSomb=1.;\n${G_SOMBRA}\n${cab}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${cor}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${norm}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${rug.includes('metalnessFactor') ? '' : rug}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${rug.includes('metalnessFactor') ? rug : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${emi}`)
      .replace('#include <lights_fragment_begin>', luz)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n${ao}`)
      .replace('#include <opaque_fragment>', `${depois}\n#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'r' + chave + cab.length + '_' + vtx.length + '_' + cor.length + '_' + norm.length + '_' + rug.length + '_' + emi.length + '_' + depois.length + '_' + ao.length;
  return mat;
}
