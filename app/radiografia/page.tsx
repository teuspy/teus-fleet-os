"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useUserRole } from "@/lib/supabase/useUserRole";
import { useRouter } from "next/navigation";
import {
  Truck, Loader2, Calendar, FileText, Wrench, DollarSign,
  Fuel, AlertCircle, Clipboard, MapPin, TrendingUp, ShieldCheck,
  Activity, Package, Plus, X, Edit2, Archive, CircleDot,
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
  configuracion: string | null;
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

type Componente = {
  id: string;
  vehiculo_id: string;
  tipo: "cubierta" | "bateria" | "accesorio";
  posicion: string | null;
  nombre: string | null;
  codigo: string | null;
  marca: string | null;
  modelo: string | null;
  medida: string | null;
  fecha_compra: string | null;
  proveedor: string | null;
  fecha_instalacion: string;
  km_instalacion: number;
  fecha_vencimiento: string | null;
  fecha_baja: string | null;
  motivo_baja: string | null;
  observaciones: string | null;
  creado_at: string;
};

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

// Layouts de cubiertas por configuración de equipo
type SlotDef = { key: string; label: string };
type ConfigDef = { label: string; grupo: string; cubiertas: SlotDef[] };

const CONFIGURACIONES: Record<string, ConfigDef> = {
  sencillo: {
    label: "Sencillo (4x2)",
    grupo: "Tracto · 6 cubiertas",
    cubiertas: [
      { key: "del_izq",      label: "Delantera izq" },
      { key: "del_der",      label: "Delantera der" },
      { key: "trac_izq_ext", label: "Tracción izq ext" },
      { key: "trac_izq_int", label: "Tracción izq int" },
      { key: "trac_der_int", label: "Tracción der int" },
      { key: "trac_der_ext", label: "Tracción der ext" },
    ],
  },
  trucado: {
    label: "Trucado (6x2 / 8x2)",
    grupo: "Tracto · 10 cubiertas",
    cubiertas: [
      { key: "del_izq",      label: "Delantera izq" },
      { key: "del_der",      label: "Delantera der" },
      { key: "trac_izq_ext", label: "Tracción izq ext" },
      { key: "trac_izq_int", label: "Tracción izq int" },
      { key: "trac_der_int", label: "Tracción der int" },
      { key: "trac_der_ext", label: "Tracción der ext" },
      { key: "truc_izq_ext", label: "Trucado izq ext" },
      { key: "truc_izq_int", label: "Trucado izq int" },
      { key: "truc_der_int", label: "Trucado der int" },
      { key: "truc_der_ext", label: "Trucado der ext" },
    ],
  },
  trukinho: {
    label: "Trukinho",
    grupo: "Tracto · 8 cubiertas",
    cubiertas: [
      { key: "del_izq",      label: "Delantera izq" },
      { key: "del_der",      label: "Delantera der" },
      { key: "dir_izq",      label: "Direccional izq" },
      { key: "dir_der",      label: "Direccional der" },
      { key: "trac_izq_ext", label: "Tracción izq ext" },
      { key: "trac_izq_int", label: "Tracción izq int" },
      { key: "trac_der_int", label: "Tracción der int" },
      { key: "trac_der_ext", label: "Tracción der ext" },
    ],
  },
  semi_normal: {
    label: "Semi normal (3 ejes × 4)",
    grupo: "Semirremolque · 12 cubiertas",
    cubiertas: [
      { key: "eje1_izq_ext", label: "Eje 1 izq ext" },
      { key: "eje1_izq_int", label: "Eje 1 izq int" },
      { key: "eje1_der_int", label: "Eje 1 der int" },
      { key: "eje1_der_ext", label: "Eje 1 der ext" },
      { key: "eje2_izq_ext", label: "Eje 2 izq ext" },
      { key: "eje2_izq_int", label: "Eje 2 izq int" },
      { key: "eje2_der_int", label: "Eje 2 der int" },
      { key: "eje2_der_ext", label: "Eje 2 der ext" },
      { key: "eje3_izq_ext", label: "Eje 3 izq ext" },
      { key: "eje3_izq_int", label: "Eje 3 izq int" },
      { key: "eje3_der_int", label: "Eje 3 der int" },
      { key: "eje3_der_ext", label: "Eje 3 der ext" },
    ],
  },
  semi_europeo: {
    label: "Semi europeo (ruedas 385)",
    grupo: "Semirremolque · 6 cubiertas",
    cubiertas: [
      { key: "eje1_izq", label: "Eje 1 izq" },
      { key: "eje1_der", label: "Eje 1 der" },
      { key: "eje2_izq", label: "Eje 2 izq" },
      { key: "eje2_der", label: "Eje 2 der" },
      { key: "eje3_izq", label: "Eje 3 izq" },
      { key: "eje3_der", label: "Eje 3 der" },
    ],
  },
};

const AUX_SLOTS: SlotDef[] = [
  { key: "aux_1", label: "Auxilio 1" },
  { key: "aux_2", label: "Auxilio 2" },
];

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
  const [componentes, setComponentes] = useState<Componente[]>([]);

  const [loadingVehiculos, setLoadingVehiculos] = useState(true);
  const [loadingData, setLoadingData] = useState(false);

  // Modal de componentes
  const [componenteModal, setComponenteModal] = useState<{
    open: boolean;
    tipo: "cubierta" | "bateria" | "accesorio";
    posicion?: string;
    editing?: Componente | null;
  }>({ open: false, tipo: "cubierta" });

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

  const tipoToCategoria = useMemo(() => {
    const m = new Map<string, string>();
    tiposGasto.forEach(t => { if (t.categoria) m.set(t.nombre, t.categoria); });
    return m;
  }, [tiposGasto]);

  async function recargarComponentes() {
    if (!vehiculoSeleccionado) return;
    const { data } = await supabase
      .from("componentes_equipo")
      .select("*")
      .eq("vehiculo_id", vehiculoSeleccionado)
      .order("creado_at", { ascending: false });
    setComponentes((data as Componente[]) || []);
  }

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
        componentesRes,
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
        supabase
          .from("componentes_equipo")
          .select("*")
          .eq("vehiculo_id", vehiculoSeleccionado)
          .order("creado_at", { ascending: false }),
      ]);

      setChofer(chofRes.data as Chofer | null);
      setGastos((gastosRes.data as unknown as Gasto[]) || []);
      setMantenimientos((mttoRes.data as Mantenimiento[]) || []);
      setHabilitaciones((habRes.data as Habilitacion[]) || []);
      setViajes((viajesRes.data as unknown as Viaje[]) || []);
      setRecargas((recargasRes.data as unknown as Recarga[]) || []);
      setInformes((informesRes.data as Informe[]) || []);
      setComponentes((componentesRes.data as Componente[]) || []);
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

  // Componentes activos (sin fecha_baja)
  const componentesActivos = useMemo(() => componentes.filter(c => !c.fecha_baja), [componentes]);

  // Mapa posicion → componente activo (para cubiertas y auxilios)
  const cubiertasPorSlot = useMemo(() => {
    const m = new Map<string, Componente>();
    componentesActivos.filter(c => c.tipo === "cubierta").forEach(c => {
      if (c.posicion) m.set(c.posicion, c);
    });
    return m;
  }, [componentesActivos]);

  const bateriaActiva = useMemo(() =>
    componentesActivos.find(c => c.tipo === "bateria") || null,
    [componentesActivos]
  );

  const accesoriosActivos = useMemo(() =>
    componentesActivos.filter(c => c.tipo === "accesorio"),
    [componentesActivos]
  );

  function abrirModalComponente(tipo: "cubierta" | "bateria" | "accesorio", posicion?: string, editing?: Componente | null) {
    setComponenteModal({ open: true, tipo, posicion, editing });
  }

  async function darDeBajaComponente(c: Componente) {
    const motivo = prompt(`¿Motivo para dar de baja ${c.tipo === "cubierta" ? "esta cubierta" : c.tipo === "bateria" ? "esta batería" : `el accesorio "${c.nombre}"`}?\n(ej: gastada, rota, vendida, robada)`);
    if (motivo === null) return;
    await supabase.from("componentes_equipo")
      .update({ fecha_baja: new Date().toISOString().slice(0, 10), motivo_baja: motivo || null })
      .eq("id", c.id);
    recargarComponentes();
  }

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

  const configDef = vehiculo?.configuracion ? CONFIGURACIONES[vehiculo.configuracion] : null;

  return (
    <div className="px-8 py-6 pb-16">
      {/* HEADER */}
      <div className="mb-6">
        <h1 className="text-3xl font-black text-teus-text_dark flex items-center gap-3">
          <Activity className="w-8 h-8 text-teus-accent" />
          Radiografía
        </h1>
        <p className="text-sm text-teus-text_muted mt-1">
          Vista completa de un vehículo: gastos, mantenimientos, habilitaciones, viajes, combustible y componentes instalados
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
            Vas a ver todo el historial: gastos, mantenimientos, habilitaciones, viajes, combustible y componentes.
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
                  {configDef && ` · ${configDef.label}`}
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

          {/* 🧩 COMPONENTES DEL EQUIPO */}
          <SectionCard icon={Package} title="Componentes instalados" color="cyan" count={componentesActivos.length}>
            {!configDef ? (
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-sm text-yellow-900">
                ⚠️ Este vehículo no tiene configuración asignada. Editalo desde <strong>Vehículos</strong> y elegí el layout (sencillo / trucado / trukinho / semi normal / semi europeo) para ver los slots.
              </div>
            ) : (
              <div className="space-y-5">
                {/* Resumen */}
                <div className="text-xs text-teus-text_muted">
                  Layout: <strong className="text-teus-text_dark">{configDef.grupo}</strong> ·
                  Cubiertas registradas: <strong className="text-teus-text_dark">{Array.from(cubiertasPorSlot.keys()).filter(k => configDef.cubiertas.some(s => s.key === k)).length}/{configDef.cubiertas.length}</strong>
                </div>

                {/* GRID DE CUBIERTAS */}
                <div>
                  <div className="text-xs font-bold text-teus-text_muted uppercase tracking-wider mb-2">🛞 Cubiertas</div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {configDef.cubiertas.map(slot => {
                      const c = cubiertasPorSlot.get(slot.key);
                      return (
                        <CubiertaSlot
                          key={slot.key}
                          slot={slot}
                          cubierta={c}
                          kmActual={vehiculo.km_actual}
                          onAgregar={() => abrirModalComponente("cubierta", slot.key)}
                          onEditar={() => abrirModalComponente("cubierta", slot.key, c)}
                          onBaja={() => c && darDeBajaComponente(c)}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* AUXILIOS */}
                <div>
                  <div className="text-xs font-bold text-teus-text_muted uppercase tracking-wider mb-2">🆘 Auxilios (opcionales)</div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {AUX_SLOTS.map(slot => {
                      const c = cubiertasPorSlot.get(slot.key);
                      return (
                        <CubiertaSlot
                          key={slot.key}
                          slot={slot}
                          cubierta={c}
                          kmActual={vehiculo.km_actual}
                          onAgregar={() => abrirModalComponente("cubierta", slot.key)}
                          onEditar={() => abrirModalComponente("cubierta", slot.key, c)}
                          onBaja={() => c && darDeBajaComponente(c)}
                          esAuxilio
                        />
                      );
                    })}
                  </div>
                </div>

                {/* BATERÍA */}
                <div>
                  <div className="text-xs font-bold text-teus-text_muted uppercase tracking-wider mb-2">🔋 Batería</div>
                  {bateriaActiva ? (
                    <div className="bg-white border border-teus-border_light rounded-lg p-4 flex items-center justify-between gap-3">
                      <div>
                        <div className="font-bold text-teus-text_dark">{bateriaActiva.marca} {bateriaActiva.modelo}</div>
                        <div className="text-xs text-teus-text_muted mt-0.5">
                          {bateriaActiva.codigo && `Cód: ${bateriaActiva.codigo} · `}
                          Instalada: {fmtFecha(bateriaActiva.fecha_instalacion)}
                          {bateriaActiva.proveedor && ` · ${bateriaActiva.proveedor}`}
                        </div>
                      </div>
                      <div className="flex gap-1">
                        <button onClick={() => abrirModalComponente("bateria", undefined, bateriaActiva)} className="p-1.5 hover:bg-teus-accent/10 text-teus-accent rounded" title="Editar">
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button onClick={() => darDeBajaComponente(bateriaActiva)} className="p-1.5 hover:bg-teus-danger/10 text-teus-danger rounded" title="Dar de baja">
                          <Archive className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      onClick={() => abrirModalComponente("bateria")}
                      className="w-full border-2 border-dashed border-teus-border_light rounded-lg p-4 text-sm text-teus-text_muted hover:border-teus-accent hover:text-teus-accent transition flex items-center justify-center gap-2"
                    >
                      <Plus className="w-4 h-4" /> Registrar batería
                    </button>
                  )}
                </div>

                {/* ACCESORIOS */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="text-xs font-bold text-teus-text_muted uppercase tracking-wider">📻 Accesorios</div>
                    <button
                      onClick={() => abrirModalComponente("accesorio")}
                      className="text-xs bg-teus-accent hover:bg-teus-accent-2 text-white px-3 py-1 rounded font-bold flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" /> Agregar accesorio
                    </button>
                  </div>
                  {accesoriosActivos.length === 0 ? (
                    <EmptyMessage>Todavía no cargaste accesorios. Agregá radio, matafuego, cono, carpeta de documentos, antena, etc.</EmptyMessage>
                  ) : (
                    <div className="space-y-2">
                      {accesoriosActivos.map(a => {
                        const diasVenc = diasHastaVencimiento(a.fecha_vencimiento);
                        return (
                          <div key={a.id} className="bg-white border border-teus-border_light rounded-lg p-3 flex items-center justify-between gap-3">
                            <div className="flex-1">
                              <div className="font-bold text-teus-text_dark">{a.nombre}</div>
                              <div className="text-xs text-teus-text_muted mt-0.5">
                                {a.fecha_compra && `Compra: ${fmtFecha(a.fecha_compra)}`}
                                {a.proveedor && ` · ${a.proveedor}`}
                                {a.observaciones && ` · ${a.observaciones}`}
                              </div>
                              {a.fecha_vencimiento && (
                                <div className={`text-xs font-bold mt-1 ${diasVenc < 0 ? "text-red-600" : diasVenc < 30 ? "text-orange-600" : "text-teus-text_muted"}`}>
                                  Vence: {fmtFecha(a.fecha_vencimiento)} {diasVenc < 0 ? `(vencido hace ${Math.abs(diasVenc)}d)` : `(en ${diasVenc}d)`}
                                </div>
                              )}
                            </div>
                            <div className="flex gap-1">
                              <button onClick={() => abrirModalComponente("accesorio", undefined, a)} className="p-1.5 hover:bg-teus-accent/10 text-teus-accent rounded" title="Editar">
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button onClick={() => darDeBajaComponente(a)} className="p-1.5 hover:bg-teus-danger/10 text-teus-danger rounded" title="Dar de baja">
                                <Archive className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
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

          {/* 🚚 VIAJES */}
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

      {/* MODAL de componentes */}
      {componenteModal.open && vehiculo && (
        <ComponenteModal
          vehiculo={vehiculo}
          tipo={componenteModal.tipo}
          posicion={componenteModal.posicion}
          editing={componenteModal.editing || null}
          onClose={() => setComponenteModal({ open: false, tipo: "cubierta" })}
          onSaved={() => {
            setComponenteModal({ open: false, tipo: "cubierta" });
            recargarComponentes();
          }}
        />
      )}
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
  color: "emerald" | "blue" | "red" | "purple" | "amber" | "green" | "cyan";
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
    cyan: "text-cyan-600",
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

function CubiertaSlot({ slot, cubierta, kmActual, onAgregar, onEditar, onBaja, esAuxilio }: {
  slot: SlotDef;
  cubierta?: Componente;
  kmActual: number | null;
  onAgregar: () => void;
  onEditar: () => void;
  onBaja: () => void;
  esAuxilio?: boolean;
}) {
  if (!cubierta) {
    return (
      <button
        onClick={onAgregar}
        className={`border-2 border-dashed rounded-lg p-3 text-left hover:border-teus-accent transition group ${esAuxilio ? "border-teus-border_light bg-teus-hover_light/30" : "border-teus-border_light"}`}
      >
        <div className="text-[10px] uppercase tracking-wider text-teus-text_muted font-bold">{slot.label}</div>
        <div className="text-xs text-teus-text_soft italic mt-1 group-hover:text-teus-accent">+ Agregar</div>
      </button>
    );
  }
  const kmUso = kmActual && cubierta.km_instalacion != null
    ? Math.max(0, kmActual - cubierta.km_instalacion)
    : null;
  return (
    <div className="bg-white border border-teus-border_light rounded-lg p-3 relative group hover:border-teus-accent transition">
      <div className="text-[10px] uppercase tracking-wider text-teus-text_muted font-bold">{slot.label}</div>
      {cubierta.codigo && (
        <div className="text-sm font-black text-teus-text_dark font-mono mt-1 truncate" title={cubierta.codigo}>
          {cubierta.codigo}
        </div>
      )}
      <div className="text-[11px] text-teus-text_muted truncate">
        {[cubierta.marca, cubierta.medida].filter(Boolean).join(" · ") || "—"}
      </div>
      <div className="text-[10px] text-teus-text_soft mt-1">
        Instalada {fmtFechaCorta(cubierta.fecha_instalacion)}
        {kmUso !== null && ` · ${kmUso.toLocaleString("es-PY")} km uso`}
      </div>
      <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition flex gap-0.5">
        <button onClick={onEditar} className="p-1 hover:bg-teus-accent/10 text-teus-accent rounded" title="Editar">
          <Edit2 className="w-3 h-3" />
        </button>
        <button onClick={onBaja} className="p-1 hover:bg-teus-danger/10 text-teus-danger rounded" title="Dar de baja / cambiar">
          <Archive className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}

// ============================================================
// MODAL DE COMPONENTES
// ============================================================

function ComponenteModal({ vehiculo, tipo, posicion, editing, onClose, onSaved }: {
  vehiculo: Vehiculo;
  tipo: "cubierta" | "bateria" | "accesorio";
  posicion?: string;
  editing: Componente | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const supabase = createClient();
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [form, setForm] = useState({
    nombre: editing?.nombre || "",
    codigo: editing?.codigo || "",
    marca: editing?.marca || "",
    modelo: editing?.modelo || "",
    medida: editing?.medida || (tipo === "cubierta" ? (vehiculo.configuracion === "semi_europeo" ? "385" : "295/80") : ""),
    fecha_compra: editing?.fecha_compra || "",
    proveedor: editing?.proveedor || "",
    fecha_instalacion: editing?.fecha_instalacion || new Date().toISOString().slice(0, 10),
    km_instalacion: editing?.km_instalacion?.toString() || vehiculo.km_actual?.toString() || "0",
    fecha_vencimiento: editing?.fecha_vencimiento || "",
    observaciones: editing?.observaciones || "",
  });

  const titulo = editing
    ? `Editar ${tipo}`
    : tipo === "cubierta"
    ? `Nueva cubierta${posicion ? ` — ${posicion}` : ""}`
    : tipo === "bateria"
    ? "Nueva batería"
    : "Nuevo accesorio";

  const inputCls = "w-full mt-1 px-3 py-2 border border-teus-border_light rounded-lg text-sm focus:border-teus-accent outline-none";
  const labelCls = "text-xs font-semibold text-teus-text_muted uppercase";

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErr(null);

    const payload: any = {
      vehiculo_id: vehiculo.id,
      tipo,
      posicion: tipo === "cubierta" ? posicion : null,
      nombre: form.nombre.trim() || null,
      codigo: form.codigo.trim() || null,
      marca: form.marca.trim() || null,
      modelo: form.modelo.trim() || null,
      medida: form.medida.trim() || null,
      fecha_compra: form.fecha_compra || null,
      proveedor: form.proveedor.trim() || null,
      fecha_instalacion: form.fecha_instalacion,
      km_instalacion: parseInt(form.km_instalacion) || 0,
      fecha_vencimiento: form.fecha_vencimiento || null,
      observaciones: form.observaciones.trim() || null,
    };

    // Validación básica
    if (tipo === "accesorio" && !form.nombre.trim()) {
      setErr("El accesorio necesita un nombre (ej: radio, matafuego, antena).");
      setSaving(false);
      return;
    }

    let error;
    if (editing) {
      ({ error } = await supabase.from("componentes_equipo").update(payload).eq("id", editing.id));
    } else {
      ({ error } = await supabase.from("componentes_equipo").insert(payload));
    }

    if (error) {
      setErr(error.message);
      setSaving(false);
      return;
    }
    onSaved();
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-teus-border_light sticky top-0 bg-white z-10">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Package className="w-5 h-5 text-cyan-600" />
            {titulo}
          </h2>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded"><X className="w-5 h-5" /></button>
        </div>

        <form onSubmit={save} className="p-6 space-y-3">
          {tipo === "accesorio" && (
            <div>
              <label className={labelCls}>Nombre *</label>
              <input type="text" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                required placeholder="Ej: Radio Pioneer / Matafuego / Antena / Carpeta documentos"
                className={inputCls} />
            </div>
          )}

          {tipo !== "accesorio" && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Código {tipo === "cubierta" && "(de la cubierta)"}</label>
                <input type="text" value={form.codigo} onChange={(e) => setForm({ ...form, codigo: e.target.value })}
                  placeholder={tipo === "cubierta" ? "serial único" : "modelo/código"}
                  className={inputCls + " font-mono"} />
              </div>
              <div>
                <label className={labelCls}>Marca</label>
                <input type="text" value={form.marca} onChange={(e) => setForm({ ...form, marca: e.target.value })}
                  placeholder={tipo === "cubierta" ? "Michelin / Pirelli" : "Moura / Lastra"}
                  className={inputCls} />
              </div>
              {tipo === "cubierta" && (
                <>
                  <div>
                    <label className={labelCls}>Medida</label>
                    <input type="text" value={form.medida} onChange={(e) => setForm({ ...form, medida: e.target.value })}
                      placeholder="295/80 · 385 · 11R22" className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Modelo</label>
                    <input type="text" value={form.modelo} onChange={(e) => setForm({ ...form, modelo: e.target.value })}
                      placeholder="FR88 / X Multiway" className={inputCls} />
                  </div>
                </>
              )}
              {tipo === "bateria" && (
                <div className="col-span-2">
                  <label className={labelCls}>Modelo</label>
                  <input type="text" value={form.modelo} onChange={(e) => setForm({ ...form, modelo: e.target.value })}
                    placeholder="M150BE 150Ah" className={inputCls} />
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Fecha instalación *</label>
              <input required type="date" value={form.fecha_instalacion}
                onChange={(e) => setForm({ ...form, fecha_instalacion: e.target.value })} className={inputCls} />
            </div>
            {tipo === "cubierta" && (
              <div>
                <label className={labelCls}>Km al instalar</label>
                <input type="number" min="0" value={form.km_instalacion}
                  onChange={(e) => setForm({ ...form, km_instalacion: e.target.value })} className={inputCls} />
                <div className="text-[10px] text-teus-text_muted mt-1">Km del camión en el momento de la instalación</div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Fecha de compra</label>
              <input type="date" value={form.fecha_compra}
                onChange={(e) => setForm({ ...form, fecha_compra: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Proveedor</label>
              <input type="text" value={form.proveedor}
                onChange={(e) => setForm({ ...form, proveedor: e.target.value })}
                placeholder="Nombre del comercio" className={inputCls} />
            </div>
          </div>

          {(tipo === "accesorio") && (
            <div>
              <label className={labelCls}>Fecha de vencimiento (opcional)</label>
              <input type="date" value={form.fecha_vencimiento}
                onChange={(e) => setForm({ ...form, fecha_vencimiento: e.target.value })} className={inputCls} />
              <div className="text-[10px] text-teus-text_muted mt-1">Útil para matafuego, carpeta documentos, etc.</div>
            </div>
          )}

          <div>
            <label className={labelCls}>Observaciones</label>
            <textarea rows={2} value={form.observaciones}
              onChange={(e) => setForm({ ...form, observaciones: e.target.value })}
              placeholder={tipo === "cubierta" ? "Ej: venía de SENNA delantera izq con 28.000 km" : "Detalles adicionales"}
              className={inputCls} />
          </div>

          {err && <div className="text-sm text-red-600 bg-red-50 p-2 rounded">{err}</div>}

          <div className="flex justify-end gap-2 pt-3 border-t border-teus-border_light">
            <button type="button" onClick={onClose}
              className="px-4 py-2 border border-teus-border_light rounded-lg text-sm hover:bg-gray-50">Cancelar</button>
            <button type="submit" disabled={saving}
              className="px-4 py-2 bg-teus-accent hover:bg-teus-accent-2 text-white font-semibold rounded-lg text-sm disabled:opacity-50">
              {saving ? "Guardando..." : editing ? "Actualizar" : "Registrar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
