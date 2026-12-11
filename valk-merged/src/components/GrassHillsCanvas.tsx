import React, { useEffect, useRef, useState } from 'react';
import { SKY_THEMES, TimePeriod } from '../i18n';

const WIND_VIDEO_URL =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261204_012027_448324b2-f1f7-48a8-8981-0699adc017d7.mp4';
const HILLS_STILL_URL =
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261204_011841_525d6bab-30c3-4351-8bc6-64494d1c6e19.png&w=1600&q=88';

interface GrassHillsCanvasProps {
  cursorNormX: React.MutableRefObject<number>;
  cursorNormY: React.MutableRefObject<number>;
  timePeriod: TimePeriod;
}

const VERT_SRC = `
  attribute vec2 aPos;
  varying vec2 vUv;
  void main() {
    vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`;

const FRAG_SRC = `
  precision mediump float;
  uniform sampler2D uTexA;
  uniform sampler2D uTexB;
  uniform float uMix;
  varying vec2 vUv;

  vec4 keyColor(vec4 c) {
    float maxRG = max(c.r, c.g);
    float d = c.b - maxRG;
    float alpha = 1.0 - smoothstep(0.05, 0.26, d);
    float cleanB = min(c.b, maxRG + 0.02);
    vec3 rgb = vec3(c.r, c.g, cleanB);
    return vec4(rgb * alpha, alpha);
  }

  void main() {
    vec4 ca = keyColor(texture2D(uTexA, vUv));
    vec4 cb = keyColor(texture2D(uTexB, vUv));
    gl_FragColor = mix(ca, cb, uMix);
  }
`;

