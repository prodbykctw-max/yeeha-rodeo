import * as THREE from 'three';
import { capped } from './detail.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
const GRADE = { uniforms: { tDiffuse: { value: null }, res: { value: new THREE.Vector2(1280, 720) }, contrast: { value: 1 }, sat: { value: 1 }, vig: { value: .3 }, grain: { value: .03 }, seed: { value: 1 }, lift: { value: new THREE.Vector3() }, gain: { value: new THREE.Vector3(1, 1, 1) }, kuw: { value: 0 }, mixk: { value: 1 } },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse;uniform vec2 res;uniform float contrast,sat,vig,grain,seed,mixk;uniform vec3 lift,gain;uniform int kuw;varying vec2 vUv;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+seed)*43758.5453);}
  // the painted brush: four small squares around the pixel, the calmest one wins. Each neighbour is read once and shared by the squares it sits in.
  vec3 kuwahara(vec2 uv,int R){vec3 m0=vec3(0.),m1=m0,m2=m0,m3=m0,s0=m0,s1=m0,s2=m0,s3=m0;float n=float((R+1)*(R+1));
    for(int j=-3;j<=3;j++){if(j>R||-j>R)continue;for(int i=-3;i<=3;i++){if(i>R||-i>R)continue;vec3 c=texture2D(tDiffuse,uv+vec2(float(i),float(j))/res).rgb,d=c*c;
      if(j<=0){if(i<=0){m0+=c;s0+=d;}if(i>=0){m1+=c;s1+=d;}}if(j>=0){if(i>=0){m2+=c;s2+=d;}if(i<=0){m3+=c;s3+=d;}}}}
    m0/=n;m1/=n;m2/=n;m3/=n;vec3 v0=abs(s0/n-m0*m0),v1=abs(s1/n-m1*m1),v2=abs(s2/n-m2*m2),v3=abs(s3/n-m3*m3);vec4 g=vec4(v0.r+v0.g+v0.b,v1.r+v1.g+v1.b,v2.r+v2.g+v2.b,v3.r+v3.g+v3.b);
    vec3 o=m0;float b=g.x;if(g.y<b){b=g.y;o=m1;}if(g.z<b){b=g.z;o=m2;}if(g.w<b){o=m3;}return o;}
  void main(){vec3 c=texture2D(tDiffuse,vUv).rgb;if(kuw>0){c=mix(c,kuwahara(vUv,kuw),mixk);}
    c=(c-.5)*contrast+.5;float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat);c=c*gain+lift*(1.-c);
    vec2 q=vUv-.5;float v=smoothstep(.25,.95,length(q*vec2(1.,.8))*1.5);c*=1.-vig*v;
    c+=(h(floor(vUv*res)+.5)-.5)*grain;gl_FragColor=vec4(clamp(c,0.,1.),1.);}` };
// Lens blur. It reads the depth the picture already wrote, so the stage is not drawn a second time, and it only reads as many neighbours as the blur is wide.
class Lens extends Pass {
  constructor(camera) { super(); this.camera = camera; this.uniforms = { tColor: { value: null }, tDepth: { value: null }, res: { value: new THREE.Vector2(1, 1) }, focus: { value: 6 }, aperture: { value: .00018 }, maxblur: { value: .012 }, near: { value: .1 }, far: { value: 1000 } };
    const ring = (n, r, o = 0) => Array.from({ length: n }, (_, i) => { const a = (i + o) / n * 6.28318; return `c+=texture2D(tColor,vUv+vec2(${(Math.cos(a) * r).toFixed(4)},${(Math.sin(a) * r).toFixed(4)})*b).rgb;`; }).join('');
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: this.uniforms, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `uniform sampler2D tColor;uniform highp sampler2D tDepth;uniform vec2 res;uniform float focus,aperture,maxblur,near,far;varying vec2 vUv;
      void main(){float d=texture2D(tDepth,vUv).x,z=near*far/((far-near)*d-far),k=abs(clamp((focus+z)*aperture,-maxblur,maxblur)),px=k*res.x*.4;vec2 b=k*vec2(1.,res.x/res.y);vec3 c=texture2D(tColor,vUv).rgb;
        if(px>1.6){${ring(16, .4)}${ring(8, .36, .5)}${ring(8, .28)}${ring(8, .16, .5)}c/=41.;}else if(px>.22){${ring(8, .3486, .5)}c/=9.;}gl_FragColor=vec4(c,1.);}` })); }
  render(r, write, read) { const u = this.uniforms; u.tColor.value = read.texture; u.tDepth.value = read.depthTexture; u.near.value = this.camera.near; u.far.value = this.camera.far; r.setRenderTarget(this.renderToScreen ? null : write); this.quad.render(r); }
  setSize(w, h) { this.uniforms.res.value.set(w, h); }
}
// One set of screen buffers for the whole game. use() points it at a world; size() follows the window.
export function makePost(renderer, scene, camera, W, Hh, lite) {
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: lite ? 0 : 4, ...(lite ? {} : { depthTexture: new THREE.DepthTexture(W, Hh, THREE.UnsignedIntType) }) });
  const comp = new EffectComposer(renderer, rt); comp._pixelRatio = 1; comp.setSize(W, Hh);   // sizes given here are already in real pixels
  const rp = new RenderPass(scene, camera), bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0, 0, 0); comp.addPass(rp); comp.addPass(bloom); { const h = bloom.materialHighPassFilter; h.fragmentShader = h.fragmentShader.replace('void main()', capped + '\nvoid main()').replace('float v = luminance', 'texel.rgb = capped(texel.rgb); float v = luminance'); if (!h.fragmentShader.includes('texel.rgb = capped')) console.warn('glow pass is not guarded'); h.needsUpdate = true; }   // a second guard, for anything drawn by a shader of its own
  let bokeh = { enabled: false, uniforms: { focus: { value: 6 }, aperture: { value: 0 }, maxblur: { value: 0 } } };
  if (!lite) { bokeh = new Lens(camera); comp.addPass(bokeh); }
  const out = new OutputPass(); comp.addPass(out);
  const g = new ShaderPass(GRADE), u = g.uniforms; g.material.toneMapped = false; u.res.value.set(W, Hh); comp.addPass(g);
  let thin = 0, kuw = 0, focusOn = false;   // thin: 0 = everything, 1 = no lens blur, lighter brush and edges, 2 = no brush, no glow
  const lean = n => { thin = n; bokeh.enabled = focusOn && !n; u.kuw.value = n > 1 ? 0 : n ? Math.min(kuw, 2) : kuw; bloom.enabled = n < 2 && !(lite && n); if (!lite) for (const t of [comp.renderTarget1, comp.renderTarget2]) { const s = n ? 2 : 4; if (t.samples !== s) { t.samples = s; t.dispose(); } } };
  const use = (scene, L) => {
    rp.scene = scene; bloom.strength = L.bloom[0] * (lite ? .6 : 1); bloom.radius = L.bloom[1]; bloom.threshold = L.bloom[2];
    bokeh.uniforms.aperture.value = L.aperture || .00018; bokeh.uniforms.maxblur.value = L.maxblur || .012;
    u.contrast.value = L.grade.contrast; u.sat.value = L.grade.sat; u.vig.value = L.grade.vig; u.grain.value = lite ? Math.min(L.grade.grain, .02) : L.grade.grain; u.lift.value.set(...L.grade.lift); u.gain.value.set(...L.grade.gain); kuw = lite ? 0 : L.grade.kuw; u.kuw.value = kuw; u.mixk.value = L.grade.kuwMix ?? 1;
  };
  // the club and the outdoors finish the picture with two different film curves: build both before either is needed
  const tones = to => { const was = renderer.toneMapping, scr = out.renderToScreen; out.renderToScreen = false; for (const t of [THREE.ACESFilmicToneMapping, THREE.AgXToneMapping]) { renderer.toneMapping = t; out.render(renderer, to, comp.readBuffer); for (const x of renderer.info.programs) if (!x.kept) { x.kept = true; x.usedTimes++; } } renderer.toneMapping = was; out.renderToScreen = scr; renderer.setRenderTarget(null); };
  return { comp, bokeh, use, lean, tones, focus: on => { focusOn = on; lean(thin); }, size: (w, h) => { comp.setSize(w, h); u.res.value.set(w, h); } };
}
