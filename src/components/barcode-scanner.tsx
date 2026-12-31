"use client";

import { BrowserMultiFormatReader } from "@zxing/browser";
import { Camera, CameraOff, Keyboard, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

export function BarcodeScanner({ onDetected }: { onDetected: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const controls = useRef<{ stop(): void } | null>(null);
  const last = useRef({ code: "", at: 0 });
  const [running, setRunning] = useState(false);
  const [manual, setManual] = useState("");
  const [error, setError] = useState("");
  const stop = useCallback(() => { controls.current?.stop(); controls.current = null; setRunning(false); }, []);
  const emit = useCallback((code: string) => { const clean = code.trim(); const now = Date.now(); if (!clean || (last.current.code === clean && now - last.current.at < 1500)) return; last.current = { code: clean, at: now }; navigator.vibrate?.(100); onDetected(clean); }, [onDetected]);
  const start = useCallback(async () => { stop(); setError(""); try { const reader = new BrowserMultiFormatReader(); const result = await reader.decodeFromConstraints({ video: { facingMode: { ideal: "environment" } }, audio: false }, video.current!, (value) => value && emit(value.getText())); controls.current = result; setRunning(true); } catch { setError("Không truy cập được camera. Hãy cấp quyền, dùng HTTPS hoặc nhập mã thủ công."); } }, [emit, stop]);
  useEffect(() => () => stop(), [stop]);
  return <div className="overflow-hidden rounded-2xl bg-slate-950"><div className="relative aspect-[4/3] bg-slate-900"><video ref={video} muted playsInline className="h-full w-full object-cover" /><div className="pointer-events-none absolute inset-[18%] rounded-2xl border-2 border-emerald-400 shadow-[0_0_0_999px_rgba(0,0,0,.28)]" />{!running && <div className="absolute inset-0 grid place-items-center text-center text-white"><div><CameraOff className="mx-auto mb-3 opacity-60" size={38} /><p className="text-sm text-white/70">Camera đang tắt</p></div></div>}</div><div className="space-y-3 bg-white p-4">{error && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{error}</p>}<div className="flex gap-2"><button type="button" className="btn-primary flex-1" onClick={running ? stop : start}>{running ? <><CameraOff size={18} />Dừng camera</> : <><Camera size={18} />Bật camera</>}</button>{running && <button type="button" onClick={start} className="btn-secondary" aria-label="Khởi động lại"><RotateCcw size={18} /></button>}</div><form onSubmit={(e) => { e.preventDefault(); emit(manual); setManual(""); }} className="flex gap-2"><label className="relative flex-1"><Keyboard className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={17} /><input value={manual} onChange={(e) => setManual(e.target.value)} className="field pl-10" placeholder="Nhập mã thủ công" /></label><button className="btn-secondary">Tra cứu</button></form></div></div>;
}
