"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useUserRole } from "@/lib/supabase/useUserRole";
import { useRouter } from "next/navigation";
import {
  Truck, Loader2, Calendar, FileText, Wrench, DollarSign,
  Fuel, AlertCircle, Clipboard, MapPin, TrendingUp, ShieldCheck,
  Activity, Package,
} from "lucide-react";

// ============================================================
// TIPOS
// ============================================================

type Vehiculo = {
  id: string;
  nombre_equipo: string;
  alias: string | null;
  chapa: string;
  tipo: string;
  marca: string | null;
  modelo: string | null;
  anio: number | null;
  km_actual: number | null;
};

type Chofer = { id: string; nombre_completo: string; vehiculo_asignado_id: string | null };

type Gasto = {
  id: string;
  fecha: string;
  tipo_gasto: string;
  concepto: string | null;
  monto: number;
  nro_factura: string | null;
  proveedor?: { nombre: string } | null;
};

type Mantenimiento = {
  id: string;
  fecha_realizado: string;
  km_al_momento: number | null;
  tipo: string | null;
  sistema_afectado: string | null;
  tipo_intervencion: string | null;
  taller: string | null;
  monto: number | null;
  costo_repuestos: number | null;
  costo_mano_obra: number | null;
  proximo_km: number | null;
  observaciones: string | null;
  es_repetido: boolean | null;
};

type Habilitacion = {
  id: string;
  tipo: string;
  fecha_emision: string | null;
  fecha_vencimiento: string | null;
  nro_certificado: string | null;
  observacion: string | null;
};

type Viaje = {
  id: string;
  fecha: string;
  origen: string;
  destino: string;
  km_viaje: number | null;
  precio_flete: number;
  utilidad_bruta: number;
  estado: string;
  cliente?: { nombre: string } | null;
};

type Recarga = {
  id: string;
  fecha: string;
  litros: number;
  gs_por_litro: number;
  monto_total: number;
  proveedor?: { nombre: string } | null;
};

type Informe = {
  id: string;
  numero: string;
  fecha_informe: string;
  tipo_equipo: string;
  descripcion: string;
  estado: string;
};

type TipoGasto = { nombre: string; categoria: string | null };

// ============================================================
// CONSTANTES
// ============================================================

const CATEGORIAS: Record<string, { label: string; shortLabel: string; emoji: string; classes: string; bgCard: string }> = {
  consumibles: { label: "Consumibles", shortLabel: "Consumibles", emoji: "🟡", classes: "bg-yellow-100 text-yellow-800 border-yellow-300", bgCard: "bg-yellow-50 border-yellow-200" },
  repuestos_mayores: { label: "Repuestos mayores", shortLabel: "Rep. mayores", emoji: "🔴", classes: "bg-red-100 text-red-800 border-red-300", bgCard: "bg-red-50 border-red-200" },
  mano_obra: { label: "Mano de obra", shortLabel: "Mano obra", emoji: "🔵", classes: "bg-blue-100 text-blue-800 border-blue-300", bgCard: "bg-blue-50 border-blue-200" },
  lubricantes: { label: "Lubricantes", shortLabel: "Lubricantes", emoji: "💧", classes: "bg-cyan-100 text-cyan-800 border-cyan-300", bgCard: "bg-cyan-50 border-cyan-200" },
  cubiertas: { label: "Cubiertas", shortLabel: "Cubiertas", emoji: "🛞", classes: "bg-amber-100 text-amber-800 border-amber-300", bgCard: "bg-amber-50 border-amber-200" },
  administrativo: { label: "Administrativo", shortLabel: "Admin.", emoji: "📄", classes: "bg-gray-100 text-gray-700 border-gray-300", bgCard: "bg-gray-50 border-gray-200" },
};

const CATEGORIAS_ORDEN = ["consumibles", "repuestos_mayores", "mano_obra", "lubricantes", "cubiertas", "administrativo"];

// ============================================================
// HELPERS
// ============================================================

function fmtGs(n: number) { return "Gs. " + Math.round(n || 0).toLocaleString("es-PY"); }
function fmtGsShort(n: number) { return "Gs. " + Math.round(n || 0).toLocaleString("es-PY"); }

function fmtFecha(f: string | null): string {
  if (!f) return "—";
  const [y, m, d] = f.split("T")[0].split("-");
  return `${d}/${m}/${y}`;
}

