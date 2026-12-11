// One instanced strip per contour. Only shade the few pixels around each line.
const vertex = `#version 300 es
uniform vec2 uSize;
uniform float uTime;
uniform vec4 uPointer;
uniform vec3 uAudioEnergy;
out vec4 vField;

void main() {
  float x = float(gl_VertexID / 2) / 144.0;
  float edge = float(gl_VertexID % 2) * 2.0 - 1.0;
  float lane = float(gl_InstanceID) - 6.5;
  float portrait = 1.0 - smoothstep(0.72, 1.16, uSize.x / uSize.y);
  float phase = x * 6.4 - uTime * 0.22;
  float flow = sin(phase + lane * 0.105) + 0.33 * sin(phase * 2.1 + uTime * 0.39);
  float spread = 0.019 + 0.009 * cos(phase * 1.6 + uTime * 0.28);
  float y = mix(0.53, 0.245, portrait)
          + (lane * spread + flow * (0.115 + uAudioEnergy.x * 0.012)) * (1.0 - portrait * 0.54);

  vec2 delta = vec2(x,y) - uPointer.xy;
  delta.x *= uSize.x / uSize.y;
  float near = exp(-dot(delta,delta) * 13.0);
  y += near * (0.047 * sin(phase + lane * 0.28) + dot(uPointer.zw,vec2(0.018,0.042)));

  float mask = mix(smoothstep(0.14,0.62,x), 0.72, portrait);
  float pulse = x - fract(uTime * (0.052 + lane * 0.002) - lane * 0.382);
  vField = vec4(edge * 3.0, pulse * uSize.x,
                mask * (0.12 + 0.10 * near + 0.055 * uAudioEnergy.y),
                0.5 + 0.5 * sin(phase + lane * 0.63));
  gl_Position = vec4(x * 2.0 - 1.0, 1.0 - 2.0 * (y + edge * 3.0 / uSize.y), 0.0, 1.0);
}`;

const fragment = `#version 300 es
precision highp float;
in vec4 vField;
uniform vec3 uAudioEnergy;
out vec4 color;
void main() {
  float width = abs(vField.x);
  float core = 1.0 - smoothstep(0.12, 0.95, width);
  float halo = 0.13 * (1.0 - smoothstep(0.0, 3.0, width));
  float bead = 1.0 - smoothstep(0.48, 2.2, length(vField.xy));
  float alpha = vField.z * (core + halo + bead * (1.7 + uAudioEnergy.z));
  vec3 ink = mix(vec3(0.345,0.651,1.0), vec3(0.243,0.902,1.0), vField.w);
  color = vec4(ink * alpha, alpha);
}`;

export function initHeroShader(canvas) {
  if (!window.WebGL2RenderingContext) return null;
  const gl = canvas.getContext('webgl2', {
    alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power'
  });
  if (!gl) return null;

  const program = gl.createProgram();
  if (!program) return null;
  for (const [type, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    if (!shader) {
      gl.deleteProgram(program);
      return null;
    }
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const size = gl.getUniformLocation(program, 'uSize');
  const time = gl.getUniformLocation(program, 'uTime');
  const pointer = gl.getUniformLocation(program, 'uPointer');
  const audio = gl.getUniformLocation(program, 'uAudioEnergy');

  let x = 0.7, y = 0.4, targetX = x, targetY = y;
  let elapsed = 0, last = 0, moved = -Infinity;
  return {
    resize(width, height, dpr) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(size, width, height);
    },
    point(px, py) {
      targetX = px;
      targetY = py;
      moved = performance.now();
    },
    pause() {
      last = 0;
      moved = -Infinity;
    },
    draw(now, energy) {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      elapsed += dt;
      const idle = now - moved > 1800;
      const dx = (idle ? 0.67 + Math.sin(elapsed * 0.25) * 0.23 : targetX) - x;
      const dy = (idle ? 0.42 + Math.cos(elapsed * 0.36) * 0.2 : targetY) - y;
      const gain = 1 - Math.exp(-dt * (idle ? 1.4 : 9));
      x += dx * gain;
      y += dy * gain;
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(time, elapsed);
      gl.uniform4f(pointer, x, y, Math.tanh(dx * 4), Math.tanh(dy * 4));
      gl.uniform3fv(audio, energy);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 290, 14);
    }
  };
}
