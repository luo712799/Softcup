import { Renderer, Program, Mesh, Color, Triangle } from 'ogl';
import { useEffect, useRef } from 'react';
import './Galaxy.css';

const vertexShader = `
attribute vec2 uv; attribute vec2 position;
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position, 0, 1); }
`;

const fragmentShader = `
precision highp float;
uniform float uTime; uniform vec3 uResolution; uniform vec2 uFocal; uniform vec2 uRotation;
uniform float uStarSpeed; uniform float uDensity; uniform float uHueShift; uniform float uSpeed;
uniform vec2 uMouse; uniform float uGlowIntensity; uniform float uSaturation;
uniform bool uMouseRepulsion; uniform float uTwinkleIntensity; uniform float uRotationSpeed;
uniform float uRepulsionStrength; uniform float uMouseActiveFactor;
uniform float uAutoCenterRepulsion; uniform bool uTransparent;
varying vec2 vUv;

#define NUM_LAYER 4.0
#define MAT45 mat2(0.7071,-0.7071,0.7071,0.7071)

float Hash21(vec2 p) { p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float tri(float x) { return abs(fract(x)*2.0-1.0); }
float trisn(float x) { float t=fract(x); return 2.0*(1.0-smoothstep(0.0,1.0,abs(2.0*t-1.0)))-1.0; }
vec3 hsv2rgb(vec3 c) { vec4 K=vec4(1.0,2.0/3.0,1.0/3.0,3.0); vec3 p=abs(fract(c.xxx+K.xyz)*6.0-K.www); return c.z*mix(K.xxx,clamp(p-K.xxx,0.0,1.0),c.y); }

float Star(vec2 uv,float flare) {
  float d=length(uv); float m=(0.05*uGlowIntensity)/d;
  float rays=smoothstep(0.0,1.0,1.0-abs(uv.x*uv.y*1000.0)); m+=rays*flare*uGlowIntensity;
  uv*=MAT45; rays=smoothstep(0.0,1.0,1.0-abs(uv.x*uv.y*1000.0)); m+=rays*0.3*flare*uGlowIntensity;
  m*=smoothstep(1.0,0.2,d); return m;
}

vec3 StarLayer(vec2 uv) {
  vec3 col=vec3(0.0); vec2 gv=fract(uv)-0.5; vec2 id=floor(uv);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) {
    vec2 si=id+vec2(float(x),float(y)); float seed=Hash21(si);
    float size=fract(seed*345.32); float glossLocal=tri(uStarSpeed/(3.0*seed+1.0));
    float flareSize=smoothstep(0.9,1.0,size)*glossLocal;
    float red=smoothstep(0.2,1.0,Hash21(si+1.0))+0.2; float blu=smoothstep(0.2,1.0,Hash21(si+3.0))+0.2;
    float grn=min(red,blu)*seed; vec3 base=vec3(red,grn,blu);
    float hue=atan(base.g-base.r,base.b-base.r)/6.2832+0.5; hue=fract(hue+uHueShift/360.0);
    float sat=length(base-vec3(dot(base,vec3(0.299,0.587,0.114))))*uSaturation;
    float val=max(max(base.r,base.g),base.b); base=hsv2rgb(vec3(hue,sat,val));
    vec2 pad=vec2(tri(seed*34.0+uTime*uSpeed/10.0),tri(seed*38.0+uTime*uSpeed/30.0))-0.5;
    float star=Star(gv-offset(vec2(float(x),float(y)))-pad,flareSize);
    float twinkle=trisn(uTime*uSpeed+seed*6.2831)*0.5+1.0; twinkle=mix(1.0,twinkle,uTwinkleIntensity);
    star*=twinkle; col+=star*size*base;
  }
  return col;
}

void main() {
  vec2 focalPx=uFocal*uResolution.xy; vec2 uv=(vUv*uResolution.xy-focalPx)/uResolution.y;
  if(uMouseRepulsion) { vec2 mp=(uMouse*uResolution.xy-focalPx)/uResolution.y; float md=length(uv-mp); uv+=normalize(uv-mp)*(uRepulsionStrength/(md+0.1))*0.05*uMouseActiveFactor; }
  else { uv+=(uMouse-vec2(0.5))*0.1*uMouseActiveFactor; }
  float ar=uTime*uRotationSpeed; uv=mat2(cos(ar),-sin(ar),sin(ar),cos(ar))*uv;
  uv=mat2(uRotation.x,-uRotation.y,uRotation.y,uRotation.x)*uv;
  vec3 col=vec3(0.0);
  for(float i=0.0;i<1.0;i+=1.0/NUM_LAYER) { float depth=fract(i+uStarSpeed*uSpeed); float scale=mix(20.0*uDensity,0.5*uDensity,depth); float fade=depth*smoothstep(1.0,0.9,depth); col+=StarLayer(uv*scale+i*453.32)*fade; }
  if(uTransparent) { float a=length(col); a=smoothstep(0.0,0.3,a); gl_FragColor=vec4(col,min(a,1.0)); }
  else { gl_FragColor=vec4(col,1.0); }
}
`;

