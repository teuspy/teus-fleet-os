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

  function renderCard(card: typeof cards[number]) {
    const Icon = card.icon;
    return (
      <Link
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
  }

  return (
    <div className="px-8 py-6 pb-16 max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-black text-teus-text_dark flex items-center gap-3">
          <Cog className="w-8 h-8 text-teus-accent" />
          Sistema
        </h1>
        <p className="text-sm text-teus-text_muted mt-1">Administración del sistema: alertas, respaldos y configuración</p>
      </div>

      {/* Fila 1: dos cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        <div key={cards[0].href}>{renderCard(cards[0])}</div>
        <div key={cards[1].href}>{renderCard(cards[1])}</div>
      </div>

      {/* Fila 2: una card centrada (ancho ~50%) */}
      <div className="flex justify-center">
        <div key={cards[2].href} className="w-full md:w-1/2 md:max-w-[calc(50%-12px)]">
          {renderCard(cards[2])}
        </div>
      </div>
    </div>
  );
}
