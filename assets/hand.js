import { pose, hitsHand, jointCount, lighting, palmFrame } from './hand-rig.js?v=palm1';
import { geometry } from './hand-mesh.js?v=palm1';
import { vertex, fragment } from './hand-light.js?v=palm1';

import {gripUniform,beads,cancelCatch} from './hand-gesture.js?v=palm1';

// Only the small palette of joint transforms changes each frame. The mesh
// and the existing hero photograph are each uploaded once per GL context.
function prepare(gl, image, cap, loop) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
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
  const mesh = geometry();
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
  for (let i = 0; i < 3; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16);
  }
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  for (const edge of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, edge, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.uniform1i(gl.getUniformLocation(program, 'art'), 0);
  const light = gl.getUniformLocation(program, 'light');
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,cap);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.uniform1i(gl.getUniformLocation(program,'studioMap'),1);
  gl.activeTexture(gl.TEXTURE0);
  // The rear fingers receive the actual ribbon pixels during contact.
  const caught=gl.getUniformLocation(program,'caught');
  gl.activeTexture(gl.TEXTURE2);
  const ribbon=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,ribbon);
  for(const edge of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D,edge,gl.CLAMP_TO_EDGE);
  for(const filter of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])
    gl.texParameteri(gl.TEXTURE_2D,filter,gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
  gl.uniform1i(gl.getUniformLocation(program,'filaments'),2);
  gl.activeTexture(gl.TEXTURE0);

  const studioMode=gl.getUniformLocation(program,'studioMode'), lights=gl.getUniformLocation(program,'beads[0]');
  const matrices = gl.getUniformLocation(program, 'joints[0]');
  const transforms = new Float32Array(jointCount * 16);
  const count = mesh.length / 12;
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  if (gl.getError() !== gl.NO_ERROR) return null;

  return (width, height, t, drift, power, reach) => {
    const canvas = gl.canvas;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0,0,width,height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(matrices, false, pose(transforms, t, drift, power, reach));
    gl.uniform4fv(light, lighting(t, drift, power, reach));
    gl.uniform1f(studioMode,2);gl.uniform3fv(lights,beads);
    gl.uniform4fv(caught,gripUniform);
    if(gripUniform[3]>.001) {
      gl.activeTexture(gl.TEXTURE2);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,loop);
      gl.activeTexture(gl.TEXTURE0);
    }
    gl.drawArrays(gl.TRIANGLES, 0, count);
  };
}

export async function createHand(art, loop, wake) {
  const poster = art.querySelector('img');
  if (!poster) return null;
  const canvas = document.createElement('canvas');
  canvas.className = 'hand';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
  if (!gl) return createFilm(art, loop);
  // Only the live 3D renderer needs the unlit source. The poster already
  // includes the new reflections, so using it as a texture would light it twice.
  const image = new Image();
  image.src = poster.dataset.texture;
  const cap = new Image();cap.src = new URL('./prism-studio.webp',import.meta.url).href;
  let draw;
  try {
    await Promise.all([image.decode(),cap.decode()]);
    draw = prepare(gl, image, cap, loop);
  } catch {
    return createFilm(art,loop);
  }
  if (!draw) return createFilm(art,loop);
  loop.after(canvas);
  const hide = () => {cancelCatch();art.classList.remove('articulated')};
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    draw = null;
    hide();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    try {
      draw = prepare(gl, image, cap, loop);
      wake();
    } catch {
      hide();
    }
  });
  return {
    hide,
    hitsHand,
    frame(t, drift, power, reach) {
      return draw ? palmFrame(t, drift, power, reach) : undefined;
    },
    paint(t, drift, power, reach) {
      if (!draw) return;
      try {
        draw(loop.width, loop.height, t, drift, power, reach);
        if (!art.classList.contains('articulated')) {
          if (gl.getError() !== gl.NO_ERROR || gl.isContextLost()) return;
          art.classList.add('articulated');
        }
      } catch {
        draw = null;
        hide();
      }
    },
  };
}

// No WebGL2: use a silent 9.6 s render of the same rig. The upper and lower
// halves contain color and inverse alpha. One synchronized decode lets the
// live ribbon pass behind the fingers without a per-pixel JavaScript loop.
function createFilm(art, loop) {
  if (navigator.connection?.saveData) return null;
  const video = document.createElement('video');
  video.muted = video.defaultMuted = video.playsInline = video.loop = true;
  video.preload = 'none';
  video.src = new URL('./hand-motion.mp4?v=cobalt1', import.meta.url).href;
  // A playing video can advance between two drawImage calls. Capture it
  // once so moving fingertips and their transparency mask always agree.
  const frame = document.createElement('canvas');
  const snapshot = frame.getContext('2d', { alpha: false });
  if (!snapshot) return null;
  const c = loop.getContext('2d');
  const backdrop = c.createRadialGradient(459, 282, 0, 459, 282, 306);
  backdrop.addColorStop(0, '#0f1f52');
  backdrop.addColorStop(1, '#070910');
  let requested = false,
    failed = false;
  function pause() {
    if (!requested) return;
    requested = false;
    video.pause();
  }
  function hide() {
    pause();
    art.classList.remove('film-ready');
  }
  function fail() {
    failed = true;
    hide();
  }
  video.addEventListener('error', fail);
  return {
    pause,
    hide,
    // The silent render has no pointer input. Follow its own clock even
    // when the music changes its speed or playback has been paused.
    frame() {
      return !failed && video.readyState >= 2 ? palmFrame(video.currentTime) : undefined;
    },
    paint(t, drift, energy, reach) {
      if (failed) return;
      if (!requested) {
        requested = true;
        video.play().catch((error) => {
          if (error.name !== 'AbortError') fail();
        });
      }
      if (video.readyState < 2) return;
      const w = video.videoWidth,
        h = video.videoHeight / 2;
      if (!w || !h) return;
      c.save();
      try {
        const rate = Math.round((1 + reach * 0.3 + energy * 0.15) * 10) / 10;
        if (video.playbackRate !== rate) video.playbackRate = rate;
        if (frame.width !== w) frame.width = w;
        if (frame.height !== 2 * h) frame.height = 2 * h;
        snapshot.drawImage(video, 0, 0);
        c.globalCompositeOperation = 'destination-over';
        c.fillStyle = backdrop;
        c.fillRect(0, 0, 900, 600);
        c.globalCompositeOperation = 'multiply';
        c.drawImage(frame, 0, h, w, h, 0, 200, 900, 400);
        c.globalCompositeOperation = 'screen';
        c.drawImage(frame, 0, 0, w, h, 0, 200, 900, 400);
        art.classList.add('film-ready');
      } catch {
        fail();
      } finally {
        c.restore();
      }
    },
  };
}
