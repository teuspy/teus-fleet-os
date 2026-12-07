"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Building2, Fuel, Tags, MapPin, Atom } from "lucide-react";

export default function NucleoHubPage() {
  const supabase = createClient();
  const [counts, setCounts] = useState({ clientes: 0, proveedores: 0, tiposGasto: 0, rutas: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [cl, pr, tg, rt] = await Promise.all([
        supabase.from("clientes").select("id", { count: "exact", head: true }).eq("activo", true),
        supabase.from("proveedores").select("id", { count: "exact", head: true }).eq("activo", true),
        supabase.from("tipos_gasto").select("id", { count: "exact", head: true }).eq("activo", true),
        supabase.from("rutas").select("id", { count: "exact", head: true }).eq("activa", true),
      ]);
      setCounts({
        clientes: cl.count || 0,
        proveedores: pr.count || 0,
        tiposGasto: tg.count || 0,
        rutas: rt.count || 0,
      });
      setLoading(false);
    })();
  }, []);

  const cards = [
    { href: "/clientes", icon: Building2, title: "Clientes", desc: "Empresas que facturás", indicator: loading ? "..." : `${counts.clientes}` },
    { href: "/proveedores", icon: Fuel, title: "Proveedores", desc: "Estaciones, talleres, repuesteras", indicator: loading ? "..." : `${counts.proveedores}` },
    { href: "/tipos-gasto", icon: Tags, title: "Tipos de Gasto", desc: "Categorías para clasificar gastos", indicator: loading ? "..." : `${counts.tiposGasto}` },
    { href: "/rutas", icon: MapPin, title: "Rutas", desc: "Trayectos preseteados con km", indicator: loading ? "..." : `${counts.rutas}` },
  ];

  return (
    <div className="px-8 py-6 pb-16 max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-black text-teus-text_dark flex items-center gap-3">
          <Atom className="w-8 h-8 text-teus-accent" />
          Núcleo
        </h1>
        <p className="text-sm text-teus-text_muted mt-1">Datos base del sistema: clientes, proveedores, tipos y rutas</p>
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
                <span className="text-xs font-bold px-2.5 py-1 rounded-full border bg-teus-accent/10 text-teus-accent border-teus-accent/30">
                  {card.indicator}
                </span>
              </div>
              <h2 className="text-2xl font-black text-teus-text_dark mb-1">{card.title}</h2>
              <p className="text-sm text-teus-text_muted">{card.desc}</p>
              <div className="mt-5 text-xs font-bold text-teus-accent opacity-0 group-hover:opacity-100 transition">
                Gestionar →
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
