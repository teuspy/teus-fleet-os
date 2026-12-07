"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useUserRole } from "@/lib/supabase/useUserRole";
import {
  LayoutDashboard,
  FileText,
  DollarSign,
  Fuel,
  ClipboardList,
  LogOut,
  Trophy,
  Truck,
  Atom,
  Wallet,
  Cog,
  Route,
  Shield,
  UserCog,
} from "lucide-react";

type NavItem = {
  href: string;
  label: string;
  icon: any;
  roles?: ("admin" | "coordinador")[];
};

type NavSection = {
  title: string;
  items: NavItem[];
};

const navSections: NavSection[] = [
  {
    title: "Principal",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["admin"] },
      { href: "/viajes", label: "Producción / Viajes", icon: ClipboardList, roles: ["admin", "coordinador"] },
      { href: "/hojas-de-ruta", label: "Hojas de ruta", icon: Route, roles: ["admin", "coordinador"] },
      { href: "/gastos", label: "Gastos de Flota", icon: DollarSign, roles: ["admin", "coordinador"] },
      { href: "/facturas", label: "Facturas y Cobros", icon: FileText, roles: ["admin"] },
      { href: "/recargas-combustible", label: "Recargas Combustible", icon: Fuel, roles: ["admin", "coordinador"] },
    ],
  },
  {
    title: "Secciones",
    items: [
      { href: "/rankings", label: "Rankings", icon: Trophy, roles: ["admin"] },
      { href: "/flota", label: "Flota", icon: Truck, roles: ["admin", "coordinador"] },
      { href: "/nucleo", label: "Núcleo", icon: Atom, roles: ["admin"] },
      { href: "/financiero", label: "Financiero", icon: Wallet, roles: ["admin"] },
      { href: "/sistema", label: "Sistema", icon: Cog, roles: ["admin"] },
    ],
  },
];

export default function Sidebar({ userEmail }: { userEmail: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();
  const { rol, nombre, loading, isAdmin, isCoordinador } = useUserRole();

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  // Filtrar secciones según el rol del usuario
  const seccionesVisibles = navSections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => {
        if (!item.roles) return isAdmin; // Si no tiene roles, solo admin
        if (!rol) return false;
        return item.roles.includes(rol);
      }),
    }))
    .filter((section) => section.items.length > 0);

  const rolBadgeColor = isAdmin
    ? "bg-teus-accent/20 text-teus-accent border-teus-accent/40"
    : "bg-amber-500/20 text-amber-400 border-amber-500/40";

  const rolLabel = isAdmin ? "Administrador" : isCoordinador ? "Coordinador" : "Usuario";

  return (
    <aside className="w-60 h-screen sticky top-0 bg-gradient-to-b from-teus-bg to-teus-bg-2 border-r border-teus-border flex flex-col overflow-hidden">
      {/* Brand */}
      <div className="px-4 pt-5 pb-4 border-b border-teus-border">
        <div className="flex items-center justify-center px-2">
          <Image
            src="/logo-teus-blanco.png"
            alt="TEUS Fleet OS"
            width={140}
            height={50}
            priority
            className="h-auto w-[140px] object-contain"
          />
        </div>
        <div className="text-[9px] text-teus-text-dim tracking-[3px] uppercase text-center mt-2">
          Fleet OS
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-3 px-3">
        {loading ? (
          <div className="px-3 py-6 text-xs text-teus-text-dim text-center">
            Cargando menú...
          </div>
        ) : (
          seccionesVisibles.map((section) => (
            <div key={section.title} className="mb-1">
              <div className="text-[10px] text-teus-text-dim/50 uppercase tracking-[2px] px-3 py-2 mt-2">
                {section.title}
              </div>
              {section.items.map((item) => {
                const active = pathname === item.href || pathname.startsWith(item.href + "/");
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                      active
                        ? "bg-teus-accent/15 text-teus-accent border-l-2 border-teus-accent pl-[10px]"
                        : "text-teus-text-dim hover:bg-teus-card hover:text-white hover:translate-x-0.5"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          ))
        )}
      </nav>

      {/* User */}
      <div className="p-3 border-t border-teus-border">
        <div className="px-3 py-2 mb-2">
          <div className="text-[10px] text-teus-text-dim uppercase tracking-wider">
            Conectado como
          </div>
          <div className="text-sm font-semibold truncate">
            {nombre || userEmail}
          </div>
          {!loading && rol && (
            <div className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border mt-1.5 ${rolBadgeColor}`}>
              {isAdmin ? <Shield className="w-3 h-3" /> : <UserCog className="w-3 h-3" />}
              {rolLabel}
            </div>
          )}
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-teus-text-dim hover:bg-teus-danger/10 hover:text-teus-danger transition"
        >
          <LogOut className="w-4 h-4" />
          Cerrar sesión
        </button>
      </div>
    </aside>
  );
}
