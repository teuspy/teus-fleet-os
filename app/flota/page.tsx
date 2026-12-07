"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Truck, Users, Activity, AlertCircle, Wrench, FileText } from "lucide-react";

type Indicators = {
  vehiculosActivos: number;
  choferesActivos: number;
  informesPendientes: number;
  mantenimientosVencidos: number;
  habilitacionesPorVencer: number;
};

export default function FlotaHubPage() {
  const supabase = createClient();
  const [ind, setInd] = useState<Indicators>({
    vehiculosActivos: 0,
    choferesActivos: 0,
    informesPendientes: 0,
    mantenimientosVencidos: 0,
    habilitacionesPorVencer: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const hoy = new Date().toISOString().split("T")[0];
      const en60dias = new Date(Date.now() + 60 * 86400000).toISOString().split("T")[0];

      const [veh, chof, inf, hab] = await Promise.all([
        supabase.from("vehiculos").select("id", { count: "exact", head: true }).eq("activo", true),
        supabase.from("choferes").select("id", { count: "exact", head: true }).eq("activo", true),
        supabase.from("informes_flota").select("id", { count: "exact", head: true }).eq("estado", "pendiente"),
        supabase.from("habilitaciones").select("id", { count: "exact", head: true }).gte("fecha_vencimiento", hoy).lte("fecha_vencimiento", en60dias),
      ]);

      setInd({
        vehiculosActivos: veh.count || 0,
        choferesActivos: chof.count || 0,
        informesPendientes: inf.count || 0,
        mantenimientosVencidos: 0,
        habilitacionesPorVencer: hab.count || 0,
      });
      setLoading(false);
    })();
  }, []);

  const cards = [
    { href: "/vehiculos", icon: Truck, title: "Vehículos", desc: "Tractocamiones y semirremolques", indicator: loading ? "..." : `${ind.vehiculosActivos} activos`, badgeColor: "bg-teus-accent/10 text-teus-accent border-teus-accent/30" },
    { href: "/choferes", icon: Users, title: "Choferes", desc: "Conductores de la flota", indicator: loading ? "..." : `${ind.choferesActivos} activos`, badgeColor: "bg-teus-accent/10 text-teus-accent border-teus-accent/30" },
    { href: "/radiografia", icon: Activity, title: "Radiografía", desc: "Vista 360° de cada vehículo", indicator: null, badgeColor: "" },
    { href: "/informes-flota", icon: AlertCircle, title: "Informes de Flota", desc: "Novedades y reportes de choferes", indicator: loading ? "..." : (ind.informesPendientes > 0 ? `⚠️ ${ind.informesPendientes} pendientes` : "Sin pendientes"), badgeColor: ind.informesPendientes > 0 ? "bg-amber-100 text-amber-800 border-amber-300" : "bg-teus-accent/10 text-teus-accent border-teus-accent/30" },
    { href: "/mantenimientos", icon: Wrench, title: "Mantenimientos", desc: "Control de km y servicios", indicator: null, badgeColor: "" },
    { href: "/habilitaciones", icon: FileText, title: "Habilitaciones", desc: "Permisos y certificados", indicator: loading ? "..." : (ind.habilitacionesPorVencer > 0 ? `⚠️ ${ind.habilitacionesPorVencer} por vencer` : "Al día"), badgeColor: ind.habilitacionesPorVencer > 0 ? "bg-amber-100 text-amber-800 border-amber-300" : "bg-teus-accent/10 text-teus-accent border-teus-accent/30" },
  ];

  return (
    <div className="px-8 py-6 pb-16 max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-black text-teus-text_dark flex items-center gap-3">
          <Truck className="w-8 h-8 text-teus-accent" />
          Flota
        </h1>
        <p className="text-sm text-teus-text_muted mt-1">Gestión de vehículos, choferes y operativa de flota</p>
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