export const GrassHillsCanvas: React.FC<GrassHillsCanvasProps> = ({
  cursorNormX,
  cursorNormY,
  timePeriod,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [noWebGL, setNoWebGL] = useState(false);
  const [corsBlocked, setCorsBlocked] = useState(false);

  const grassFilter = SKY_THEMES[timePeriod].grassFilter;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const gl = canvas.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: true,
    });

    if (!gl) {
      setNoWebGL(true);
      return;
    }

    const compileShader = (type: number, source: string) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, source);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };

    const vs = compileShader(gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) {
      setNoWebGL(true);
      return;
    }

    const prog = gl.createProgram();
    if (!prog) {
      setNoWebGL(true);
      return;
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      setNoWebGL(true);
      return;
    }

    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW
    );

    const aPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uTexA = gl.getUniformLocation(prog, 'uTexA');
    const uTexB = gl.getUniformLocation(prog, 'uTexB');
    const uMix = gl.getUniformLocation(prog, 'uMix');

    const createTex = (source: TexImageSource): WebGLTexture | null => {
      const tex = gl.createTexture();
      if (!tex) return null;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
        return tex;
      } catch {
        gl.deleteTexture(tex);
        return null;
      }
    };

    const TEX_W = 1440;
    const TEX_H = 617;
    const offscreen = document.createElement('canvas');
    offscreen.width = TEX_W;
    offscreen.height = TEX_H;
    const offCtx = offscreen.getContext('2d');

    let stillTex: WebGLTexture | null = null;
    const frameTextures: WebGLTexture[] = [];
    let disposed = false;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      if (disposed) return;
      if (offCtx) {
        offCtx.clearRect(0, 0, TEX_W, TEX_H);
        offCtx.drawImage(img, 0, 0, TEX_W, TEX_H);
        stillTex = createTex(offscreen);
      } else {
        stillTex = createTex(img);
      }
      if (!stillTex) {
        setCorsBlocked(true);
      }
    };
    img.onerror = () => {
      if (!disposed) setCorsBlocked(true);
    };
    img.src = HILLS_STILL_URL;

    let videoEl: HTMLVideoElement | null = null;
    let frameTimer: number | null = null;

    if (!reducedMotion) {
      videoEl = document.createElement('video');
      videoEl.crossOrigin = 'anonymous';
      videoEl.muted = true;
      videoEl.playsInline = true;
      videoEl.preload = 'auto';
      videoEl.style.display = 'none';

      let lastCaptureTime = -0.2;
      const captureInterval = 0.12;
      const maxFrames = 44;

      const captureLoop = () => {
        if (disposed || !videoEl) return;
        if (videoEl.readyState >= 2 && offCtx) {
          const ct = videoEl.currentTime;
          if (ct - lastCaptureTime >= captureInterval && frameTextures.length < maxFrames) {
            lastCaptureTime = ct;
            offCtx.drawImage(videoEl, 0, 0, TEX_W, TEX_H);
            const tex = createTex(offscreen);
            if (tex) {
              frameTextures.push(tex);
            }
          }
        }
        if (!videoEl.ended && frameTextures.length < maxFrames) {
          frameTimer = window.requestAnimationFrame(captureLoop);
        }
      };

      videoEl.addEventListener(
        'canplay',
        () => {
          if (disposed || !videoEl) return;
          videoEl.play().catch(() => {});
          frameTimer = window.requestAnimationFrame(captureLoop);
        },
        { once: true }
      );

      videoEl.src = WIND_VIDEO_URL;
      videoEl.load();
    }

    let smoothGust = 0.5;
    let smoothPx = 0;
    let smoothPy = 0;
    let rafId = 0;

    const render = (now: number) => {
      if (disposed) return;

      const t = now * 0.001;
      // Continuous organic wind oscillation + cursor steering
      const continuousBreeze =
        Math.sin(t * 0.9) * 0.22 +
        Math.sin(t * 1.65 + 1.1) * 0.11 +
        Math.cos(t * 0.45) * 0.08;
      const targetGust = reducedMotion
        ? 0.5
        : Math.max(0, Math.min(1, cursorNormX.current * 0.65 + 0.18 + continuousBreeze));

      smoothGust += (targetGust - smoothGust) * 0.08;

      const targetPx = reducedMotion
        ? 0
        : -(cursorNormX.current - 0.5) * 2.4 + Math.sin(t * 0.7) * 0.35;
      const targetPy = reducedMotion ? 0 : -(cursorNormY.current - 0.5) * 1.0;
      smoothPx += (targetPx - smoothPx) * 0.08;
      smoothPy += (targetPy - smoothPy) * 0.08;

      canvas.style.transform = `translate3d(${smoothPx.toFixed(3)}rem, ${smoothPy.toFixed(3)}rem, 0) scale(1.03)`;

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      if (frameTextures.length >= 2 && !reducedMotion) {
        const scaled = smoothGust * (frameTextures.length - 1);
        const idxA = Math.max(0, Math.min(frameTextures.length - 2, Math.floor(scaled)));
        const idxB = idxA + 1;
        const mixVal = scaled - idxA;

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, frameTextures[idxA]);
        gl.uniform1i(uTexA, 0);

        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, frameTextures[idxB]);
        gl.uniform1i(uTexB, 1);

        gl.uniform1f(uMix, mixVal);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      } else if (stillTex) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, stillTex);
        gl.uniform1i(uTexA, 0);

        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, stillTex);
        gl.uniform1i(uTexB, 1);

        gl.uniform1f(uMix, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      if (frameTimer !== null) window.cancelAnimationFrame(frameTimer);
      if (videoEl) {
        videoEl.pause();
        videoEl.removeAttribute('src');
        videoEl.load();
      }
      if (stillTex) gl.deleteTexture(stillTex);
      frameTextures.forEach((t) => gl.deleteTexture(t));
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
    };
  }, [cursorNormX, cursorNormY]);

  if (noWebGL) {
    return (
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: '-10.5rem',
          width: '100%',
          aspectRatio: '21 / 9',
          zIndex: 15,
          pointerEvents: 'none',
          filter: grassFilter,
          background:
            'linear-gradient(to top, #1D5E38 0%, #2C7E48 50%, rgba(44,126,72,0) 100%)',
        }}
      />
    );
  }

  if (corsBlocked) {
    return (
      <ProceduralGrassFallback
        cursorNormX={cursorNormX}
        cursorNormY={cursorNormY}
        timePeriod={timePeriod}
      />
    );
  }

  return (
    <canvas
      ref={canvasRef}
      width={1440}
      height={617}
      aria-hidden="true"
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: '-10.5rem',
        width: '100%',
        aspectRatio: '21 / 9',
        zIndex: 15,
        pointerEvents: 'none',
        display: 'block',
        filter: grassFilter,
        transition: 'filter 1s ease',
      }}
    />
  );
};

