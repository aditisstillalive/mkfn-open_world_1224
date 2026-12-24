// WebGL2 plumbing: context, shader programs with their uniforms, vertex arrays and data textures.

export function createGL(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  if (!gl) return null;
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  return gl;
}

export function makeProgram(gl, vsSrc, fsSrc, name) {
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, '#version 300 es\nprecision highp float;\n' + src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`${name} shader: ${gl.getShaderInfoLog(s)}`);
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fsSrc));
  ['aPos', 'aNor', 'aCol', 'aInst', 'aInst2', 'aInst3'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`${name} link: ${gl.getProgramInfoLog(p)}`);
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); u[info.name.replace('[0]', '')] = gl.getUniformLocation(p, info.name); }
  return { p, u };
}

/** Interleaved pos(3) nor(3) col(4) floats → a vertex array, with optional 16-bit or 32-bit indices. */
export function makeMesh(gl, data, indices = null) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const vb = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vb);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  const stride = 40;
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, stride, 24);
  let ib = null, type = 0;
  if (indices) {
    ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    type = indices instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
  }
  gl.bindVertexArray(null);
  return { vao, vb, ib, type, count: indices ? indices.length : data.length / 10, instances: 0 };
}

/** Give a mesh per-instance attributes: 3 vec4s per instance (position+yaw, scale+tint, extra). */
export function setInstances(gl, mesh, inst) {
  gl.bindVertexArray(mesh.vao);
  if (!mesh.instBuf) mesh.instBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, mesh.instBuf);
  gl.bufferData(gl.ARRAY_BUFFER, inst, gl.DYNAMIC_DRAW);
  for (let a = 0; a < 3; a++) {
    gl.enableVertexAttribArray(3 + a);
    gl.vertexAttribPointer(3 + a, 4, gl.FLOAT, false, 48, a * 16);
    gl.vertexAttribDivisor(3 + a, 1);
  }
  gl.bindVertexArray(null);
  mesh.instances = inst.length / 12;
}

/** Free a mesh's GPU buffers when it is replaced (a village grows, a bridge rises). */
export function dropMesh(gl, m) {
  if (!m) return;
  for (const b of [m.vb, m.ib, m.instBuf]) if (b) gl.deleteBuffer(b);
  gl.deleteVertexArray(m.vao);
}

export function drawMesh(gl, m) {
  gl.bindVertexArray(m.vao);
  if (m.instances) {
    if (m.ib) gl.drawElementsInstanced(gl.TRIANGLES, m.count, m.type, 0, m.instances);
    else gl.drawArraysInstanced(gl.TRIANGLES, 0, m.count, m.instances);
  } else if (m.ib) gl.drawElements(gl.TRIANGLES, m.count, m.type, 0);
  else gl.drawArrays(gl.TRIANGLES, 0, m.count);
}

/** A single-channel byte texture (wear, mist), linear-filtered, updated in place from a Uint8Array. */
export function makeByteTexture(gl, res, data) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, res, res, 0, gl.RED, gl.UNSIGNED_BYTE, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

export function updateByteTexture(gl, tex, res, data, x0 = 0, z0 = 0, x1 = res - 1, z1 = res - 1) {
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.pixelStorei(gl.UNPACK_ROW_LENGTH, res);
  gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x0);
  gl.pixelStorei(gl.UNPACK_SKIP_ROWS, z0);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, z0, x1 - x0 + 1, z1 - z0 + 1, gl.RED, gl.UNSIGNED_BYTE, data);
  gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
}
