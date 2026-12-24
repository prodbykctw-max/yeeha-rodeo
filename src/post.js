import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
const GRADE = { uniforms: { tDiffuse: { value: null }, res: { value: new THREE.Vector2(1280, 720) }, contrast: { value: 1 }, sat: { value: 1 }, vig: { value: .3 }, grain: { value: .03 }, seed: { value: 1 }, lift: { value: new THREE.Vector3() }, gain: { value: new THREE.Vector3(1, 1, 1) }, kuw: { value: 0 }, mixk: { value: 1 } },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse;uniform vec2 res;uniform float contrast,sat,vig,grain,seed,mixk;uniform vec3 lift,gain;uniform int kuw;varying vec2 vUv;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+seed)*43758.5453);}
  vec3 kuwahara(vec2 uv,int R){vec3 m[4];vec3 s[4];for(int k=0;k<4;k++){m[k]=vec3(0.);s[k]=vec3(0.);}float n=float((R+1)*(R+1));
    for(int j=-5;j<=0;j++){for(int i=-5;i<=0;i++){if(-i>R||-j>R)continue;
      vec3 c0=texture2D(tDiffuse,uv+vec2(float(i),float(j))/res).rgb;m[0]+=c0;s[0]+=c0*c0;
      vec3 c1=texture2D(tDiffuse,uv+vec2(float(-i),float(j))/res).rgb;m[1]+=c1;s[1]+=c1*c1;
      vec3 c2=texture2D(tDiffuse,uv+vec2(float(-i),float(-j))/res).rgb;m[2]+=c2;s[2]+=c2*c2;
      vec3 c3=texture2D(tDiffuse,uv+vec2(float(i),float(-j))/res).rgb;m[3]+=c3;s[3]+=c3*c3;}}
    float mn=1e9;vec3 o=vec3(0.);for(int k=0;k<4;k++){m[k]/=n;s[k]=abs(s[k]/n-m[k]*m[k]);float sg=s[k].r+s[k].g+s[k].b;if(sg<mn){mn=sg;o=m[k];}}return o;}
  void main(){vec3 c=texture2D(tDiffuse,vUv).rgb;if(kuw>0){c=mix(c,kuwahara(vUv,kuw),mixk);}
    c=(c-.5)*contrast+.5;float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat);c=c*gain+lift*(1.-c);
    vec2 q=vUv-.5;float v=smoothstep(.25,.95,length(q*vec2(1.,.8))*1.5);c*=1.-vig*v;
    c+=(h(vUv*res)-.5)*grain;gl_FragColor=vec4(clamp(c,0.,1.),1.);}` };
// One set of screen buffers for the whole game. use() points it at a world; size() follows the window.
export function makePost(renderer, scene, camera, W, Hh, lite) {
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: lite ? 0 : 4 });
  const comp = new EffectComposer(renderer, rt); comp.setSize(W, Hh);
  const rp = new RenderPass(scene, camera), bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0, 0, 0); comp.addPass(rp); comp.addPass(bloom);
  let bokeh = { enabled: false, uniforms: { focus: { value: 6 }, aperture: { value: 0 }, maxblur: { value: 0 } } };
  if (!lite) { bokeh = new BokehPass(scene, camera, { focus: 6, aperture: .00018, maxblur: .012 }); comp.addPass(bokeh); }
  comp.addPass(new OutputPass());
  const g = new ShaderPass(GRADE), u = g.uniforms; u.res.value.set(W, Hh); comp.addPass(g);
  const use = (scene, L) => {
    rp.scene = scene; bokeh.scene = scene; bloom.strength = L.bloom[0] * (lite ? .6 : 1); bloom.radius = L.bloom[1]; bloom.threshold = L.bloom[2];
    bokeh.uniforms.aperture.value = L.aperture || .00018; bokeh.uniforms.maxblur.value = L.maxblur || .012;
    u.contrast.value = L.grade.contrast; u.sat.value = L.grade.sat; u.vig.value = L.grade.vig; u.grain.value = lite ? Math.min(L.grade.grain, .02) : L.grade.grain; u.lift.value.set(...L.grade.lift); u.gain.value.set(...L.grade.gain); u.kuw.value = lite ? 0 : L.grade.kuw; u.mixk.value = L.grade.kuwMix ?? 1;
  };
  return { comp, bokeh, use, size: (w, h) => { comp.setSize(w, h); u.res.value.set(w, h); } };
}
