"use client";

import { useState, useEffect, useRef, type FormEvent } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Sparkles,
  User,
  ShieldCheck,
  Zap,
  Globe,
  ArrowRight,
} from "lucide-react";
import { loginUser, registerUser, saveAuthSession } from "@/lib/auth";

interface AuthScreenProps {
  onAuthenticated: () => void;
}

/* ------------------------------------------------------------------ */
/*  WebGL Fluid Neural Waves Background                                */
/* ------------------------------------------------------------------ */
const VERTEX_SHADER = `
  attribute vec2 a_position;
  varying vec2 v_uv;
  void main() {
    v_uv = a_position * 0.5 + 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  precision highp float;

  varying vec2 v_uv;

  uniform float u_time;
  uniform vec2  u_resolution;
  uniform vec2  u_mouse;

  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }

  float snoise(vec2 v) {
    const vec4 C = vec4(0.211324865405187, 0.366025403784439,
                       -0.577350269189626, 0.024390243902439);
    vec2 i  = floor(v + dot(v, C.yy));
    vec2 x0 = v -   i + dot(i, C.xx);
    vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz;
    x12.xy -= i1;
    i = mod289(i);
    vec3 p = permute( permute( i.y + vec3(0.0, i1.y, 1.0))
                            + i.x + vec3(0.0, i1.x, 1.0));
    vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy),
                            dot(x12.zw, x12.zw)), 0.0);
    m = m * m;
    m = m * m;
    vec3 x = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x) - 0.5;
    vec3 ox = floor(x + 0.5);
    vec3 a0 = x - ox;
    m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
    vec3 g;
    g.x  = a0.x  * x0.x   + h.x  * x0.y;
    g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
  }

  float fbm(vec2 p) {
    float value = 0.0;
    float amplitude = 0.5;
    float frequency = 1.0;
    for (int i = 0; i < 6; i++) {
      value += amplitude * snoise(p * frequency);
      p *= 2.0;
      amplitude *= 0.5;
    }
    return value;
  }

  float warp(vec2 p) {
    vec2 q = vec2(fbm(p + vec2(0.0, 0.0)),
                  fbm(p + vec2(5.2, 1.3)));
    vec2 r = vec2(fbm(p + 4.0 * q + vec2(1.7, 9.2)),
                  fbm(p + 4.0 * q + vec2(8.3, 2.8)));
    return fbm(p + 4.0 * r);
  }

  void main() {
    vec2 uv = v_uv;
    vec2 p  = uv * u_resolution / min(u_resolution.x, u_resolution.y);
    p *= 2.2;

    float t = u_time * 0.18;
    vec2  m = (u_mouse / u_resolution - 0.5) * 1.4;

    float n1 = warp(p + vec2(t * 0.7,  t * 0.4) + m * 0.6);
    float n2 = warp(p * 1.8 + vec2(-t * 0.5, t * 0.8) + m * 0.9);
    float n3 = warp(p * 2.8 + vec2(t * 0.3, -t * 0.6) + m * 0.4);

    float wave = sin(p.x * 3.0 + n1 * 4.0 + t * 2.0) * 0.5 + 0.5;
    wave *= sin(p.y * 2.0 + n2 * 3.5 - t * 1.5) * 0.5 + 0.5;

    float plasma = n1 * 0.6 + n2 * 0.3 + n3 * 0.25;
    plasma = plasma * 0.5 + 0.5;
    plasma = pow(plasma, 1.6);
    plasma *= wave;

    vec3 base = vec3(0.055, 0.055, 0.078);
    vec3 violet  = vec3(0.545, 0.361, 0.965);
    vec3 indigo  = vec3(0.310, 0.275, 0.898);
    vec3 fuchsia = vec3(0.851, 0.275, 0.937);

    vec3 col = base;
    col = mix(col, violet,  smoothstep(0.25, 0.85, plasma) * 0.55);
    col = mix(col, indigo,  smoothstep(0.45, 0.95, plasma) * 0.45);
    col = mix(col, fuchsia, smoothstep(0.70, 1.00, plasma) * 0.30);

    vec2  haloCenter = vec2(0.18, 0.82);
    float haloDist   = length(uv - haloCenter);
    float halo       = smoothstep(0.55, 0.0, haloDist);
    halo            *= 0.35 + 0.15 * sin(u_time * 0.9);
    col += violet * halo * 0.6;

    vec2  starUV  = uv * u_resolution / min(u_resolution.x, u_resolution.y);
    float starGrid = 80.0;
    vec2  starId   = floor(starUV * starGrid);
    vec2  starPos  = fract(starUV * starGrid) - 0.5;
    float starRand = fract(sin(dot(starId, vec2(12.9898, 78.233))) * 43758.5453);
    float star     = smoothstep(0.08, 0.0, length(starPos));
    star          *= step(0.85, starRand);
    star          *= 0.4 + 0.6 * sin(u_time * 2.0 + starRand * 10.0);
    col += vec3(0.7, 0.75, 1.0) * star * 0.55;

    float vig = smoothstep(1.35, 0.25, length(uv - 0.5));
    col *= vig;

    gl_FragColor = vec4(col, 1.0);
  }
`;

function FluidBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mouseRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: true,
      powerPreference: "high-performance",
    });
    if (!gl) return;

    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error(gl.getShaderInfoLog(shader));
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };

    const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error(gl.getProgramInfoLog(program));
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    if (!buffer) {
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const positionLoc = gl.getAttribLocation(program, "a_position");
    gl.enableVertexAttribArray(positionLoc);
    gl.vertexAttribPointer(positionLoc, 2, gl.FLOAT, false, 0, 0);

    const timeLoc = gl.getUniformLocation(program, "u_time");
    const resLoc = gl.getUniformLocation(program, "u_resolution");
    const mouseLoc = gl.getUniformLocation(program, "u_mouse");

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w === 0 || h === 0) return;
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
        gl.viewport(0, 0, canvas.width, canvas.height);
      }
    };
    resize();
    window.addEventListener("resize", resize);

    const handleMove = (e: MouseEvent | TouchEvent) => {
      const rect = canvas.getBoundingClientRect();
      let clientX = 0;
      let clientY = 0;
      if ("touches" in e && e.touches.length > 0) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
      } else if ("clientX" in e) {
        clientX = e.clientX;
        clientY = e.clientY;
      }
      mouseRef.current = {
        x: (clientX - rect.left) * (canvas.width / rect.width),
        y: (rect.height - (clientY - rect.top)) * (canvas.height / rect.height),
      };
    };
    window.addEventListener("mousemove", handleMove);
    window.addEventListener("touchmove", handleMove, { passive: true });

    let rafId = 0;
    const start = performance.now();

    const render = (now: number) => {
      resize();
      const time = (now - start) / 1000;
      if (timeLoc) gl.uniform1f(timeLoc, time);
      if (resLoc) gl.uniform2f(resLoc, canvas.width, canvas.height);
      if (mouseLoc) gl.uniform2f(mouseLoc, mouseRef.current.x, mouseRef.current.y);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("touchmove", handleMove);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteBuffer(buffer);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 h-full w-full"
      style={{ display: "block" }}
    />
  );
}