export default function Galaxy({
  density = 0.9, glowIntensity = 0.15, saturation = 0, hueShift = 220,
  twinkleIntensity = 0.2, rotationSpeed = 0.08, repulsionStrength = 1.5,
  starSpeed = 0.5, speed = 0.8, mouseInteraction = true, mouseRepulsion = true,
  transparent = true, ...rest
}) {
  const ctnDom = useRef<HTMLDivElement>(null);
  const targetMouse = useRef({ x: 0.5, y: 0.5 });
  const smoothMouse = useRef({ x: 0.5, y: 0.5 });
  const targetActive = useRef(0);
  const smoothActive = useRef(0);

  useEffect(() => {
    if (!ctnDom.current) return;
    const ctn = ctnDom.current;
    const renderer = new Renderer({ alpha: transparent, premultipliedAlpha: false, antialias: false });
    const gl = renderer.gl;
    if (transparent) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); }
    gl.clearColor(0, 0, 0, 0);

    function resize() {
      renderer.setSize(ctn.offsetWidth, ctn.offsetHeight);
      if (program) program.uniforms.uResolution.value = new Color(gl.canvas.width, gl.canvas.height, gl.canvas.width / gl.canvas.height);
    }
    const geometry = new Triangle(gl);
    const program = new Program(gl, {
      vertex: vertexShader, fragment: fragmentShader,
      uniforms: {
        uTime: { value: 0 }, uResolution: { value: new Color(gl.canvas.width, gl.canvas.height, gl.canvas.width / gl.canvas.height) },
        uFocal: { value: new Float32Array([0.5, 0.5]) }, uRotation: { value: new Float32Array([1, 0]) },
        uStarSpeed: { value: starSpeed }, uDensity: { value: density }, uHueShift: { value: hueShift },
        uSpeed: { value: speed }, uMouse: { value: new Float32Array([0.5, 0.5]) },
        uGlowIntensity: { value: glowIntensity }, uSaturation: { value: saturation },
        uMouseRepulsion: { value: mouseRepulsion }, uTwinkleIntensity: { value: twinkleIntensity },
        uRotationSpeed: { value: rotationSpeed }, uRepulsionStrength: { value: repulsionStrength },
        uMouseActiveFactor: { value: 0 }, uAutoCenterRepulsion: { value: 0 }, uTransparent: { value: transparent },
      },
    });

    const mesh = new Mesh(gl, { geometry, program });
    window.addEventListener('resize', resize); resize();
    let animId: number;
    function update(t: number) {
      animId = requestAnimationFrame(update);
      program.uniforms.uTime.value = t * 0.001;
      program.uniforms.uStarSpeed.value = (t * 0.001 * starSpeed) / 10.0;
      smoothMouse.current.x += (targetMouse.current.x - smoothMouse.current.x) * 0.05;
      smoothMouse.current.y += (targetMouse.current.y - smoothMouse.current.y) * 0.05;
      smoothActive.current += (targetActive.current - smoothActive.current) * 0.05;
      program.uniforms.uMouse.value[0] = smoothMouse.current.x;
      program.uniforms.uMouse.value[1] = smoothMouse.current.y;
      program.uniforms.uMouseActiveFactor.value = smoothActive.current;
      renderer.render({ scene: mesh });
    }
    animId = requestAnimationFrame(update);
    ctn.appendChild(gl.canvas);

    const move = (e: MouseEvent) => {
      const r = ctn.getBoundingClientRect();
      targetMouse.current = { x: (e.clientX - r.left) / r.width, y: 1 - (e.clientY - r.top) / r.height };
      targetActive.current = 1;
    };
    const leave = () => { targetActive.current = 0; };
    if (mouseInteraction) { ctn.addEventListener('mousemove', move); ctn.addEventListener('mouseleave', leave); }

    return () => {
      cancelAnimationFrame(animId); window.removeEventListener('resize', resize);
      if (mouseInteraction) { ctn.removeEventListener('mousemove', move); ctn.removeEventListener('mouseleave', leave); }
      ctn.removeChild(gl.canvas); gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, [density, glowIntensity, saturation, hueShift, twinkleIntensity, rotationSpeed, repulsionStrength, starSpeed, speed, mouseInteraction, mouseRepulsion, transparent]);

  return <div ref={ctnDom} className="galaxy-container" {...rest} />;
}