const ProceduralGrassFallback: React.FC<GrassHillsCanvasProps> = ({
  cursorNormX,
  cursorNormY,
  timePeriod,
}) => {
  const cRef = useRef<HTMLCanvasElement | null>(null);
  const grassFilter = SKY_THEMES[timePeriod].grassFilter;

  useEffect(() => {
    const c = cRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let smoothGust = 0.5;
    let smoothPx = 0;
    let smoothPy = 0;

    const draw = (now: number) => {
      const t = now * 0.001;
      const breeze = Math.sin(t * 0.9) * 0.22 + Math.sin(t * 1.65 + 1.1) * 0.11;
      const target = reducedMotion
        ? 0.5
        : Math.max(0, Math.min(1, cursorNormX.current * 0.65 + 0.18 + breeze));
      smoothGust += (target - smoothGust) * 0.08;

      const targetPx = reducedMotion ? 0 : -(cursorNormX.current - 0.5) * 2.4;
      const targetPy = reducedMotion ? 0 : -(cursorNormY.current - 0.5) * 1.0;
      smoothPx += (targetPx - smoothPx) * 0.08;
      smoothPy += (targetPy - smoothPy) * 0.08;
      c.style.transform = `translate3d(${smoothPx.toFixed(3)}rem, ${smoothPy.toFixed(3)}rem, 0) scale(1.03)`;

      const w = c.width;
      const h = c.height;
      ctx.clearRect(0, 0, w, h);

      const lean = (smoothGust - 0.5) * 56;

      const gradBack = ctx.createLinearGradient(0, h * 0.35, 0, h);
      gradBack.addColorStop(0, '#3C9B58');
      gradBack.addColorStop(1, '#1A5E36');
      ctx.fillStyle = gradBack;
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h * 0.54);
      ctx.bezierCurveTo(w * 0.25, h * 0.38, w * 0.45, h * 0.64, w * 0.72, h * 0.45);
      ctx.bezierCurveTo(w * 0.86, h * 0.36, w * 0.95, h * 0.48, w, h * 0.44);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      const gradFront = ctx.createLinearGradient(0, h * 0.45, 0, h);
      gradFront.addColorStop(0, '#4AB468');
      gradFront.addColorStop(0.55, '#257B43');
      gradFront.addColorStop(1, '#154D2B');
      ctx.fillStyle = gradFront;
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h * 0.62);
      ctx.bezierCurveTo(w * 0.22, h * 0.74, w * 0.44, h * 0.44, w * 0.68, h * 0.6);
      ctx.bezierCurveTo(w * 0.84, h * 0.7, w * 0.94, h * 0.54, w, h * 0.58);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      for (let i = 0; i < 210; i++) {
        const x = (i / 210) * w;
        const ridgeY =
          h * 0.56 +
          Math.sin((x / w) * Math.PI * 2.4 + 0.5) * (h * 0.09) +
          Math.cos((x / w) * Math.PI * 5.2) * (h * 0.02);
        const bladeH = 24 + ((i * 37) % 28);
        const wave = Math.sin(t * 2.1 + x * 0.015) * 10;
        const localLean = lean * (0.7 + ((i * 19) % 10) * 0.04) + wave;

        ctx.strokeStyle = i % 2 === 0 ? '#3EA65E' : '#2D8549';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(x, ridgeY + 14);
        ctx.quadraticCurveTo(x + localLean * 0.45, ridgeY - bladeH * 0.5, x + localLean, ridgeY - bladeH);
        ctx.stroke();

        if (i % 3 === 0) {
          ctx.fillStyle = i % 6 === 0 ? '#F9A8D4' : '#F472B6';
          ctx.beginPath();
          ctx.ellipse(x + localLean, ridgeY - bladeH, 4.5, 2.2, Math.atan2(bladeH, localLean || 0.01), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (!reducedMotion) {
        raf = window.requestAnimationFrame(draw);
      }
    };

    raf = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(raf);
  }, [cursorNormX, cursorNormY]);

  return (
    <canvas
      ref={cRef}
      width={1440}
      height={617}
      aria-hidden="true"
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: '-10.5rem',
        width: '100%',
        aspectRatio: '21 / 9',
        zIndex: 15,
        pointerEvents: 'none',
        display: 'block',
        filter: grassFilter,
        transition: 'filter 1s ease',
      }}
    />
  );
};