function fmtFechaCorta(f: string | null): string {
  if (!f) return "—";
  const [y, m, d] = f.split("T")[0].split("-");
  return `${d}/${m}/${y.slice(2)}`;
}

function diasEntre(f1: string | null, f2: string): number {
  if (!f1) return 0;
  const d1 = new Date(f1.split("T")[0]);
  const d2 = new Date(f2.split("T")[0]);
  return Math.round((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24));
}

function diasHastaVencimiento(fechaVenc: string | null): number {
  if (!fechaVenc) return Infinity;
  const hoy = new Date();
  const venc = new Date(fechaVenc.split("T")[0]);
  return Math.round((venc.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24));
}

// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================

export default function RadiografiaPage() {
  const supabase = createClient();
  const router = useRouter();
  const { isAdmin, loading: rolLoading } = useUserRole();

  const [vehiculos, setVehiculos] = useState<Vehiculo[]>([]);
  const [vehiculoSeleccionado, setVehiculoSeleccionado] = useState<string>("");

  const [chofer, setChofer] = useState<Chofer | null>(null);
  const [gastos, setGastos] = useState<Gasto[]>([]);
  const [mantenimientos, setMantenimientos] = useState<Mantenimiento[]>([]);
  const [habilitaciones, setHabilitaciones] = useState<Habilitacion[]>([]);
  const [viajes, setViajes] = useState<Viaje[]>([]);
  const [recargas, setRecargas] = useState<Recarga[]>([]);
  const [informes, setInformes] = useState<Informe[]>([]);
  const [tiposGasto, setTiposGasto] = useState<TipoGasto[]>([]);

  const [loadingVehiculos, setLoadingVehiculos] = useState(true);
  const [loadingData, setLoadingData] = useState(false);

  // Rango temporal: por defecto año en curso
  const now = new Date();
  const [year, setYear] = useState<number>(now.getFullYear());

  // Redirigir si no es admin
  useEffect(() => {
    if (!rolLoading && !isAdmin) {
      router.replace("/hojas-de-ruta");
    }
  }, [rolLoading, isAdmin, router]);

  // Cargar lista de vehículos y tipos de gasto al iniciar
  useEffect(() => {
    (async () => {
      setLoadingVehiculos(true);
      const [vehRes, tgRes] = await Promise.all([
        supabase.from("vehiculos").select("*").eq("activo", true).order("alias"),
        supabase.from("tipos_gasto").select("nombre, categoria").eq("activo", true),
      ]);
      if (vehRes.data) setVehiculos(vehRes.data as Vehiculo[]);
      if (tgRes.data) setTiposGasto(tgRes.data as TipoGasto[]);
      setLoadingVehiculos(false);
    })();
  }, []);

  // Mapa de categoria por nombre de tipo
  const tipoToCategoria = useMemo(() => {
    const m = new Map<string, string>();
    tiposGasto.forEach(t => { if (t.categoria) m.set(t.nombre, t.categoria); });
    return m;
  }, [tiposGasto]);

  // Cargar datos del vehículo seleccionado
  useEffect(() => {
    if (!vehiculoSeleccionado) return;
    (async () => {
      setLoadingData(true);

      const startDate = `${year}-01-01`;
      const endDate = `${year}-12-31`;

      const [
        chofRes,
        gastosRes,
        mttoRes,
        habRes,
        viajesRes,
        recargasRes,
        informesRes,
      ] = await Promise.all([
        supabase
          .from("choferes")
          .select("id, nombre_completo, vehiculo_asignado_id")
          .eq("vehiculo_asignado_id", vehiculoSeleccionado)
          .eq("activo", true)
          .maybeSingle(),
        supabase
          .from("gastos")
          .select("id, fecha, tipo_gasto, concepto, monto, nro_factura, proveedor:proveedor_id(nombre)")
          .eq("vehiculo_id", vehiculoSeleccionado)
          .gte("fecha", startDate)
          .lte("fecha", endDate)
          .order("fecha", { ascending: false }),
        supabase
          .from("mantenimientos")
          .select("*")
          .eq("vehiculo_id", vehiculoSeleccionado)
          .order("fecha_realizado", { ascending: false })
          .limit(15),
        supabase
          .from("habilitaciones")
          .select("*")
          .eq("vehiculo_id", vehiculoSeleccionado)
          .order("fecha_vencimiento", { ascending: true }),
        supabase
          .from("viajes")
          .select("id, fecha, origen, destino, km_viaje, precio_flete, utilidad_bruta, estado, cliente:cliente_id(nombre)")
          .eq("vehiculo_id", vehiculoSeleccionado)
          .gte("fecha", startDate)
          .lte("fecha", endDate)
          .order("fecha", { ascending: false }),
        supabase
          .from("recargas_combustible")
          .select("id, fecha, litros, gs_por_litro, monto_total, proveedor:proveedor_id(nombre)")
          .eq("vehiculo_id", vehiculoSeleccionado)
          .order("fecha", { ascending: false })
          .limit(10),
        supabase
          .from("informes_flota")
          .select("id, numero, fecha_informe, tipo_equipo, descripcion, estado")
          .eq("vehiculo_id", vehiculoSeleccionado)
          .order("fecha_informe", { ascending: false })
          .limit(10),
      ]);

      setChofer(chofRes.data as Chofer | null);
      setGastos((gastosRes.data as unknown as Gasto[]) || []);
      setMantenimientos((mttoRes.data as Mantenimiento[]) || []);
      setHabilitaciones((habRes.data as Habilitacion[]) || []);
      setViajes((viajesRes.data as unknown as Viaje[]) || []);
      setRecargas((recargasRes.data as unknown as Recarga[]) || []);
      setInformes((informesRes.data as Informe[]) || []);
      setLoadingData(false);
    })();
  }, [vehiculoSeleccionado, year]);

  // Vehículo actual
  const vehiculo = useMemo(
    () => vehiculos.find(v => v.id === vehiculoSeleccionado) || null,
    [vehiculos, vehiculoSeleccionado]
  );

  // KPIs del período
  const kpis = useMemo(() => {
    const totalViajes = viajes.length;
    const kmRecorridos = viajes.reduce((s, v) => s + (v.km_viaje || 0), 0);
    const facturacion = viajes.reduce((s, v) => s + (v.precio_flete || 0), 0);
    const gastoTotal = gastos.reduce((s, g) => s + (g.monto || 0), 0);
    const utilidadBruta = viajes.reduce((s, v) => s + (v.utilidad_bruta || 0), 0);
    return { totalViajes, kmRecorridos, facturacion, gastoTotal, utilidadBruta };
  }, [viajes, gastos]);

  // Desglose de gastos por categoría
  const gastosPorCategoria = useMemo(() => {
    const r: Record<string, { monto: number; count: number; gastos: Gasto[] }> = {};
    gastos.forEach(g => {
      const cat = tipoToCategoria.get(g.tipo_gasto) || "administrativo";
      if (!r[cat]) r[cat] = { monto: 0, count: 0, gastos: [] };
      r[cat].monto += g.monto;
      r[cat].count += 1;
      r[cat].gastos.push(g);
    });
    return r;
  }, [gastos, tipoToCategoria]);

  // ============================================================
  if (rolLoading || loadingVehiculos) {
    return (
      <div className="p-12 text-center text-teus-text_muted">
        <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2 text-teus-accent" />
        Cargando...
      </div>
    );
  }
  if (!isAdmin) return null;

  return (
    <div className="px-8 py-6 pb-16">
      {/* HEADER */}
      <div className="mb-6">
        <h1 className="text-3xl font-black text-teus-text_dark flex items-center gap-3">
          <Activity className="w-8 h-8 text-teus-accent" />
          Radiografía
        </h1>
        <p className="text-sm text-teus-text_muted mt-1">
          Vista completa de un vehículo: gastos, mantenimientos, habilitaciones, viajes y combustible
        </p>
      </div>

      {/* SELECTOR + AÑO */}
      <div className="bg-teus-card_light border border-teus-border_light rounded-xl p-4 mb-6 shadow-card flex items-center gap-3 flex-wrap">
        <Truck className="w-5 h-5 text-teus-accent" />
        <label className="text-sm font-bold text-teus-text_dark">Vehículo:</label>
        <select
          value={vehiculoSeleccionado}
          onChange={(e) => setVehiculoSeleccionado(e.target.value)}
          className="bg-white border border-teus-border_light rounded-lg px-4 py-2 text-base text-teus-text_dark font-semibold focus:outline-none focus:border-teus-accent focus:ring-2 focus:ring-teus-accent/20 min-w-[280px]"
        >
          <option value="">— Elegir un vehículo —</option>
          {vehiculos.map(v => (
            <option key={v.id} value={v.id}>
              {v.alias || v.nombre_equipo} · {v.chapa} {v.tipo === "semirremolque" ? "(Semi)" : "(Tracto)"}
            </option>
          ))}
        </select>
        <div className="ml-auto flex items-center gap-2">
          <Calendar className="w-4 h-4 text-teus-text_muted" />
          <span className="text-xs font-bold text-teus-text_muted uppercase">Año:</span>
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="bg-white border border-teus-border_light rounded-lg px-3 py-2 text-sm font-semibold focus:outline-none focus:border-teus-accent"
          >
            {[2025, 2026, 2027].map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </div>

      {/* CONTENIDO */}
      {!vehiculoSeleccionado ? (
        <div className="bg-teus-card_light border border-teus-border_light rounded-xl p-16 text-center">
          <Activity className="w-16 h-16 text-teus-text_soft mx-auto mb-3 opacity-30" />
          <p className="font-bold text-teus-text_dark text-lg">Elegí un vehículo arriba</p>
          <p className="text-sm text-teus-text_muted mt-1">
            Vas a ver todo el historial: gastos, mantenimientos, habilitaciones, viajes y combustible.
          </p>
        </div>
      ) : loadingData ? (
        <div className="p-12 text-center text-teus-text_muted">
          <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2 text-teus-accent" />
          Cargando radiografía...
        </div>
      ) : vehiculo ? (
        <div className="space-y-6">

          {/* 📇 DATOS BÁSICOS */}
          <div className="bg-gradient-to-br from-teus-bg to-teus-bg-2 text-white rounded-xl p-6 shadow-card">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div>
                <div className="text-xs uppercase font-bold tracking-widest text-teus-accent mb-1">
                  {vehiculo.tipo === "tracto" ? "Tractocamión" : "Semirremolque"}
                </div>
                <h2 className="text-3xl font-black">
                  {vehiculo.alias || vehiculo.nombre_equipo}
                </h2>
                <div className="text-lg text-white/70 font-mono mt-1">{vehiculo.chapa}</div>
                {(vehiculo.marca || vehiculo.modelo || vehiculo.anio) && (
                  <div className="text-sm text-white/60 mt-2">
                    {vehiculo.marca} {vehiculo.modelo} {vehiculo.anio && `· ${vehiculo.anio}`}
                  </div>
                )}
              </div>
              <div className="text-right">
                {vehiculo.km_actual && (
                  <div>
                    <div className="text-xs uppercase tracking-widest text-teus-accent font-bold">Km actual</div>
                    <div className="text-2xl font-black">{vehiculo.km_actual.toLocaleString("es-PY")}</div>
                  </div>
                )}
                {chofer && (
                  <div className="mt-3">
                    <div className="text-xs uppercase tracking-widest text-white/60 font-bold">Chofer asignado</div>
                    <div className="text-base font-bold">{chofer.nombre_completo}</div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 📊 KPIs */}
          <div>
            <div className="text-xs font-bold text-teus-text_muted uppercase tracking-wider mb-2">
              📊 Resumen {year}
            </div>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <KpiCard label="Viajes" value={kpis.totalViajes.toString()} icon={Clipboard} />
              <KpiCard label="Km recorridos" value={kpis.kmRecorridos.toLocaleString("es-PY")} icon={MapPin} />
              <KpiCard label="Facturación" value={fmtGsShort(kpis.facturacion)} icon={DollarSign} highlight="positive" />
              <KpiCard label="Gasto total" value={fmtGsShort(kpis.gastoTotal)} icon={TrendingUp} highlight="negative" />
              <KpiCard label="Utilidad bruta" value={fmtGsShort(kpis.utilidadBruta)} icon={DollarSign} highlight="positive" />
            </div>
          </div>

          {/* 🟢 HABILITACIONES */}
          <SectionCard icon={ShieldCheck} title="Habilitaciones" color="emerald" count={habilitaciones.length}>
            {habilitaciones.length === 0 ? (
              <EmptyMessage>No hay habilitaciones cargadas para este vehículo.</EmptyMessage>
            ) : (
              <div className="space-y-2">
                {habilitaciones.map(h => {
                  const dias = diasHastaVencimiento(h.fecha_vencimiento);
                  const estadoClass = dias < 0
                    ? "bg-red-100 text-red-800 border-red-300"
                    : dias < 30
                    ? "bg-orange-100 text-orange-800 border-orange-300"
                    : dias < 60
                    ? "bg-yellow-100 text-yellow-800 border-yellow-300"
                    : "bg-green-100 text-green-800 border-green-300";
                  const estadoLabel = dias < 0
                    ? `Vencida hace ${Math.abs(dias)} días`
                    : dias < 30
                    ? `⚠️ Vence en ${dias} días`
                    : dias < 60
                    ? `Vence en ${dias} días`
                    : `Al día · vence en ${dias} días`;
                  return (
                    <div key={h.id} className="flex items-center justify-between p-3 bg-white rounded-lg border border-teus-border_light gap-3 flex-wrap">
                      <div>
                        <div className="font-bold text-teus-text_dark">{h.tipo}</div>
                        <div className="text-xs text-teus-text_muted mt-0.5">
                          Emisión: {fmtFecha(h.fecha_emision)} · Vencimiento: {fmtFecha(h.fecha_vencimiento)}
                          {h.nro_certificado && ` · Nº ${h.nro_certificado}`}
                        </div>
                      </div>
                      <span className={`text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full border ${estadoClass}`}>
                        {estadoLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </SectionCard>

          {/* 🔧 MANTENIMIENTOS */}
          <SectionCard icon={Wrench} title="Últimos mantenimientos" color="blue" count={mantenimientos.length}>
            {mantenimientos.length === 0 ? (
              <EmptyMessage>Aún no hay mantenimientos registrados para este vehículo.</EmptyMessage>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-[10px] uppercase tracking-wider text-teus-text_muted border-b border-teus-border_light">
                      <th className="px-2 py-2 font-bold">Fecha</th>
                      <th className="px-2 py-2 font-bold">Sistema</th>
                      <th className="px-2 py-2 font-bold">Tipo</th>
                      <th className="px-2 py-2 font-bold">Taller</th>
                      <th className="px-2 py-2 font-bold text-right">Km</th>
                      <th className="px-2 py-2 font-bold text-right">Monto</th>
                      <th className="px-2 py-2 font-bold">Repetido</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mantenimientos.map(m => (
                      <tr key={m.id} className="border-b border-teus-border_light/60">
                        <td className="px-2 py-2 whitespace-nowrap font-semibold">{fmtFechaCorta(m.fecha_realizado)}</td>
                        <td className="px-2 py-2 text-xs">{m.sistema_afectado || "—"}</td>
                        <td className="px-2 py-2 text-xs">{m.tipo_intervencion || m.tipo || "—"}</td>
                        <td className="px-2 py-2 text-xs text-teus-text_muted">{m.taller || "—"}</td>
                        <td className="px-2 py-2 text-right text-xs">{m.km_al_momento?.toLocaleString("es-PY") || "—"}</td>
                        <td className="px-2 py-2 text-right font-bold text-teus-danger whitespace-nowrap">{m.monto ? fmtGsShort(m.monto) : "—"}</td>
                        <td className="px-2 py-2">
                          {m.es_repetido && (
                            <span className="text-[10px] bg-red-100 text-red-800 border border-red-300 px-2 py-0.5 rounded-full font-bold">⚠️ SÍ</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>

          {/* 💰 GASTOS POR CATEGORÍA */}
          <SectionCard icon={DollarSign} title={`Gastos ${year} por categoría`} color="red" count={gastos.length}>
            {gastos.length === 0 ? (
              <EmptyMessage>Sin gastos cargados para {year}.</EmptyMessage>
            ) : (
              <div className="space-y-4">
                {/* Resumen por categoría */}
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2">
                  {CATEGORIAS_ORDEN.map(key => {
                    const data = gastosPorCategoria[key];
                    const cat = CATEGORIAS[key];
                    const monto = data?.monto || 0;
                    const count = data?.count || 0;
                    return (
                      <div key={key} className={`p-3 rounded-lg border ${cat.bgCard} ${monto === 0 ? "opacity-50" : ""}`}>
                        <div className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider border ${cat.classes}`}>
                          {cat.emoji} {cat.shortLabel}
                        </div>
                        <div className="text-base font-black text-teus-text_dark mt-1">{fmtGsShort(monto)}</div>
                        <div className="text-[10px] text-teus-text_soft">{count} gasto{count !== 1 ? "s" : ""}</div>
                      </div>
                    );
                  })}
                </div>

                {/* Lista de gastos agrupada por categoría */}
                {CATEGORIAS_ORDEN.map(key => {
                  const data = gastosPorCategoria[key];
                  if (!data || data.count === 0) return null;
                  const cat = CATEGORIAS[key];
                  return (
                    <div key={key} className={`rounded-lg border ${cat.bgCard} overflow-hidden`}>
                      <div className={`px-3 py-2 text-xs font-bold uppercase tracking-wider border-b ${cat.classes}`}>
                        {cat.emoji} {cat.label} — {data.count} gasto{data.count !== 1 ? "s" : ""} · {fmtGs(data.monto)}
                      </div>
                      <table className="w-full text-xs">
                        <tbody>
                          {data.gastos.slice(0, 10).map(g => (
                            <tr key={g.id} className="border-b border-teus-border_light/60 last:border-0 hover:bg-white/50">
                              <td className="px-3 py-2 w-20 whitespace-nowrap font-semibold">{fmtFechaCorta(g.fecha)}</td>
                              <td className="px-3 py-2 w-40 text-teus-text_muted">{g.tipo_gasto}</td>
                              <td className="px-3 py-2 text-teus-text_dark font-medium">{g.concepto || "—"}</td>
                              <td className="px-3 py-2 text-xs text-teus-text_muted">{g.proveedor?.nombre || "—"}</td>
                              <td className="px-3 py-2 w-28 text-right font-bold text-teus-danger whitespace-nowrap">{fmtGsShort(g.monto)}</td>
                            </tr>
                          ))}
                          {data.gastos.length > 10 && (
                            <tr>
                              <td colSpan={5} className="px-3 py-2 text-[10px] text-center text-teus-text_soft italic">
                                ...y {data.gastos.length - 10} más (ver completo en módulo Gastos)
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  );
                })}
              </div>
            )}
          </SectionCard>

          {/* 📋 INFORMES DE FLOTA */}
          <SectionCard icon={AlertCircle} title="Informes de flota recientes" color="purple" count={informes.length}>
            {informes.length === 0 ? (
              <EmptyMessage>No hay informes de flota para este vehículo.</EmptyMessage>
            ) : (
              <div className="space-y-2">
                {informes.map(i => (
                  <div key={i.id} className="p-3 bg-white rounded-lg border border-teus-border_light">
                    <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
                      <div className="font-bold text-teus-text_dark font-mono text-xs">{i.numero}</div>
                      <div className="text-[10px] text-teus-text_muted">{fmtFechaCorta(i.fecha_informe)} · {i.tipo_equipo}</div>
                      <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                        i.estado === "pendiente" ? "bg-yellow-100 text-yellow-800" :
                        i.estado === "solucionado" ? "bg-green-100 text-green-800" :
                        i.estado === "en_proceso" ? "bg-blue-100 text-blue-800" :
                        "bg-gray-100 text-gray-700"
                      }`}>
                        {i.estado}
                      </span>
                    </div>
                    <div className="text-sm text-teus-text_dark line-clamp-2">{i.descripcion}</div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          {/* ⛽ RECARGAS COMBUSTIBLE */}
          <SectionCard icon={Fuel} title="Últimas recargas de combustible" color="amber" count={recargas.length}>
            {recargas.length === 0 ? (
              <EmptyMessage>No hay recargas registradas para este vehículo.</EmptyMessage>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[10px] uppercase tracking-wider text-teus-text_muted border-b border-teus-border_light">
                    <th className="px-2 py-2 font-bold">Fecha</th>
                    <th className="px-2 py-2 font-bold">Proveedor</th>
                    <th className="px-2 py-2 font-bold text-right">Litros</th>
                    <th className="px-2 py-2 font-bold text-right">Gs/L</th>
                    <th className="px-2 py-2 font-bold text-right">Monto</th>
                  </tr>
                </thead>
                <tbody>
                  {recargas.map(r => (
                    <tr key={r.id} className="border-b border-teus-border_light/60">
                      <td className="px-2 py-2 whitespace-nowrap font-semibold">{fmtFechaCorta(r.fecha)}</td>
                      <td className="px-2 py-2 text-xs">{r.proveedor?.nombre || "—"}</td>
                      <td className="px-2 py-2 text-right font-bold">{r.litros}</td>
                      <td className="px-2 py-2 text-right text-xs">{fmtGs(r.gs_por_litro)}</td>
                      <td className="px-2 py-2 text-right font-bold text-amber-800 whitespace-nowrap">{fmtGsShort(r.monto_total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </SectionCard>

          {/* 🚚 ÚLTIMOS VIAJES */}
          <SectionCard icon={Truck} title={`Viajes ${year}`} color="green" count={viajes.length}>
            {viajes.length === 0 ? (
              <EmptyMessage>Sin viajes para {year}.</EmptyMessage>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-[10px] uppercase tracking-wider text-teus-text_muted border-b border-teus-border_light">
                      <th className="px-2 py-2 font-bold">Fecha</th>
                      <th className="px-2 py-2 font-bold">Cliente</th>
                      <th className="px-2 py-2 font-bold">Ruta</th>
                      <th className="px-2 py-2 font-bold text-right">Km</th>
                      <th className="px-2 py-2 font-bold text-right">Flete</th>
                      <th className="px-2 py-2 font-bold text-right">Utilidad</th>
                      <th className="px-2 py-2 font-bold">Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {viajes.slice(0, 15).map(v => (
                      <tr key={v.id} className="border-b border-teus-border_light/60">
                        <td className="px-2 py-2 whitespace-nowrap font-semibold">{fmtFechaCorta(v.fecha)}</td>
                        <td className="px-2 py-2 text-xs">{v.cliente?.nombre || "—"}</td>
                        <td className="px-2 py-2 text-xs">{v.origen} → {v.destino}</td>
                        <td className="px-2 py-2 text-right text-xs">{v.km_viaje || "—"}</td>
                        <td className="px-2 py-2 text-right font-bold text-teus-text_dark whitespace-nowrap">{fmtGsShort(v.precio_flete)}</td>
                        <td className="px-2 py-2 text-right font-bold text-teus-accent whitespace-nowrap">{fmtGsShort(v.utilidad_bruta)}</td>
                        <td className="px-2 py-2">
                          <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-gray-100 text-gray-700">{v.estado}</span>
                        </td>
                      </tr>
                    ))}
                    {viajes.length > 15 && (
                      <tr>
                        <td colSpan={7} className="px-2 py-2 text-[10px] text-center text-teus-text_soft italic">
                          ...y {viajes.length - 15} viajes más (ver completo en Producción / Viajes)
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>

        </div>
      ) : null}
    </div>
  );
}

// ============================================================
// COMPONENTES AUXILIARES
// ============================================================

function KpiCard({ label, value, icon: Icon, highlight }: { label: string; value: string; icon: any; highlight?: "positive" | "negative" }) {
  const valueColor = highlight === "positive" ? "text-teus-accent" : highlight === "negative" ? "text-teus-danger" : "text-teus-text_dark";
  return (
    <div className="bg-teus-card_light border border-teus-border_light rounded-xl p-3 shadow-card">
      <div className="flex items-center justify-between mb-1">
        <div className="text-[9px] text-teus-text_muted uppercase tracking-[1px] font-bold">{label}</div>
        <Icon className="w-4 h-4 text-teus-accent" />
      </div>
      <div className={`text-lg font-black ${valueColor} tracking-tight`}>{value}</div>
    </div>
  );
}

function SectionCard({ icon: Icon, title, color, count, children }: {
  icon: any;
  title: string;
  color: "emerald" | "blue" | "red" | "purple" | "amber" | "green";
  count?: number;
  children: React.ReactNode;
}) {
  const colorMap: Record<string, string> = {
    emerald: "text-emerald-600",
    blue: "text-blue-600",
    red: "text-red-600",
    purple: "text-purple-600",
    amber: "text-amber-600",
    green: "text-teus-accent",
  };
  return (
    <div className="bg-teus-card_light border border-teus-border_light rounded-xl p-5 shadow-card">
      <div className="flex items-center gap-2 mb-3">
        <Icon className={`w-5 h-5 ${colorMap[color]}`} />
        <h3 className="text-base font-bold text-teus-text_dark">{title}</h3>
        {typeof count === "number" && (
          <span className="text-[10px] font-bold uppercase bg-teus-hover_light text-teus-text_muted px-2 py-0.5 rounded-full">
            {count}
          </span>
        )}
      </div>
      {children}
    </div>
  );
}

function EmptyMessage({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-sm text-teus-text_muted italic text-center py-6">
      {children}
    </div>
  );
}
