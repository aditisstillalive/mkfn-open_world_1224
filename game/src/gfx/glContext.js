// WebGL2 plumbing: context, shader programs with their uniforms, vertex arrays and data textures.

export function createGL(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, stencil: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  gl?.enable(gl.DEPTH_TEST);
  return gl;
}

export function makeProgram(gl, vsSrc, fsSrc, name) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vsSrc], [gl.FRAGMENT_SHADER, fsSrc]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, '#version 300 es\nprecision highp float;\n' + src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`${name} shader: ${gl.getShaderInfoLog(s)}`);
    gl.attachShader(p, s);
  }
  ['aPos', 'aNor', 'aCol', 'aInst', 'aInst2', 'aInst3'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`${name} link: ${gl.getProgramInfoLog(p)}`);
  const u = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const { name: n } = gl.getActiveUniform(p, i); u[n.replace('[0]', '')] = gl.getUniformLocation(p, n); }
  return { p, u };
}

/** Set uniforms of the bound program by name: numbers as floats, arrays as vec3, vec4 or (16 long) mat4. */
export function setUniforms(gl, u, vals) {
  for (const k in vals) {
    const v = vals[k];
    if (typeof v === 'number') gl.uniform1f(u[k], v);
    else if (v.length === 16) gl.uniformMatrix4fv(u[k], false, v);
    else gl[v.length === 3 ? 'uniform3fv' : 'uniform4fv'](u[k], v);
  }
}

/** Interleaved pos(3) nor(3) col(4) floats → a vertex array, with optional 16-bit or 32-bit indices. */
export function makeMesh(gl, data, indices = null) {
  const vao = gl.createVertexArray(), vb = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vb);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, i < 2 ? 3 : 4, gl.FLOAT, false, 40, i * 12); }
  let ib = null;
  if (indices) { ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW); }
  gl.bindVertexArray(null);
  const type = indices instanceof Uint32Array ? gl.UNSIGNED_INT : indices ? gl.UNSIGNED_SHORT : 0;
  return { vao, vb, ib, type, count: indices ? indices.length : data.length / 10, instances: 0 };
}

/** Give a mesh per-instance attributes: 3 vec4s per instance (position+yaw, scale+tint, extra). */
export function setInstances(gl, mesh, inst) {
  gl.bindVertexArray(mesh.vao);
  mesh.instBuf ||= gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, mesh.instBuf);
  gl.bufferData(gl.ARRAY_BUFFER, inst, gl.DYNAMIC_DRAW);
  for (let a = 3; a < 6; a++) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 48, (a - 3) * 16); gl.vertexAttribDivisor(a, 1); }
  gl.bindVertexArray(null);
  mesh.instances = inst.length / 12;
}

/** Free a mesh's GPU buffers when it is replaced (a village grows, a bridge rises). */
export function dropMesh(gl, m) {
  if (!m) return;
  for (const b of [m.vb, m.ib, m.instBuf]) if (b) gl.deleteBuffer(b);
  gl.deleteVertexArray(m.vao);
}

// a mesh without instances is drawn as one instance
export function drawMesh(gl, m) {
  gl.bindVertexArray(m.vao);
  if (m.ib) gl.drawElementsInstanced(gl.TRIANGLES, m.count, m.type, 0, m.instances || 1);
  else gl.drawArraysInstanced(gl.TRIANGLES, 0, m.count, m.instances || 1);
}

/** A single-channel texture, linear-filtered: bytes (wear, mist, updated in place) or, with `float`, heights. */
export function makeByteTexture(gl, res, data, float = false, rows = res) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, float ? gl.R16F : gl.R8, res, rows, 0, gl.RED, float ? gl.FLOAT : gl.UNSIGNED_BYTE, data);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return t;
}

export function updateByteTexture(gl, tex, res, data, x0 = 0, z0 = 0, x1 = res - 1, z1 = res - 1) {
  const store = (row, x, z) => { gl.pixelStorei(gl.UNPACK_ROW_LENGTH, row); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, z); };
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  store(res, x0, z0);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, z0, x1 - x0 + 1, z1 - z0 + 1, gl.RED, gl.UNSIGNED_BYTE, data);
  store(0, 0, 0);
}
