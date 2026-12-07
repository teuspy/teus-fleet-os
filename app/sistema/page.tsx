"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, Database, Settings, Cog } from "lucide-react";

export default function SistemaHubPage() {
  const [ultimoBackup, setUltimoBackup] = useState<string | null>(null);

  useEffect(() => {
    const stored = localStorage.getItem("teus_ultimo_backup");
    if (stored) {
      try {
        const data = JSON.parse(stored);
        setUltimoBackup(`${data.fecha} ${data.hora}`);
      } catch {}
    }
  }, []);

  const cards = [
    { href: "/alertas", icon: Bell, title: "Alertas", desc: "Avisos del sistema" },
    { href: "/backup", icon: Database, title: "Respaldo", desc: "Backup de la base de datos", indicator: ultimoBackup ? `Último: ${ultimoBackup}` : "⚠️ Sin backup", badgeColor: ultimoBackup ? "bg-teus-accent/10 text-teus-accent border-teus-accent/30" : "bg-amber-100 text-amber-800 border-amber-300" },
    { href: "/configuracion", icon: Settings, title: "Configuración", desc: "Ajustes del sistema" },
  ];

  return (
    <div className="px-8 py-6 pb-16">
      <div className="mb-6">
        <h1 className="text-3xl font-black text-teus-text_dark flex items-center gap-3">
          <Cog className="w-8 h-8 text-teus-accent" />
          Sistema
        </h1>
        <p className="text-sm text-teus-text_muted mt-1">Administración del sistema: alertas, respaldos y configuración</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.href}
              href={card.href}
              className="group bg-teus-card_light border border-teus-border_light rounded-2xl p-6 shadow-card hover:shadow-card-hover hover:-translate-y-1 hover:border-teus-accent transition-all"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="w-14 h-14 rounded-xl bg-teus-accent/10 group-hover:bg-teus-accent/20 flex items-center justify-center transition">
                  <Icon className="w-7 h-7 text-teus-accent" />
                </div>
                {card.indicator && (
                  <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full border ${card.badgeColor}`}>
                    {card.indicator}
                  </span>
                )}
              </div>
              <h2 className="text-xl font-black text-teus-text_dark mb-1">{card.title}</h2>
              <p className="text-sm text-teus-text_muted">{card.desc}</p>
              <div className="mt-4 text-xs font-bold text-teus-accent opacity-0 group-hover:opacity-100 transition">
                Entrar →
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
