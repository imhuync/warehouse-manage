import type { LucideIcon } from "lucide-react";

export function StatCard({ label, value, detail, icon: Icon, tone = "emerald" }: { label: string; value: string; detail: string; icon: LucideIcon; tone?: "emerald" | "amber" | "blue" | "rose" }) {
  const tones = { emerald: "bg-emerald-50 text-emerald-700", amber: "bg-amber-50 text-amber-700", blue: "bg-blue-50 text-blue-700", rose: "bg-rose-50 text-rose-700" };
  return <article className="card p-5"><div className="mb-5 flex items-start justify-between"><p className="text-sm font-medium text-slate-500">{label}</p><div className={`grid size-10 place-items-center rounded-xl ${tones[tone]}`}><Icon size={20} /></div></div><p className="text-3xl font-bold tracking-tight text-slate-900">{value}</p><p className="mt-2 text-xs text-slate-500">{detail}</p></article>;
}

