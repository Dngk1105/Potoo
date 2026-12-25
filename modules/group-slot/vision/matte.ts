import { FOOT_FADE, MASK_EDGE, SIDE_FADE } from "@/modules/strip";

/*
 * Lays the mask in the lower half of a worker's video over the picture in the upper half, on the GPU.
 * Reading the mask back to the CPU for four people kept a phone's page busy two thirds of the time.
 */

const VERTEX = `
attribute vec2 corner;
varying vec2 at;
void main() {
  at = vec2(corner.x, 1.0 - corner.y);
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

// `texel` keeps the smoothing of one half from reaching into the other.
const FRAGMENT = `
precision mediump float;
varying vec2 at;
uniform sampler2D video;
uniform vec2 edge;
uniform vec2 fade;
uniform float texel;
void main() {
  float y = clamp(at.y * 0.5, texel, 0.5 - texel);
  vec3 color = texture2D(video, vec2(at.x, y)).rgb;
  float person = texture2D(video, vec2(at.x, y + 0.5)).r;
  float alpha = clamp((person - edge.x) / (edge.y - edge.x), 0.0, 1.0);
  // The same soft sides and foot as paintCutOut.
  alpha *= clamp(min(at.x, 1.0 - at.x) / fade.x, 0.0, 1.0) * clamp((1.0 - at.y) / fade.y, 0.0, 1.0);
  gl_FragColor = vec4(color * alpha, alpha);
}`;

function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
}

function programOf(gl: WebGLRenderingContext): WebGLProgram | null {
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

function setUp(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, depth: false });
  const program = gl && programOf(gl);
  if (!gl || !program) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "corner");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [name, value] of [
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
  ] as const)
    gl.texParameteri(gl.TEXTURE_2D, name, value);
  gl.uniform2f(gl.getUniformLocation(program, "edge"), ...MASK_EDGE);
  gl.uniform2f(gl.getUniformLocation(program, "fade"), SIDE_FADE, FOOT_FADE);
  return { gl, texel: gl.getUniformLocation(program, "texel") };
}

/** One for a stage. `cut` gives a canvas good until the next call, or null where WebGL is missing. */
export function createMatte(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  let ready: ReturnType<typeof setUp> | undefined;
  return {
    cut(video: HTMLVideoElement): HTMLCanvasElement | null {
      if (ready === undefined) ready = setUp(canvas);
      if (!ready || ready.gl.isContextLost()) return null;
      const { gl, texel } = ready;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);
      gl.uniform1f(texel, 0.5 / video.videoHeight);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return canvas;
    },
    /** Browsers allow only a few WebGL contexts at once. */
    close: () => ready?.gl.getExtension("WEBGL_lose_context")?.loseContext(),
  };
}