/* ------------------------------------------------------------------ */
/*  Auth Form                                                          */
/* ------------------------------------------------------------------ */
function AuthForm({ onAuthenticated }: AuthScreenProps) {
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [borderActive, setBorderActive] = useState(false);
  const borderTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (borderTimeoutRef.current) clearTimeout(borderTimeoutRef.current);
    };
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading) return;

    setError("");
    setLoading(true);

    try {
      const response = isRegister
        ? await registerUser({
            name: name.trim(),
            email: email.trim(),
            password,
          })
        : await loginUser({
            email: email.trim(),
            password,
          });

      saveAuthSession(response);
      onAuthenticated();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Authentication failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const toggleMode = () => {
    if (loading) return;
    setIsRegister((value) => !value);
    setError("");
    setName("");
    setEmail("");
    setPassword("");
    setShowPassword(false);
  };

  const handleBorderClick = () => {
    setBorderActive(true);
    if (borderTimeoutRef.current) clearTimeout(borderTimeoutRef.current);
    borderTimeoutRef.current = setTimeout(() => {
      setBorderActive(false);
      borderTimeoutRef.current = null;
    }, 1400);
  };

  return (
    <main className="relative flex min-h-screen w-full flex-col overflow-y-auto bg-[#09090d] text-white lg:flex-row lg:overflow-hidden">
      <FluidBackground />

      {/* Left Side - Branding & Features */}
      <div className="relative z-10 hidden w-1/2 flex-col justify-between overflow-hidden border-r border-white/[0.07] p-12 lg:flex">
        <div className="relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="flex items-center gap-3"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 shadow-lg shadow-violet-600/20">
              <Sparkles size={20} className="text-white" />
            </div>
            <span className="text-xl font-semibold tracking-tight">Lumina AI</span>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="mt-24 max-w-md"
          >
            <h1 className="text-4xl font-bold leading-tight tracking-tight">
              Your intelligent <br />
              <span className="bg-gradient-to-r from-violet-400 to-indigo-400 bg-clip-text text-transparent">
                AI companion.
              </span>
            </h1>
            <p className="mt-6 text-[15px] leading-relaxed text-zinc-400">
              Experience the next generation of AI conversation. Write, code,
              brainstorm, and explore ideas with a model designed to understand
              you.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="mt-16 space-y-6"
          >
            {[
              { icon: Zap, title: "Lightning Fast", desc: "Get instant responses to complex prompts." },
              { icon: ShieldCheck, title: "Secure & Private", desc: "Your conversations are encrypted and safe." },
              { icon: Globe, title: "Any Language", desc: "Communicate naturally in over 50 languages." },
            ].map((feature) => (
              <div key={feature.title} className="flex items-center gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.05]">
                  <feature.icon size={18} className="text-violet-400" />
                </div>
                <div>
                  <h3 className="text-sm font-medium text-zinc-200">{feature.title}</h3>
                  <p className="text-xs text-zinc-500">{feature.desc}</p>
                </div>
              </div>
            ))}
          </motion.div>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-xs text-zinc-600">
          <span>© {new Date().getFullYear()} Lumina AI. All rights reserved.</span>
        </div>
      </div>

      {/* Right Side - Auth Form */}
      <div className="relative z-10 flex flex-1 items-center justify-center p-4 py-8 sm:p-8 md:p-12">
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="w-full max-w-[420px] rounded-3xl border border-white/[0.08] bg-[#0d0d12]/80 p-6 shadow-2xl backdrop-blur-xl sm:p-8"
        >
          <div className="mb-8 flex flex-col items-center lg:hidden">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 shadow-xl shadow-violet-600/20">
              <Sparkles size={28} className="text-white" />
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-white">Lumina AI</h1>
            <p className="mt-1 text-sm text-zinc-400">Your intelligent AI companion</p>
          </div>

          <div className="mb-6 text-center sm:text-left">
            <h2 className="text-2xl font-semibold tracking-tight text-white">
              {isRegister ? "Create an account" : "Welcome back"}
            </h2>
            <p className="mt-2 text-sm text-zinc-400">
              {isRegister
                ? "Enter your details to start your AI journey."
                : "Sign in to continue your conversations."}
            </p>
          </div>

          <div className="mb-6 flex rounded-xl border border-white/[0.05] bg-white/[0.03] p-1">
            <button
              type="button"
              onClick={() => isRegister && toggleMode()}
              disabled={loading}
              className={`flex-1 rounded-lg py-2 text-sm font-medium transition-all ${
                !isRegister
                  ? "bg-white/[0.1] text-white shadow-sm"
                  : "text-zinc-500 hover:text-zinc-300"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => !isRegister && toggleMode()}
              disabled={loading}
              className={`flex-1 rounded-lg py-2 text-sm font-medium transition-all ${
                isRegister
                  ? "bg-white/[0.1] text-white shadow-sm"
                  : "text-zinc-500 hover:text-zinc-300"
              }`}
            >
              Sign Up
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <AnimatePresence mode="popLayout">
              {isRegister && (
                <motion.div
                  initial={{ opacity: 0, height: 0, y: -10 }}
                  animate={{ opacity: 1, height: "auto", y: 0 }}
                  exit={{ opacity: 0, height: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                >
                  <label htmlFor="auth-name" className="mb-1.5 block text-xs font-medium text-zinc-400">
                    Full Name
                  </label>
                  <div className="group flex items-center gap-3 rounded-xl border border-white/10 bg-[#0d0d12] px-4 transition-colors focus-within:border-violet-500/50 focus-within:ring-1 focus-within:ring-violet-500/20">
                    <User size={18} className="text-zinc-500 transition-colors group-focus-within:text-violet-400" />
                    <input
                      id="auth-name"
                      required
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder="John Doe"
                      autoComplete="name"
                      maxLength={100}
                      className="h-11 w-full bg-transparent text-sm text-white outline-none placeholder:text-zinc-600"
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div>
              <label htmlFor="auth-email" className="mb-1.5 block text-xs font-medium text-zinc-400">
                Email Address
              </label>
              <div className="group flex items-center gap-3 rounded-xl border border-white/10 bg-[#0d0d12] px-4 transition-colors focus-within:border-violet-500/50 focus-within:ring-1 focus-within:ring-violet-500/20">
                <Mail size={18} className="text-zinc-500 transition-colors group-focus-within:text-violet-400" />
                <input
                  id="auth-email"
                  required
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="name@example.com"
                  autoComplete="email"
                  maxLength={254}
                  className="h-11 w-full bg-transparent text-sm text-white outline-none placeholder:text-zinc-600"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="auth-password" className="block text-xs font-medium text-zinc-400">
                  Password
                </label>
              </div>
              <div className="group flex items-center gap-3 rounded-xl border border-white/10 bg-[#0d0d12] px-4 transition-colors focus-within:border-violet-500/50 focus-within:ring-1 focus-within:ring-violet-500/20">
                <LockKeyhole size={18} className="text-zinc-500 transition-colors group-focus-within:text-violet-400" />
                <input
                  id="auth-password"
                  required
                  minLength={6}
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="••••••••"
                  autoComplete={isRegister ? "new-password" : "current-password"}
                  className="h-11 w-full bg-transparent text-sm text-white outline-none placeholder:text-zinc-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="text-zinc-500 transition hover:text-white"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <AnimatePresence>
              {error && (
                <motion.p
                  role="alert"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-xs leading-5 text-red-300"
                >
                  {error}
                </motion.p>
              )}
            </AnimatePresence>

            <button
              type="submit"
              disabled={loading}
              onClick={handleBorderClick}
              className={`group relative flex h-11 w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition-all hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 ${
                borderActive ? "rgb-border-active" : ""
              }`}
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <svg className="h-4 w-4 animate-spin text-white" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  Processing...
                </span>
              ) : (
                <>
                  {isRegister ? "Sign up to Lumina AI" : "Sign in to Lumina AI"}
                  <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-[11px] text-zinc-600">
            By continuing, you agree to Lumina AI&apos;s{" "}
            <a href="#" className="underline hover:text-zinc-400">Terms of Service</a>{" "}
            and{" "}
            <a href="#" className="underline hover:text-zinc-400">Privacy Policy</a>.
          </p>
        </motion.div>
      </div>

      <style jsx global>{`
        @keyframes rgbBorderPulse {
          0%   { box-shadow: 0 0 0 2px rgba(139, 92, 246, 0.9), 0 0 18px 4px rgba(139, 92, 246, 0.7); }
          25%  { box-shadow: 0 0 0 2px rgba(79, 70, 229, 0.9), 0 0 18px 4px rgba(79, 70, 229, 0.7); }
          50%  { box-shadow: 0 0 0 2px rgba(217, 70, 239, 0.9), 0 0 18px 4px rgba(217, 70, 239, 0.7); }
          75%  { box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.9), 0 0 18px 4px rgba(59, 130, 246, 0.7); }
          100% { box-shadow: 0 0 0 2px rgba(139, 92, 246, 0.9), 0 0 18px 4px rgba(139, 92, 246, 0.7); }
        }
        .rgb-border-active {
          animation: rgbBorderPulse 1.4s ease-in-out;
        }
      `}</style>
    </main>
  );
}

export default function AuthScreen(props: AuthScreenProps) {
  return <AuthForm {...props} />;
}
