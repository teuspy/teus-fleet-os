"use client";

import Link from "next/link";
import { Trophy, Medal, Award, BarChart3 } from "lucide-react";

export default function RankingsHubPage() {
  const cards = [
    { href: "/rankings/equipos", icon: Trophy, title: "Ranking Equipos", desc: "Qué camión genera más plata este mes" },
    { href: "/rankings/choferes", icon: Medal, title: "Ranking Choferes", desc: "Qué chofer rinde más" },
    { href: "/rankings/clientes", icon: Award, title: "Ranking Clientes", desc: "Qué clientes te facturan más" },
    { href: "/rankings/gastos", icon: BarChart3, title: "Ranking Gastos", desc: "Dónde se va tu plata" },
  ];

  return (
    <div className="px-8 py-6 pb-16 max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-black text-teus-text_dark flex items-center gap-3">
          <Trophy className="w-8 h-8 text-teus-accent" />
          Rankings
        </h1>
        <p className="text-sm text-teus-text_muted mt-1">Análisis de desempeño: equipos, choferes, clientes y gastos</p>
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
              <div className="w-16 h-16 rounded-xl bg-teus-accent/10 group-hover:bg-teus-accent/20 flex items-center justify-center transition mb-5">
                <Icon className="w-8 h-8 text-teus-accent" />
              </div>
              <h2 className="text-2xl font-black text-teus-text_dark mb-1">{card.title}</h2>
              <p className="text-sm text-teus-text_muted">{card.desc}</p>
              <div className="mt-5 text-xs font-bold text-teus-accent opacity-0 group-hover:opacity-100 transition">
                Ver ranking →
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
