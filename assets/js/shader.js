(function () {
  const canvas = document.getElementById('shader-canvas-ANIMATION_7');
  if (!canvas) return;

  function syncSize() {
    const w = canvas.clientWidth || 1280;
    const h = canvas.clientHeight || 720;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(syncSize).observe(canvas);
  }
  syncSize();

  const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
  if (!gl) return;

  const vs = `attribute vec2 a_position;
varying vec2 v_texCoord;
void main() {
  v_texCoord = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}`;

  const fs = `precision highp float;
uniform float u_time;
uniform vec2 u_resolution;
uniform vec2 u_mouse;
uniform float u_density;
uniform float u_speed;
uniform vec3 u_tint;
varying vec2 v_texCoord;

vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 permute(vec3 x) { return mod289(((x*34.0)+1.0)*x); }

float snoise(vec2 v) {
    const vec4 C = vec4(0.211324865405187, 0.366025403784439,
                        -0.577350269189626, 0.024390243902439);
    vec2 i  = floor(v + dot(v, C.yy) );
    vec2 x0 = v -   i + dot(i, C.xx);
    vec2 i1;
    i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz;
    x12.xy -= i1;
    i = mod289(i);
    vec3 p = permute( permute( i.y + vec3(0.0, i1.y, 1.0 ))
        + i.x + vec3(0.0, i1.x, 1.0 ));
    vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0);
    m = m*m ;
    m = m*m ;
    vec3 x = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x) - 0.5;
    vec3 ox = floor(x + 0.5);
    vec3 a0 = x - ox;
    m *= 1.79284291400159 - 0.85373472095314 * ( a0*a0 + h*h );
    vec3 g;
    g.x  = a0.x  * x0.x  + h.x  * x0.y;
    g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
}

void main() {
    vec2 st = gl_FragCoord.xy / u_resolution.xy;
    st.y = 1.0 - st.y;

    float t = u_time * u_speed;
    vec2 mouseNorm = u_mouse / u_resolution.xy;
    vec2 offset = (mouseNorm - 0.5) * 0.08;

    vec2 uv = st + offset;

    float n1 = snoise(uv * 2.2 + vec2(t * 0.2, -t * 0.45));
    float n2 = snoise(uv * 4.5 - vec2(-t * 0.35, t * 0.55));
    float n3 = snoise(uv * 8.0 + vec2(t * 0.15, -t * 0.25));

    float smoke = n1 * 0.55 + n2 * 0.3 + n3 * 0.15;
    smoke = smoothstep(-0.25, 0.75, smoke);

    vec3 baseColor = vec3(0.04, 0.038, 0.036);
    vec3 tanGlow = u_tint;
    vec3 goldenAroma = u_tint * 1.18;

    float vig = smoothstep(1.3, 0.2, length(st - vec2(0.5, 0.5)));

    float particleGrid = fract(sin(dot(floor(uv * 50.0 + vec2(0.0, t * 8.0)), vec2(12.9898, 78.233))) * 43758.5453);
    float sparkle = smoothstep(0.985, 1.0, particleGrid) * smoothstep(0.0, 0.6, snoise(uv * 10.0 + t));

    vec3 finalCol = mix(baseColor, tanGlow, smoke * u_density * vig);
    finalCol += goldenAroma * sparkle * 0.65;

    gl_FragColor = vec4(finalCol, 0.78);
}`;

  function compileShader(type, src) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    return shader;
  }

  const prog = gl.createProgram();
  gl.attachShader(prog, compileShader(gl.VERTEX_SHADER, vs));
  gl.attachShader(prog, compileShader(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog);
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  const pos = gl.getAttribLocation(prog, 'a_position');
  gl.enableVertexAttribArray(pos);
  gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);

  const uTime = gl.getUniformLocation(prog, 'u_time');
  const uRes = gl.getUniformLocation(prog, 'u_resolution');
  const uMouse = gl.getUniformLocation(prog, 'u_mouse');
  const uDensity = gl.getUniformLocation(prog, 'u_density');
  const uSpeed = gl.getUniformLocation(prog, 'u_speed');
  const uTint = gl.getUniformLocation(prog, 'u_tint');

  const shaderConfig = {
    live: true,
    density: 0.42,
    speed: 0.12,
    tint: [0.714, 0.545, 0.376]
  };

  window.__ANIS_SHADER__ = {
    update(cfg) {
      if (typeof cfg.shaderLive === 'boolean') {
        shaderConfig.live = cfg.shaderLive;
        const wrap = document.getElementById('cms-shader-wrap');
        if (wrap) wrap.style.display = cfg.shaderLive ? 'block' : 'none';
      }
      if (typeof cfg.mistDensity === 'number') {
        shaderConfig.density = Math.max(0.08, Math.min(0.85, (cfg.mistDensity / 100) * 0.65));
      }
      if (typeof cfg.driftSpeed === 'number') {
        shaderConfig.speed = cfg.driftSpeed;
      }
      if (cfg.colorGrading) {
        if (cfg.colorGrading.indexOf('Basalt') > -1) shaderConfig.tint = [0.478, 0.298, 0.22];
        else if (cfg.colorGrading.indexOf('Carbon') > -1) shaderConfig.tint = [0.28, 0.28, 0.28];
        else shaderConfig.tint = [0.714, 0.545, 0.376];
      }
    }
  };

  const mouse = { x: canvas.width / 2, y: canvas.height / 2 };
  window.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width && rect.height) {
      const nx = (event.clientX - rect.left) / rect.width;
      const ny = 1.0 - (event.clientY - rect.top) / rect.height;
      mouse.x = nx * canvas.width;
      mouse.y = ny * canvas.height;
    }
  });

  function render(t) {
    if (shaderConfig.live) {
      if (typeof ResizeObserver === 'undefined') syncSize();
      gl.viewport(0, 0, canvas.width, canvas.height);
      if (uTime) gl.uniform1f(uTime, t * 0.001);
      if (uRes) gl.uniform2f(uRes, canvas.width, canvas.height);
      if (uMouse) gl.uniform2f(uMouse, mouse.x, mouse.y);
      if (uDensity) gl.uniform1f(uDensity, shaderConfig.density);
      if (uSpeed) gl.uniform1f(uSpeed, shaderConfig.speed);
      if (uTint) {
        gl.uniform3f(uTint, shaderConfig.tint[0], shaderConfig.tint[1], shaderConfig.tint[2]);
      }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    requestAnimationFrame(render);
  }
  render(0);
})();
