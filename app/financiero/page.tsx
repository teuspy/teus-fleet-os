"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Wallet, Fuel, CheckSquare, DollarSign } from "lucide-react";

export default function FinancieroHubPage() {
  const supabase = createClient();
  const [chequesPorVencer, setChequesPorVencer] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const hoy = new Date().toISOString().split("T")[0];
        const en30dias = new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0];
        const { count } = await supabase
          .from("cheques")
          .select("id", { count: "exact", head: true })
          .eq("estado", "pendiente")
          .gte("fecha_pago", hoy)
          .lte("fecha_pago", en30dias);
        setChequesPorVencer(count || 0);
      } catch {
        setChequesPorVencer(0);
      }
      setLoading(false);
    })();
  }, []);

  const cards = [
    { href: "/reconciliacion-tl", icon: Wallet, title: "Reconciliación TL", desc: "Cierre de cuenta con David" },
    { href: "/combustible", icon: Fuel, title: "Combustible", desc: "Arreglos con estaciones" },
    { href: "/cheques", icon: CheckSquare, title: "Cheques Emitidos", desc: "Cheques pendientes y pagados", indicator: loading ? "..." : (chequesPorVencer && chequesPorVencer > 0 ? `⚠️ ${chequesPorVencer} próximos` : "Al día"), badgeColor: chequesPorVencer && chequesPorVencer > 0 ? "bg-amber-100 text-amber-800 border-amber-300" : "bg-teus-accent/10 text-teus-accent border-teus-accent/30" },
    { href: "/gastos-fijos", icon: DollarSign, title: "Gastos Fijos", desc: "Costos mensuales de estructura" },
  ];

  return (
    <div className="px-8 py-6 pb-16 max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-black text-teus-text_dark flex items-center gap-3">
          <Wallet className="w-8 h-8 text-teus-accent" />
          Financiero
        </h1>
        <p className="text-sm text-teus-text_muted mt-1">Control financiero: reconciliaciones, cheques y gastos fijos</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.href}
              href={card.href}
              className="group bg-teus-card_light border border-teus-border_light rounded-2xl p-8 shadow-card hover:shadow-card-hover hover:-translate-y-1 hover:border-teus-accent transition-all"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="w-16 h-16 rounded-xl bg-teus-accent/10 group-hover:bg-teus-accent/20 flex items-center justify-center transition">
                  <Icon className="w-8 h-8 text-teus-accent" />
                </div>
                {card.indicator && (
                  <span className={`text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border ${card.badgeColor}`}>
                    {card.indicator}
                  </span>
                )}
              </div>
              <h2 className="text-2xl font-black text-teus-text_dark mb-1">{card.title}</h2>
              <p className="text-sm text-teus-text_muted">{card.desc}</p>
              <div className="mt-5 text-xs font-bold text-teus-accent opacity-0 group-hover:opacity-100 transition">
                Entrar →
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
