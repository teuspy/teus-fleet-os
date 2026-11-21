"use client";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useUserRole } from "@/lib/supabase/useUserRole";
import {
  Plus, Edit2, Trash2, X, ClipboardList, Search, Loader2,
  Calendar, TrendingUp, DollarSign, Truck, MapPin, UserCog, FileText,
} from "lucide-react";
type Vehiculo = { id: string; nombre_equipo: string; tipo: string; chapa: string };
type Chofer = { id: string; nombre_completo: string; vehiculo_asignado_id?: string | null };
type Cliente = { id: string; nombre: string; credito_dias: number };
type Ruta = { id: string; origen: string; destino: string; km_ida: number; km_vuelta: number; km_total: number };
type Proveedor = { id: string; nombre: string; gs_por_litro: number | null };
type UsuarioPerfil = { id: string; nombre_completo: string | null; rol: string };

type HojaRutaPrefill = {
  id: string;
  numero: string;
  cliente_id: string | null;
  chofer_id: string | null;
  vehiculo_id: string | null;
  nro_contenedor: string | null;
  retiro_fecha: string | null;
  estacion_combustible_id: string | null;
  estacion_combustible?: { nombre: string } | null;
  viaje_id: string | null;
};

type Viaje = {
  id: string;
  fecha: string;
  vehiculo_id: string | null;
  chofer_id: string | null;
  cliente_id: string | null;
  ruta_id: string | null;
  nro_contenedor: string | null;
  origen: string;
  destino: string;
  km_viaje: number | null;
  proveedor_combustible_id: string | null;
  litros: number;
  gs_por_litro: number;
  costo_combustible: number;
  viatico: number;
  precio_flete: number;
  otros_costos: number;
  utilidad_bruta: number;
  estado: "pendiente" | "facturado" | "cobrado" | "cancelado";
  observacion: string | null;
  vehiculo_externo_id: string | null;
  chofer_externo_nombre: string | null;
  precio_pagado_al_externo: number;
  comision_recibida: number;
  insumos_estacion_monto: number;
  insumos_estacion_detalle: string | null;
  ingresos_extras_monto: number;
  ingresos_extras_detalle: string | null;
  tipo_ingreso_extra: string | null;
  dias_detenido_cliente: number;
  cliente_final_id: string | null;
  tarifa_bruta_cliente_final: number;
  comision_externa: number;
  factura_id: string | null;
  hoja_ruta_id: string | null;
  creado_por: string | null;
  modificado_por: string | null;
  modificado_at: string | null;
  factura?: { nro_factura: string } | null;
  vehiculo?: Vehiculo | null;
  chofer?: Chofer | null;
  cliente?: Cliente | null;
  cliente_final?: { nombre: string } | null;
  hoja?: { id: string; numero: string } | null;
};
const MESES_ES = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
function fmtGs(n: number) {
 return "Gs. " + Math.round(n || 0).toLocaleString("es-PY");
}
function fmtGsShort(n: number) {
 return "Gs. " + Math.round(n || 0).toLocaleString("es-PY");
}
const ESTADOS: Record<string, { label: string; classes: string }> = {
  pendiente: { label: "Pendiente", classes: "bg-teus-warn-light text-teus-warn" },
  facturado: { label: "Facturado", classes: "bg-blue-50 text-blue-700" },
  cobrado: { label: "Cobrado", classes: "bg-teus-success-light text-teus-success" },
  cancelado: { label: "Cancelado", classes: "bg-teus-danger-light text-teus-danger" },
};
// Mapeo de aliados externos (lo que se guarda en vehiculo_externo_id → cómo se muestra)
const ALIADOS: Record<string, { label: string; classes: string }> = {
  TL: { label: "🤝 DAVID", classes: "bg-orange-100 text-orange-800 border border-orange-300" },
  ELVIO: { label: "🤝 ELVIO", classes: "bg-amber-100 text-amber-800 border border-amber-300" },
};
const TIPOS_INGRESO_EXTRA = [
  { valor: "estadia", label: "🕐 Estadía" },
  { valor: "reintegro", label: "🛣️ Reintegro peaje" },
  { valor: "otro", label: "➕ Otro adicional" },
];
export default function ViajesPage() {
  const supabase = createClient();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { isAdmin, isCoordinador, loading: loadingRol } = useUserRole();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [viajes, setViajes] = useState<Viaje[]>([]);
  const [vehiculos, setVehiculos] = useState<Vehiculo[]>([]);
  const [choferes, setChoferes] = useState<Chofer[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [rutas, setRutas] = useState<Ruta[]>([]);
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [perfiles, setPerfiles] = useState<Map<string, UsuarioPerfil>>(new Map());
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Viaje | null>(null);
  const [prefillHoja, setPrefillHoja] = useState<HojaRutaPrefill | null>(null);
  const [search, setSearch] = useState("");
  const [filterEquipo, setFilterEquipo] = useState<string>("");
  const [filterEstado, setFilterEstado] = useState<string>("");
  async function loadData() {
    setLoading(true);
    const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
    const endDate = new Date(year, month, 0).toISOString().split("T")[0];
    const [
      { data: viajesData },
      { data: vehData },
      { data: chofData },
      { data: cliData },
      { data: rutData },
      { data: provData },
      { data: perfData },
    ] = await Promise.all([
      supabase
        .from("viajes")
        .select("*, vehiculo:vehiculo_id(id, nombre_equipo, tipo, chapa), chofer:chofer_id(id, nombre_completo), cliente:cliente_id(id, nombre, credito_dias), factura:factura_id(nro_factura), cliente_final:cliente_final_id(nombre), hoja:hoja_ruta_id(id, numero)")
        .gte("fecha", startDate)
        .lte("fecha", endDate)
        .order("fecha", { ascending: false }),
      supabase.from("vehiculos").select("id, nombre_equipo, tipo, chapa").eq("activo", true).eq("tipo", "tracto").order("nombre_equipo"),
      supabase.from("choferes").select("id, nombre_completo, vehiculo_asignado_id").eq("activo", true).order("nombre_completo"),
      supabase.from("clientes").select("id, nombre, credito_dias").eq("activo", true).order("nombre"),
      supabase.from("rutas").select("*").eq("activa", true).order("origen"),
      supabase.from("proveedores").select("id, nombre, gs_por_litro").eq("tipo", "combustible").eq("activo", true).order("nombre"),
      supabase.from("usuarios_perfil").select("id, nombre_completo, rol"),
    ]);
    if (viajesData) setViajes(viajesData as Viaje[]);
    if (vehData) setVehiculos(vehData as Vehiculo[]);
    if (chofData) setChoferes(chofData as Chofer[]);
    if (cliData) setClientes(cliData as Cliente[]);
    if (rutData) setRutas(rutData as Ruta[]);
    if (provData) setProveedores(provData as Proveedor[]);
    if (perfData) {
      const m = new Map<string, UsuarioPerfil>();
      perfData.forEach((p: any) => m.set(p.id, p));
      setPerfiles(m);
    }
    setLoading(false);
  }
  useEffect(() => { loadData(); }, [year, month]);

  // Manejo de parámetros URL
  // ?new=1          → abrir modal vacío
  // ?from_hoja=xxx  → convertir hoja de ruta en viaje (abre modal pre-llenado)
  // ?viaje_id=xxx   → abrir modal para editar un viaje específico
  useEffect(() => {
    const newParam = searchParams.get("new");
    const fromHoja = searchParams.get("from_hoja");
    const viajeIdParam = searchParams.get("viaje_id");

    if (newParam === "1") {
      setEditing(null);
      setPrefillHoja(null);
      setShowModal(true);
      router.replace("/viajes");
      return;
    }

    if (fromHoja) {
      (async () => {
        const { data: hoja } = await supabase
          .from("hojas_de_ruta")
          .select("id, numero, cliente_id, chofer_id, vehiculo_id, nro_contenedor, retiro_fecha, estacion_combustible_id, viaje_id, estacion_combustible:estacion_combustible_id(nombre)")
          .eq("id", fromHoja)
          .single();
        if (hoja) {
          if (hoja.viaje_id) {
            // Ya fue convertida — abrir el viaje existente
            const { data: viajeExistente } = await supabase
              .from("viajes")
              .select("*, vehiculo:vehiculo_id(id, nombre_equipo, tipo, chapa), chofer:chofer_id(id, nombre_completo), cliente:cliente_id(id, nombre, credito_dias), factura:factura_id(nro_factura), cliente_final:cliente_final_id(nombre), hoja:hoja_ruta_id(id, numero)")
              .eq("id", hoja.viaje_id)
              .single();
            if (viajeExistente) {
              setEditing(viajeExistente as Viaje);
              setPrefillHoja(null);
              setShowModal(true);
            } else {
              alert("La hoja ya está convertida, pero no encontré el viaje. Puede estar en otro mes.");
            }
          } else {
            // Nueva conversión — abrir modal pre-llenado
            setEditing(null);
            setPrefillHoja(hoja as unknown as HojaRutaPrefill);
            setShowModal(true);
          }
        }
        router.replace("/viajes");
      })();
      return;
    }

    if (viajeIdParam) {
      (async () => {
        const { data: viaje } = await supabase
          .from("viajes")
          .select("*, vehiculo:vehiculo_id(id, nombre_equipo, tipo, chapa), chofer:chofer_id(id, nombre_completo), cliente:cliente_id(id, nombre, credito_dias), factura:factura_id(nro_factura), cliente_final:cliente_final_id(nombre), hoja:hoja_ruta_id(id, numero)")
          .eq("id", viajeIdParam)
          .single();
        if (viaje) {
          setEditing(viaje as Viaje);
          setPrefillHoja(null);
          setShowModal(true);
        }
        router.replace("/viajes");
      })();
    }
  }, [searchParams, router, supabase]);

  const filtered = useMemo(() => viajes.filter(v => {
    if (filterEquipo) {
      // Si es un aliado externo (empieza con "ext_")
      if (filterEquipo.startsWith("ext_")) {
        const aliadoId = filterEquipo.substring(4); // "TL" o "ELVIO"
        if (v.vehiculo_externo_id !== aliadoId) return false;
      } else {
        // Es un equipo propio
        if (v.vehiculo_id !== filterEquipo) return false;
      }
    }
    if (filterEstado && v.estado !== filterEstado) return false;
    if (search) {
      const q = search.toLowerCase();
      const searchStr = `${v.vehiculo?.nombre_equipo || ""} ${v.chofer?.nombre_completo || ""} ${v.chofer_externo_nombre || ""} ${v.cliente?.nombre || ""} ${v.cliente_final?.nombre || ""} ${v.nro_contenedor || ""} ${v.factura?.nro_factura || ""} ${v.hoja?.numero || ""} ${v.origen} ${v.destino}`.toLowerCase();
      if (!searchStr.includes(q)) return false;
    }
    return true;
  }), [viajes, filterEquipo, filterEstado, search]);
  const totales = useMemo(() => {
    const totalViajes = filtered.length;
    const facturacion = filtered.reduce((s, v) => s + (v.precio_flete || 0) + (v.ingresos_extras_monto || 0), 0);
    const utilidadBruta = filtered.reduce((s, v) => s + (v.utilidad_bruta || 0), 0);
    const kmTotal = filtered.reduce((s, v) => s + (v.km_viaje || 0), 0);
    return { totalViajes, facturacion, utilidadBruta, kmTotal };
  }, [filtered]);
  async function deleteViaje(v: Viaje) {
    if (!isAdmin) {
      alert("Solo el administrador puede eliminar viajes.");
      return;
    }
    if (v.factura_id) {
      alert(`Este viaje está vinculado a la factura ${v.factura?.nro_factura || ""}. Desvinculalo primero desde la factura.`);
      return;
    }
    if (!confirm(`¿Eliminar el viaje del ${v.fecha}?\n(${v.origen} → ${v.destino}, ${v.vehiculo?.nombre_equipo})\n\nEsta acción no se puede deshacer.`)) return;
    // Si tenía hoja vinculada, desvincular primero para que la hoja quede como "sin viaje"
    if (v.hoja_ruta_id) {
      await supabase.from("hojas_de_ruta").update({ viaje_id: null }).eq("id", v.hoja_ruta_id);
    }
    await supabase.from("viajes").delete().eq("id", v.id);
    loadData();
  }
  function perfilDe(id: string | null): UsuarioPerfil | null {
    if (!id) return null;
    return perfiles.get(id) || null;
  }
  function ChipCoordinador({ perfil, tipo }: { perfil: UsuarioPerfil; tipo: "creado" | "modificado" }) {
    const icono = tipo === "creado" ? "✨" : "✎";
    const label = tipo === "creado" ? "Creado por" : "Modif. por";
    const bg = tipo === "creado" ? "bg-amber-100 text-amber-800 border-amber-300" : "bg-purple-100 text-purple-800 border-purple-300";
    return (
      <span
        title={`${label} ${perfil.nombre_completo || "Usuario"}`}
        className={`inline-flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${bg} ml-1`}
      >
        {icono} {perfil.nombre_completo || "Coord."}
      </span>
    );
  }
  return (
    <div className="px-8 py-6 pb-16">
      <div className="flex items-center justify-between mb-6 animate-fade-in">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-teus-text_dark flex items-center gap-3">
            <ClipboardList className="w-8 h-8 text-teus-accent" />
            Producción / Viajes
          </h1>
          <p className="text-sm text-teus-text_muted mt-1">
            {isCoordinador
              ? "Registro de viajes · El precio y la utilidad los completa el administrador"
              : "Registro de fletes y utilidad por viaje"}
          </p>
        </div>
        <button
          onClick={() => { setEditing(null); setPrefillHoja(null); setShowModal(true); }}
          className="bg-teus-accent hover:bg-teus-accent-2 text-white font-bold px-5 py-2.5 rounded-lg shadow-accent-glow transition-all hover:-translate-y-0.5 text-sm flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Nuevo Viaje
        </button>
      </div>
      <div className="bg-teus-card_light border border-teus-border_light rounded-xl p-4 mb-4 flex flex-wrap items-center gap-3 shadow-card">
        <div className="flex items-center gap-2 text-teus-text_muted text-sm font-bold">
          <Calendar className="w-4 h-4" />
          Período:
        </div>
        <select value={month} onChange={(e) => setMonth(+e.target.value)} className="bg-white border border-teus-border_light rounded-lg px-3 py-2 text-sm text-teus-text_dark focus:outline-none focus:border-teus-accent focus:ring-2 focus:ring-teus-accent/20 font-semibold">
          {MESES_ES.map((m, i) => <option key={i} value={i+1}>{m}</option>)}
        </select>
        <select value={year} onChange={(e) => setYear(+e.target.value)} className="bg-white border border-teus-border_light rounded-lg px-3 py-2 text-sm text-teus-text_dark focus:outline-none focus:border-teus-accent focus:ring-2 focus:ring-teus-accent/20 font-semibold">
          {[2024,2025,2026,2027].map(y => <option key={y} value={y}>{y}</option>)}
        </select>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-teus-text_soft" />
            <input type="text" placeholder="Buscar..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-56 bg-white border border-teus-border_light rounded-lg px-9 py-2 text-sm text-teus-text_dark placeholder-teus-text_soft focus:outline-none focus:border-teus-accent focus:ring-2 focus:ring-teus-accent/20" />
          </div>
          <select value={filterEquipo} onChange={(e) => setFilterEquipo(e.target.value)} className="bg-white border border-teus-border_light rounded-lg px-3 py-2 text-sm text-teus-text_dark focus:outline-none focus:border-teus-accent focus:ring-2 focus:ring-teus-accent/20">
            <option value="">Todos los equipos</option>
            {vehiculos.map(v => <option key={v.id} value={v.id}>{v.nombre_equipo}</option>)}
            <option value="ext_TL">🤝 David (TL)</option>
            <option value="ext_ELVIO">🤝 Elvio</option>
          </select>
          <select value={filterEstado} onChange={(e) => setFilterEstado(e.target.value)} className="bg-white border border-teus-border_light rounded-lg px-3 py-2 text-sm text-teus-text_dark focus:outline-none focus:border-teus-accent focus:ring-2 focus:ring-teus-accent/20">
            <option value="">Todos los estados</option>
            <option value="pendiente">Pendiente</option>
            {isAdmin && <option value="facturado">Facturado</option>}
            {isAdmin && <option value="cobrado">Cobrado</option>}
            <option value="cancelado">Cancelado</option>
          </select>
        </div>
      </div>
      <div className={`grid gap-4 mb-4 ${isAdmin ? "grid-cols-4" : "grid-cols-2"}`}>
        <KpiCard label="Viajes" value={totales.totalViajes.toString()} icon={ClipboardList} sub={`${MESES_ES[month-1]} ${year}`} />
        {isAdmin && <KpiCard label="Facturación" value={fmtGsShort(totales.facturacion)} icon={DollarSign} sub={fmtGs(totales.facturacion)} />}
        {isAdmin && <KpiCard label="Utilidad Bruta" value={fmtGsShort(totales.utilidadBruta)} icon={TrendingUp} sub={`${totales.facturacion ? ((totales.utilidadBruta/totales.facturacion)*100).toFixed(1) : 0}% margen`} />}
        <KpiCard label="Km recorridos" value={totales.kmTotal.toLocaleString("es-PY")} icon={MapPin} sub="Total del mes" />
      </div>
      <div className="bg-teus-card_light border border-teus-border_light rounded-xl overflow-hidden shadow-card">
        {loading ? (
          <div className="p-12 text-center text-teus-text_muted">
            <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2 text-teus-accent" />
            Cargando...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-16 text-center">
            <Truck className="w-12 h-12 text-teus-text_soft mx-auto mb-3" />
            <div className="text-teus-text_muted text-sm mb-4">
              {viajes.length === 0
                ? `Aún no hay viajes cargados para ${MESES_ES[month-1]} ${year}`
                : "No hay viajes que coincidan con los filtros"}
            </div>
            {viajes.length === 0 && (
              <button onClick={() => { setEditing(null); setPrefillHoja(null); setShowModal(true); }} className="bg-teus-accent hover:bg-teus-accent-2 text-white font-bold px-4 py-2 rounded-lg shadow-accent-glow text-sm inline-flex items-center gap-2">
                <Plus className="w-4 h-4" /> Cargar primer viaje
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-teus-hover_light">
                <tr className="text-left text-[10px] uppercase tracking-wider text-teus-text_muted border-b border-teus-border_light">
                  <th className="px-3 py-3 font-bold">Fecha</th>
                  <th className="px-3 py-3 font-bold">Equipo</th>
                  <th className="px-3 py-3 font-bold">Chofer</th>
                  <th className="px-3 py-3 font-bold">Cliente</th>
                  <th className="px-3 py-3 font-bold">Ruta</th>
                  <th className="px-3 py-3 font-bold">Contenedor</th>
                  {isAdmin && <th className="px-3 py-3 font-bold">Factura</th>}
                  {isAdmin && <th className="px-3 py-3 font-bold text-right">Flete</th>}
                  {isAdmin && <th className="px-3 py-3 font-bold text-right">Utilidad</th>}
                  <th className="px-3 py-3 font-bold">Estado</th>
                  <th className="px-3 py-3 font-bold text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((v) => {
                  const creador = perfilDe(v.creado_por);
                  const modificador = perfilDe(v.modificado_por);
                  const creadorEsCoord = creador?.rol === "coordinador";
                  const modificadorEsCoord =
                    modificador?.rol === "coordinador" &&
                    v.modificado_por !== v.creado_por;
                  const aliado = v.vehiculo_externo_id && ALIADOS[v.vehiculo_externo_id];
                  return (
                    <tr key={v.id} className="border-b border-teus-border_light/60 hover:bg-teus-hover_light transition">
                      <td className="px-3 py-3 text-teus-text_dark font-semibold text-xs whitespace-nowrap">
                        <div className="flex items-center flex-wrap gap-y-1">
                          {(() => { const [y,m,d] = v.fecha.split("T")[0].split("-"); return <span>{d}/{m}</span>; })()}
                          {v.hoja?.numero && (
                            <span
                              title={`Vinculado a la hoja de ruta ${v.hoja.numero}`}
                              className="inline-flex items-center gap-0.5 text-[9px] font-bold font-mono px-1.5 py-0.5 rounded-full border bg-blue-100 text-blue-800 border-blue-300 ml-1"
                            >
                              <FileText className="w-2.5 h-2.5" /> {v.hoja.numero}
                            </span>
                          )}
                          {isAdmin && creadorEsCoord && creador && (
                            <ChipCoordinador perfil={creador} tipo="creado" />
                          )}
                          {isAdmin && modificadorEsCoord && modificador && (
                            <ChipCoordinador perfil={modificador} tipo="modificado" />
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3 font-bold text-teus-text_dark">
                        {aliado ? (
                          <span className={`inline-flex items-center text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded ${aliado.classes}`}>
                            {aliado.label}
                          </span>
                        ) : (
                          v.vehiculo?.nombre_equipo || "—"
                        )}
                      </td>
                      <td className="px-3 py-3 text-xs text-teus-text_muted">
                        {v.chofer_externo_nombre ? (
                          <div className="flex items-center gap-1 flex-wrap">
                            <span className="text-teus-text_dark font-semibold">{v.chofer_externo_nombre}</span>
                            <span className="text-[9px] bg-gray-200 text-gray-700 px-1 py-0.5 rounded font-bold">EXT</span>
                          </div>
                        ) : (
                          v.chofer?.nombre_completo || "—"
                        )}
                      </td>
                      <td className="px-3 py-3 text-xs text-teus-text_dark font-semibold">
                        {v.cliente?.nombre || "—"}
                        {isAdmin && v.cliente_final?.nombre && (
                          <div className="text-[9px] text-purple-700 font-bold mt-0.5">→ Final: {v.cliente_final.nombre}</div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-xs text-teus-text_muted">
                        <span className="font-semibold text-teus-text_dark">{v.origen}</span>
                        <span className="mx-1">→</span>
                        <span className="font-semibold text-teus-text_dark">{v.destino}</span>
                        {v.km_viaje ? <span className="ml-2 text-teus-accent font-bold">{v.km_viaje}km</span> : null}
                      </td>
                      <td className="px-3 py-3 font-mono text-[10px] text-teus-text_muted">{v.nro_contenedor || "—"}</td>
                      {isAdmin && (
                        <td className="px-3 py-3">
                          {v.factura?.nro_factura ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-1 rounded bg-blue-50 text-blue-700 border border-blue-200">
                              📄 {v.factura.nro_factura}
                            </span>
                          ) : (
                            <span className="text-xs text-teus-text_soft">—</span>
                          )}
                        </td>
                      )}
                      {isAdmin && (
                        <td className="px-3 py-3 text-right font-semibold text-teus-text_dark whitespace-nowrap">
                          {fmtGsShort(v.precio_flete)}
                          {(v.ingresos_extras_monto || 0) > 0 && (
                            <div className="text-[9px] text-blue-600 font-bold">+{fmtGsShort(v.ingresos_extras_monto)} extra</div>
                          )}
                        </td>
                      )}
                      {isAdmin && (
                        <td className="px-3 py-3 text-right font-bold text-teus-accent whitespace-nowrap">{fmtGsShort(v.utilidad_bruta)}</td>
                      )}
                      <td className="px-3 py-3">
                        <span className={`inline-flex items-center text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded ${ESTADOS[v.estado]?.classes || ""}`}>
                          {ESTADOS[v.estado]?.label || v.estado}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div className="inline-flex gap-1">
                          <button onClick={() => { setEditing(v); setPrefillHoja(null); setShowModal(true); }} className="p-1.5 rounded-lg hover:bg-teus-accent/10 text-teus-text_muted hover:text-teus-accent transition" title="Editar"><Edit2 className="w-4 h-4" /></button>
                          {isAdmin && (
                            <button onClick={() => deleteViaje(v)} className="p-1.5 rounded-lg text-teus-text_muted hover:text-teus-danger hover:bg-teus-danger-light transition" title="Eliminar"><Trash2 className="w-4 h-4" /></button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <div className="text-xs text-teus-text_soft mt-4 px-1 flex items-center gap-3 flex-wrap">
        <span>Mostrando {filtered.length} viaje{filtered.length !== 1 ? "s" : ""} · {MESES_ES[month-1]} {year}</span>
        <span className="inline-flex items-center gap-1 text-[10px] text-teus-text_muted">
          <span className="inline-block px-1.5 py-0.5 bg-blue-100 text-blue-800 border border-blue-300 rounded-full font-bold">HR-xxx</span>
          = hoja de ruta vinculada
        </span>
        <span className="inline-flex items-center gap-1 text-[10px] text-teus-text_muted">
          <span className="mx-2">·</span>
          <span className="inline-block px-1.5 py-0.5 bg-orange-100 text-orange-800 border border-orange-300 rounded font-bold">🤝 DAVID</span>
          /
          <span className="inline-block px-1.5 py-0.5 bg-amber-100 text-amber-800 border border-amber-300 rounded font-bold">🤝 ELVIO</span>
          = viaje con aliado externo
        </span>
        {isAdmin && (
          <span className="inline-flex items-center gap-1 text-[10px] text-teus-text_muted">
            <span className="mx-2">·</span>
            <span className="inline-block px-1.5 py-0.5 bg-amber-100 text-amber-800 border border-amber-300 rounded-full font-bold">✨ chip</span>
            = creado por el coordinador
            <span className="mx-2">·</span>
            <span className="inline-block px-1.5 py-0.5 bg-purple-100 text-purple-800 border border-purple-300 rounded-full font-bold">✎ chip</span>
            = modificado por el coordinador
          </span>
        )}
      </div>
      {showModal && (
        <ViajeModal
          viaje={editing}
          prefillHoja={prefillHoja}
          vehiculos={vehiculos}
          choferes={choferes}
          clientes={clientes}
          rutas={rutas}
          proveedores={proveedores}
          isAdmin={isAdmin}
          onClose={() => { setShowModal(false); setPrefillHoja(null); }}
          onSaved={() => { setShowModal(false); setPrefillHoja(null); loadData(); }}
        />
      )}
    </div>
  );
}
function KpiCard({ label, value, icon: Icon, sub }: { label: string; value: string; icon: any; sub: string }) {
  return (
    <div className="bg-teus-card_light border border-teus-border_light rounded-2xl p-4 shadow-card hover:-translate-y-0.5 hover:shadow-card-hover transition-all">
      <div className="flex items-start justify-between mb-2">
        <div className="text-[10px] text-teus-text_muted uppercase tracking-[1.5px] font-bold">{label}</div>
        <div className="w-8 h-8 rounded-lg bg-teus-accent/10 flex items-center justify-center">
          <Icon className="w-4 h-4 text-teus-accent" />
        </div>
      </div>
      <div className="text-2xl font-black tracking-tight text-teus-text_dark">{value}</div>
      <div className="text-[10px] text-teus-text_soft mt-1">{sub}</div>
    </div>
  );
}
function ViajeModal({
  viaje, prefillHoja, vehiculos, choferes, clientes, rutas, proveedores, isAdmin, onClose, onSaved,
}: {
  viaje: Viaje | null;
  prefillHoja: HojaRutaPrefill | null;
  vehiculos: Vehiculo[];
  choferes: Chofer[];
  clientes: Cliente[];
  rutas: Ruta[];
  proveedores: Proveedor[];
  isAdmin: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const supabase = createClient();
  const router = useRouter();
  const [form, setForm] = useState({
    fecha: viaje?.fecha || prefillHoja?.retiro_fecha?.split("T")[0] || new Date().toISOString().split("T")[0],
    vehiculo_id: viaje?.vehiculo_id || prefillHoja?.vehiculo_id || "",
    chofer_id: viaje?.chofer_id || prefillHoja?.chofer_id || "",
    cliente_id: viaje?.cliente_id || prefillHoja?.cliente_id || "",
    ruta_id: viaje?.ruta_id || "",
    nro_contenedor: viaje?.nro_contenedor || prefillHoja?.nro_contenedor || "",
    origen: viaje?.origen || "",
    destino: viaje?.destino || "",
    km_viaje: viaje?.km_viaje || 0,
    proveedor_combustible_id: viaje?.proveedor_combustible_id || prefillHoja?.estacion_combustible_id || "",
    litros: viaje?.litros || 0,
    gs_por_litro: viaje?.gs_por_litro || 0,
    viatico: viaje?.viatico || 0,
    precio_flete: viaje?.precio_flete || 0,
    otros_costos: viaje?.otros_costos || 0,
    estado: viaje?.estado || "pendiente",
    observacion: viaje?.observacion || "",
    vehiculo_externo_id: viaje?.vehiculo_externo_id || "",
    chofer_externo_nombre: viaje?.chofer_externo_nombre || "",
    precio_pagado_al_externo: viaje?.precio_pagado_al_externo || 0,
    comision_recibida: viaje?.comision_recibida || 0,
    insumos_estacion_monto: viaje?.insumos_estacion_monto || 0,
    insumos_estacion_detalle: viaje?.insumos_estacion_detalle || "",
    ingresos_extras_monto: viaje?.ingresos_extras_monto || 0,
    ingresos_extras_detalle: viaje?.ingresos_extras_detalle || "",
    tipo_ingreso_extra: viaje?.tipo_ingreso_extra || "",
    dias_detenido_cliente: viaje?.dias_detenido_cliente || 0,
    cliente_final_id: viaje?.cliente_final_id || "",
    tarifa_bruta_cliente_final: viaje?.tarifa_bruta_cliente_final || 0,
    comision_externa: viaje?.comision_externa || 0,
    hoja_ruta_id: viaje?.hoja_ruta_id || prefillHoja?.id || null,
  });
  const [tieneClienteFinal, setTieneClienteFinal] = useState<boolean>(!!viaje?.cliente_final_id);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rutaSearch, setRutaSearch] = useState("");
  const [idaYVuelta, setIdaYVuelta] = useState(true);

  // Si venimos desde hoja → obtener precio del combustible del proveedor pre-llenado
  useEffect(() => {
    if (prefillHoja?.estacion_combustible_id && !viaje) {
      const p = proveedores.find(x => x.id === prefillHoja.estacion_combustible_id);
      if (p?.gs_por_litro) {
        setForm(f => ({ ...f, gs_por_litro: p.gs_por_litro || f.gs_por_litro }));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onRutaChange(rutaId: string) {
    const r = rutas.find(x => x.id === rutaId);
    if (r) {
      setForm(f => ({ ...f, ruta_id: rutaId, origen: r.origen, destino: r.destino, km_viaje: r.km_total }));
    } else {
      setForm(f => ({ ...f, ruta_id: rutaId }));
    }
  }
  function onVehiculoChange(vehId: string) {
    const chof = choferes.find(c => c.vehiculo_asignado_id === vehId);
    setForm(f => ({ ...f, vehiculo_id: vehId, chofer_id: chof?.id || f.chofer_id }));
  }
  function onProveedorChange(provId: string) {
    const p = proveedores.find(x => x.id === provId);
    setForm(f => ({ ...f, proveedor_combustible_id: provId, gs_por_litro: p?.gs_por_litro || f.gs_por_litro }));
  }

  function generarHojaDeRuta() {
    if (viaje?.hoja_ruta_id && viaje.hoja?.id) {
      router.push(`/hojas-de-ruta?hoja_id=${viaje.hoja.id}`);
      return;
    }
    if (viaje?.id) {
      router.push(`/hojas-de-ruta?from_viaje=${viaje.id}`);
      return;
    }
  }

  const costoCombustible = form.litros * form.gs_por_litro;
  const utilidadBruta = form.vehiculo_externo_id === "TL"
    ? (form.precio_flete || 0) - (form.precio_pagado_al_externo || 0) + (form.comision_recibida || 0) - (form.insumos_estacion_monto || 0) + (form.ingresos_extras_monto || 0)
    : form.vehiculo_externo_id
      ? (form.precio_flete || 0) - (form.precio_pagado_al_externo || 0) - (form.insumos_estacion_monto || 0) + (form.ingresos_extras_monto || 0)
      : (form.precio_flete || 0) - costoCombustible - (form.viatico || 0) - (form.otros_costos || 0) - (form.insumos_estacion_monto || 0) + (form.ingresos_extras_monto || 0);
  const ingresosTotales = (form.precio_flete || 0) + (form.ingresos_extras_monto || 0);
  const margenPct = ingresosTotales > 0 ? (utilidadBruta / ingresosTotales) * 100 : 0;
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload: any = {
      fecha: form.fecha,
      vehiculo_id: form.vehiculo_id || null,
      chofer_id: form.chofer_id || null,
      cliente_id: form.cliente_id || null,
      ruta_id: form.ruta_id || null,
      nro_contenedor: form.nro_contenedor || null,
      origen: form.origen,
      destino: form.destino,
      km_viaje: form.km_viaje || null,
      proveedor_combustible_id: form.proveedor_combustible_id || null,
      litros: form.litros || 0,
      gs_por_litro: form.gs_por_litro || 0,
      viatico: form.viatico || 0,
      precio_flete: form.precio_flete || 0,
     otros_costos: form.vehiculo_externo_id === "TL"
        ? (form.precio_pagado_al_externo || 0) - (form.comision_recibida || 0)
        : form.vehiculo_externo_id
          ? (form.precio_pagado_al_externo || 0)
          : (form.otros_costos || 0),
      estado: form.estado,
      observacion: form.observacion || null,
      vehiculo_externo_id: form.vehiculo_externo_id && form.vehiculo_externo_id !== "PENDIENTE" ? form.vehiculo_externo_id : null,
      chofer_externo_nombre: form.chofer_externo_nombre || null,
      precio_pagado_al_externo: form.precio_pagado_al_externo || 0,
      comision_recibida: form.comision_recibida || 0,
      insumos_estacion_monto: form.insumos_estacion_monto || 0,
      insumos_estacion_detalle: form.insumos_estacion_detalle || null,
      ingresos_extras_monto: form.ingresos_extras_monto || 0,
      ingresos_extras_detalle: form.ingresos_extras_detalle || null,
      tipo_ingreso_extra: form.tipo_ingreso_extra || null,
      dias_detenido_cliente: form.tipo_ingreso_extra === "estadia" ? (form.dias_detenido_cliente || 0) : 0,
      cliente_final_id: tieneClienteFinal && form.cliente_final_id ? form.cliente_final_id : null,
      tarifa_bruta_cliente_final: tieneClienteFinal ? (form.tarifa_bruta_cliente_final || 0) : 0,
      comision_externa: tieneClienteFinal ? (form.comision_externa || 0) : 0,
      hoja_ruta_id: form.hoja_ruta_id || null,
    };
    try {
      let viajeIdGuardado: string | null = null;
      if (viaje) {
        const { error } = await supabase.from("viajes").update(payload).eq("id", viaje.id);
        if (error) throw error;
        viajeIdGuardado = viaje.id;
      } else {
        const { data, error } = await supabase.from("viajes").insert(payload).select("id").single();
        if (error) throw error;
        viajeIdGuardado = data?.id || null;
      }
      // Si venimos desde una hoja de ruta, actualizar la hoja para vincular el viaje
      if (viajeIdGuardado && form.hoja_ruta_id) {
        await supabase.from("hojas_de_ruta").update({ viaje_id: viajeIdGuardado }).eq("id", form.hoja_ruta_id);
      }
      onSaved();
    } catch (err: any) {
      setError(err.message || "Error al guardar");
    } finally {
      setSaving(false);
    }
  }
  const inputCls = "w-full bg-white border border-teus-border_light rounded-lg px-3 py-2 mt-1 text-sm text-teus-text_dark focus:outline-none focus:border-teus-accent focus:ring-2 focus:ring-teus-accent/20";
  const labelCls = "text-xs font-bold text-teus-text_muted uppercase tracking-wider";
  return (
    <div className="fixed inset-0 bg-teus-text_dark/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in">
      <div className="bg-white border border-teus-border_light rounded-2xl w-full max-w-3xl shadow-2xl animate-slide-up max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-teus-border_light sticky top-0 bg-white z-10">
          <div>
            <h2 className="text-lg font-bold text-teus-text_dark">
              {viaje ? "Editar Viaje" : prefillHoja ? `Convertir hoja ${prefillHoja.numero} en viaje` : "Nuevo Viaje"}
            </h2>
            <p className="text-xs text-teus-text_muted mt-0.5">
              {prefillHoja
                ? "Se precargaron cliente, chofer, vehículo y contenedor desde la hoja. Completá flete, combustible y viático."
                : isAdmin
                  ? "Los cálculos de utilidad se hacen automáticamente"
                  : "Cargá la operación. El precio del flete y utilidad los completa el administrador."}
            </p>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-teus-hover_light text-teus-text_muted hover:text-teus-text_dark transition">
            <X className="w-5 h-5" />
          </button>
        </div>
        {prefillHoja && (
          <div className="mx-6 mt-4 bg-blue-50 border border-blue-200 rounded-lg p-3 text-xs text-blue-900 flex items-start gap-2">
            <FileText className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <div>
              Este viaje se está creando a partir de la hoja de ruta <strong className="font-mono">{prefillHoja.numero}</strong>.
              Al guardar, ambos quedarán vinculados automáticamente.
              {prefillHoja.estacion_combustible?.nombre && (
                <div className="mt-1">⛽ Estación de combustible indicada en la hoja: <strong>{prefillHoja.estacion_combustible.nombre}</strong></div>
              )}
            </div>
          </div>
        )}
        {viaje?.hoja?.numero && !prefillHoja && (
          <div className="mx-6 mt-4 bg-blue-50 border border-blue-200 rounded-lg p-3 text-xs text-blue-900 flex items-center justify-between gap-2">
            <div className="flex items-start gap-2">
              <FileText className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <div>
                Este viaje tiene vinculada la hoja de ruta <strong className="font-mono">{viaje.hoja.numero}</strong>.
              </div>
            </div>
            <button
              type="button"
              onClick={() => viaje.hoja && router.push(`/hojas-de-ruta?hoja_id=${viaje.hoja.id}`)}
              className="text-blue-700 hover:text-blue-900 font-bold underline text-xs whitespace-nowrap"
            >
              Ver hoja →
            </button>
          </div>
        )}
        {viaje?.factura_id && isAdmin && (
          <div className="mx-6 mt-4 bg-blue-50 border border-blue-200 rounded-lg p-3 text-xs text-blue-900">
            📄 Este viaje está vinculado a la factura <strong className="font-mono">{viaje.factura?.nro_factura || viaje.factura_id}</strong>. Si querés desvincularlo, editá la factura y sacá el check de este viaje.
          </div>
        )}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className={labelCls}>Fecha *</label>
              <input type="date" value={form.fecha} onChange={(e) => setForm({ ...form, fecha: e.target.value })} required className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Estado</label>
              <select value={form.estado} onChange={(e) => setForm({ ...form, estado: e.target.value as any })} className={inputCls} disabled={!!viaje?.factura_id}>
                <option value="pendiente">Pendiente</option>
                {isAdmin && <option value="facturado">Facturado</option>}
                {isAdmin && <option value="cobrado">Cobrado</option>}
                <option value="cancelado">Cancelado</option>
              </select>
              {viaje?.factura_id && isAdmin && <div className="text-[10px] text-blue-700 font-bold mt-1">Estado gestionado desde la factura</div>}
            </div>
            <div>
              <label className={labelCls}>N° Contenedor</label>
              <input type="text" value={form.nro_contenedor} onChange={(e) => setForm({ ...form, nro_contenedor: e.target.value.toUpperCase() })} placeholder="TCNU7842372" className={inputCls + " font-mono tracking-wider"} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className={labelCls}>Equipo (tracto) *</label>
              <select value={form.vehiculo_id} onChange={(e) => onVehiculoChange(e.target.value)} required={!form.vehiculo_externo_id} className={inputCls}>
                <option value="">— Elegir —</option>
                {vehiculos.map(v => <option key={v.id} value={v.id}>{v.nombre_equipo} · {v.chapa}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Chofer *</label>
              <select value={form.chofer_id} onChange={(e) => setForm({ ...form, chofer_id: e.target.value })} required={!form.vehiculo_externo_id} className={inputCls}>
                <option value="">— Elegir —</option>
                {choferes.map(c => <option key={c.id} value={c.id}>{c.nombre_completo}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Cliente facturado *</label>
              <select value={form.cliente_id} onChange={(e) => setForm({ ...form, cliente_id: e.target.value })} required className={inputCls}>
                <option value="">— Elegir —</option>
                {clientes.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </select>
            </div>
          </div>
          {isAdmin && (
            <div className="bg-purple-50 border border-purple-200 rounded-xl p-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={tieneClienteFinal}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setTieneClienteFinal(checked);
                    if (!checked) {
                      setForm({ ...form, cliente_final_id: "", tarifa_bruta_cliente_final: 0, comision_externa: 0 });
                    }
                  }}
                  className="w-4 h-4 accent-purple-600" />
                <span className="text-sm font-bold text-purple-900">🎯 Cliente final distinto del facturado (ej: DONGJING facturado vía TL)</span>
              </label>
              {tieneClienteFinal && (
                <div className="mt-3 space-y-3">
                  <div className="text-[10px] text-purple-800 bg-white/60 rounded p-2">
                    ℹ️ El <strong>Precio flete</strong> abajo sigue siendo tu ingreso NETO. Los campos de tarifa bruta y comisión son informativos — no se suman ni se restan.
                  </div>
                  <div>
                    <label className={labelCls}>Cliente final / dueño de la carga *</label>
                    <select value={form.cliente_final_id} onChange={(e) => setForm({ ...form, cliente_final_id: e.target.value })} className={inputCls}>
                      <option value="">— Elegir cliente final —</option>
                      {clientes.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Tarifa bruta al cliente final (Gs.)</label>
                      <input type="number" value={form.tarifa_bruta_cliente_final || ""}
                        onChange={(e) => setForm({ ...form, tarifa_bruta_cliente_final: parseInt(e.target.value) || 0 })}
                        placeholder="5950000" className={inputCls} />
                      <div className="text-[10px] text-purple-700 mt-1">{fmtGs(form.tarifa_bruta_cliente_final || 0)} · informativo</div>
                    </div>
                    <div>
                      <label className={labelCls}>Comisión externa (Gs.)</label>
                      <input type="number" value={form.comision_externa || ""}
                        onChange={(e) => setForm({ ...form, comision_externa: parseInt(e.target.value) || 0 })}
                        placeholder="350000" className={inputCls} />
                      <div className="text-[10px] text-purple-700 mt-1">{fmtGs(form.comision_externa || 0)} · quien absorbe (TL, otro)</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
          <div className="bg-teus-hover_light border border-teus-border_light rounded-xl p-4">
            <div className="flex items-center gap-2 mb-3">
              <MapPin className="w-4 h-4 text-teus-accent" />
              <div className="text-sm font-bold text-teus-text_dark">Ruta</div>
              <div className="text-[10px] text-teus-text_muted">(escribí para buscar destinos)</div>
            </div>
            <div className="mb-3">
              <input
                type="text"
                placeholder="🔍 Buscar destino (ej: vall, cde, encarna...)"
                value={rutaSearch}
                onChange={(e) => setRutaSearch(e.target.value)}
                className={inputCls}
              />
            </div>
            <div className="grid grid-cols-4 gap-3">
              <div className="col-span-4">
                <label className={labelCls}>
                  Ruta preseteada
                  {rutaSearch && (
                    <span className="ml-2 text-teus-accent font-normal">
                      ({[...rutas].filter(r => `${r.origen} ${r.destino}`.toLowerCase().includes(rutaSearch.toLowerCase())).length} resultados)
                    </span>
                  )}
                </label>
                <select
                  value={form.ruta_id}
                  onChange={(e) => {
                    const r = rutas.find(x => x.id === e.target.value);
                    if (r) {
                      const km = idaYVuelta ? r.km_total : r.km_ida;
                      setForm(f => ({ ...f, ruta_id: e.target.value, origen: r.origen, destino: r.destino, km_viaje: km }));
                    } else {
                      setForm(f => ({ ...f, ruta_id: e.target.value }));
                    }
                  }}
                  className={inputCls}
                >
                  <option value="">— Manual (ingresá origen/destino abajo) —</option>
                  {[...rutas]
                    .filter(r => !rutaSearch || `${r.origen} ${r.destino}`.toLowerCase().includes(rutaSearch.toLowerCase()))
                    .sort((a, b) => {
                      if (a.origen === "Villeta" && b.origen !== "Villeta") return -1;
                      if (a.origen !== "Villeta" && b.origen === "Villeta") return 1;
                      return `${a.origen} ${a.destino}`.localeCompare(`${b.origen} ${b.destino}`);
                    })
                    .map(r => (
                      <option key={r.id} value={r.id}>
                        {r.origen} → {r.destino} · ida {r.km_ida}km / total {r.km_total}km
                      </option>
                    ))
                  }
                </select>
              </div>
              <div>
                <label className={labelCls}>Origen *</label>
                <input type="text" value={form.origen} onChange={(e) => setForm({ ...form, origen: e.target.value })} required placeholder="Villeta" className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Destino *</label>
                <input type="text" value={form.destino} onChange={(e) => setForm({ ...form, destino: e.target.value })} required placeholder="CDE" className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>KM del viaje</label>
                <input type="number" value={form.km_viaje} onChange={(e) => setForm({ ...form, km_viaje: parseInt(e.target.value) || 0 })} className={inputCls} />
              </div>
              <div className="flex items-end">
                <label className="flex items-center gap-2 bg-white border border-teus-border_light rounded-lg px-3 py-2 w-full cursor-pointer hover:border-teus-accent transition">
                  <input
                    type="checkbox"
                    checked={idaYVuelta}
                    onChange={(e) => {
                      const nueva = e.target.checked;
                      setIdaYVuelta(nueva);
                      const r = rutas.find(x => x.id === form.ruta_id);
                      if (r) {
                        setForm(f => ({ ...f, km_viaje: nueva ? r.km_total : r.km_ida }));
                      }
                    }}
                    className="w-4 h-4 accent-teus-accent"
                  />
                  <span className="text-xs font-semibold text-teus-text_dark">Ida y vuelta</span>
                </label>
              </div>
            </div>
            {form.ruta_id && (
              <div className="mt-3 text-xs text-teus-text_muted bg-white/50 rounded-lg px-3 py-2">
                💡 {idaYVuelta ? "Cuenta km ida + vuelta al contador de mantenimiento" : "Solo cuenta km de ida"}. Podés editar el KM manualmente si tuviste desvío.
              </div>
            )}
          </div>
          <div className="bg-orange-50 border border-orange-200 rounded-xl p-4">
            <label className="flex items-center gap-2 cursor-pointer mb-3">
              <input type="checkbox" checked={!!form.vehiculo_externo_id}
                onChange={(e) => {
                  if (!e.target.checked) {
                    setForm({ ...form, vehiculo_externo_id: "", chofer_externo_nombre: "", precio_pagado_al_externo: 0, comision_recibida: 0 });
                  } else {
                    setForm({ ...form, vehiculo_externo_id: "PENDIENTE" });
                  }
                }}
                className="w-4 h-4" />
              <span className="text-sm font-bold text-teus-text_dark">🤝 Este viaje usó camión externo (TL, Elvio, etc.)</span>
            </label>
            {form.vehiculo_externo_id && (
              <div className="grid grid-cols-2 gap-3 mt-3">
                <div>
                  <label className={labelCls}>Aliado *</label>
                  <select value={form.vehiculo_externo_id === "PENDIENTE" ? "" : form.vehiculo_externo_id}
                    onChange={(e) => {
                      const aliadoId = e.target.value;
                      const pagado = form.precio_pagado_al_externo || 0;
                      setForm({ ...form, vehiculo_externo_id: aliadoId, comision_recibida: aliadoId === "TL" ? Math.round(pagado * 0.05) : 0 });
                    }} required className={inputCls}>
                    <option value="">— Elegir —</option>
                    <option value="TL">TL (David) — Socio 5% comisión</option>
                    <option value="ELVIO">Elvio González — Compra/venta</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Chofer externo (nombre)</label>
                  <input type="text" value={form.chofer_externo_nombre || ""}
                    onChange={(e) => setForm({ ...form, chofer_externo_nombre: e.target.value })}
                    placeholder="Ej: JORGE / MATIAS / etc." className={inputCls} />
                </div>
                {isAdmin && (
                  <>
                    <div>
                      <label className={labelCls}>Precio pagado al aliado (Gs)</label>
                      <input type="number" value={form.precio_pagado_al_externo || ""}
                        onChange={(e) => {
                          const nuevoPagado = parseInt(e.target.value) || 0;
                          const nuevaComision = form.vehiculo_externo_id === "TL" ? Math.round(nuevoPagado * 0.05) : form.comision_recibida;
                          setForm({ ...form, precio_pagado_al_externo: nuevoPagado, comision_recibida: nuevaComision });
                        }}
                        className={inputCls} />
                    </div>
                    <div>
                      <label className={labelCls}>Comisión recibida (auto TL)</label>
                      <input type="number" value={form.comision_recibida || ""}
                        onChange={(e) => setForm({ ...form, comision_recibida: parseInt(e.target.value) || 0 })}
                        className={inputCls} />
                    </div>
                  </>
                )}
                {!isAdmin && (
                  <div className="col-span-2 bg-white/60 border border-orange-200 rounded-lg px-3 py-2 text-[11px] text-orange-900">
                    💡 El administrador va a completar el precio pagado y la comisión más tarde.
                  </div>
                )}
              </div>
            )}
          </div>
          <div className="bg-teus-hover_light border border-teus-border_light rounded-xl p-4">
            <div className="flex items-center gap-2 mb-3">
              <div className="text-sm font-bold text-teus-text_dark">⛽ Combustible</div>
              <div className="text-[10px] text-teus-text_muted">(al elegir proveedor, se autocompleta el precio por litro)</div>
            </div>
            <div className="grid grid-cols-4 gap-3">
              <div className="col-span-2">
                <label className={labelCls}>Proveedor</label>
                <select value={form.proveedor_combustible_id} onChange={(e) => onProveedorChange(e.target.value)} className={inputCls}>
                  <option value="">— Elegir —</option>
                  {proveedores.map(p => <option key={p.id} value={p.id}>{p.nombre}{p.gs_por_litro ? ` (${p.gs_por_litro} Gs/L)` : ""}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls}>Litros</label>
                <input type="number" step="0.01" value={form.litros} onChange={(e) => setForm({ ...form, litros: parseFloat(e.target.value) || 0 })} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Gs / Litro</label>
                <input type="number" value={form.gs_por_litro} onChange={(e) => setForm({ ...form, gs_por_litro: parseInt(e.target.value) || 0 })} className={inputCls} />
              </div>
              {isAdmin && (
                <div className="col-span-4 mt-1 text-xs text-teus-text_muted">
                  Costo total combustible: <span className="font-bold text-teus-text_dark">{fmtGs(costoCombustible)}</span>
                </div>
              )}
            </div>
          </div>
          <div className="bg-teus-hover_light border border-teus-border_light rounded-xl p-4">
            <div className="flex items-center gap-2 mb-3">
              <div className="text-sm font-bold text-teus-text_dark">💵 Viático al chofer</div>
              <div className="text-[10px] text-teus-text_muted">(efectivo entregado al chofer para este viaje)</div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Viático (Gs.)</label>
                <input type="number" value={form.viatico} onChange={(e) => setForm({ ...form, viatico: parseInt(e.target.value) || 0 })} className={inputCls} />
                <div className="text-[10px] text-teus-text_muted mt-1">{fmtGs(form.viatico)}</div>
              </div>
            </div>
          </div>
          <div className="bg-teus-hover_light border border-teus-border_light rounded-xl p-4">
            <div className="flex items-center gap-2 mb-3">
              <div className="text-sm font-bold text-teus-text_dark">🛢️ Insumos extra en la estación (opcional)</div>
              <div className="text-[10px] text-teus-text_muted">(aceite, refrigerante, líquido de freno, agua destilada)</div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className={labelCls}>Descripción</label>
                <input type="text" value={form.insumos_estacion_detalle || ""}
                  onChange={(e) => setForm({ ...form, insumos_estacion_detalle: e.target.value })}
                  placeholder="Ej: 2 lts aceite + 1 refrigerante"
                  className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Monto (Gs.)</label>
                <input type="number" value={form.insumos_estacion_monto || ""}
                  onChange={(e) => setForm({ ...form, insumos_estacion_monto: parseInt(e.target.value) || 0 })}
                  className={inputCls} />
                <div className="text-[10px] text-teus-text_muted mt-1">{fmtGs(form.insumos_estacion_monto || 0)}</div>
              </div>
            </div>
          </div>
          {isAdmin && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-3">
                <div className="text-sm font-bold text-teus-text_dark">💰 Ingresos extras (opcional)</div>
                <div className="text-[10px] text-teus-text_muted">(estadías, reintegros peaje, adicionales — cobra el cliente, suma a tu utilidad)</div>
              </div>
              <div className="grid grid-cols-4 gap-3">
                <div>
                  <label className={labelCls}>Tipo</label>
                  <select value={form.tipo_ingreso_extra || ""}
                    onChange={(e) => setForm({ ...form, tipo_ingreso_extra: e.target.value, dias_detenido_cliente: e.target.value === "estadia" ? form.dias_detenido_cliente : 0 })}
                    className={inputCls}>
                    <option value="">— No especificado —</option>
                    {TIPOS_INGRESO_EXTRA.map(t => <option key={t.valor} value={t.valor}>{t.label}</option>)}
                  </select>
                </div>
                <div className={form.tipo_ingreso_extra === "estadia" ? "" : "col-span-2"}>
                  <label className={labelCls}>Descripción</label>
                  <input type="text" value={form.ingresos_extras_detalle || ""}
                    onChange={(e) => setForm({ ...form, ingresos_extras_detalle: e.target.value })}
                    placeholder={form.tipo_ingreso_extra === "estadia" ? "Ej: Estadía 3 días puerto" : "Ej: Reintegro peajes"}
                    className={inputCls} />
                </div>
                {form.tipo_ingreso_extra === "estadia" && (
                  <div>
                    <label className={labelCls}>Días detenido cliente</label>
                    <input type="number" min="0" value={form.dias_detenido_cliente || ""}
                      onChange={(e) => setForm({ ...form, dias_detenido_cliente: parseInt(e.target.value) || 0 })}
                      placeholder="0" className={inputCls} />
                  </div>
                )}
                <div>
                  <label className={labelCls}>Monto (Gs.)</label>
                  <input type="number" value={form.ingresos_extras_monto || ""}
                    onChange={(e) => setForm({ ...form, ingresos_extras_monto: parseInt(e.target.value) || 0 })}
                    className={inputCls} />
                  <div className="text-[10px] text-blue-700 font-bold mt-1">{fmtGs(form.ingresos_extras_monto || 0)}</div>
                </div>
              </div>
            </div>
          )}
          {isAdmin && (
            <div className="bg-teus-hover_light border border-teus-border_light rounded-xl p-4">
              <div className="flex items-center gap-2 mb-3">
                <DollarSign className="w-4 h-4 text-teus-accent" />
                <div className="text-sm font-bold text-teus-text_dark">Precios y utilidad</div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Precio flete (Gs.) *</label>
                  <input type="number" value={form.precio_flete || ""} onChange={(e) => {
                    const nuevoFlete = parseInt(e.target.value) || 0;
                    setForm({ ...form, precio_flete: nuevoFlete });
                  }} required={isAdmin} className={inputCls} />
                  <div className="text-[10px] text-teus-accent font-bold mt-1">{fmtGs(form.precio_flete)}</div>
                </div>
                <div>
                  <label className={labelCls}>Otros costos</label>
                  <input type="number" value={form.otros_costos} onChange={(e) => setForm({ ...form, otros_costos: parseInt(e.target.value) || 0 })} className={inputCls} />
                  <div className="text-[10px] text-teus-text_muted mt-1">{fmtGs(form.otros_costos)}</div>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3">
                <div className="bg-white border border-teus-border_light rounded-lg p-3">
                  <div className="text-[9px] uppercase tracking-wider text-teus-text_muted font-bold">Ingresos</div>
                  <div className="text-sm font-bold text-teus-text_dark mt-1">{fmtGs(ingresosTotales)}</div>
                  {(form.ingresos_extras_monto || 0) > 0 && (
                    <div className="text-[9px] text-blue-700 mt-0.5">Flete {fmtGs(form.precio_flete)} + extras {fmtGs(form.ingresos_extras_monto)}</div>
                  )}
                </div>
                <div className="bg-white border border-teus-border_light rounded-lg p-3">
                  <div className="text-[9px] uppercase tracking-wider text-teus-text_muted font-bold">Costos totales</div>
                  <div className="text-sm font-bold text-teus-danger mt-1">− {fmtGs(costoCombustible + form.viatico + form.otros_costos + (form.insumos_estacion_monto || 0))}</div>
                </div>
                <div className="teus-highlight-bg border rounded-lg p-3">
                  <div className="text-[9px] uppercase tracking-wider text-teus-accent font-black">Utilidad bruta</div>
                  <div className={`text-sm font-black mt-1 ${utilidadBruta >= 0 ? "text-teus-text_dark" : "text-teus-danger"}`}>
                    {fmtGs(utilidadBruta)}
                  </div>
                  <div className={`text-[10px] font-bold mt-0.5 ${utilidadBruta >= 0 ? "text-teus-accent" : "text-teus-danger"}`}>
                    {margenPct.toFixed(1)}% margen
                  </div>
                </div>
              </div>
            </div>
          )}
          <div>
            <label className={labelCls}>Observaciones</label>
            <textarea value={form.observacion} onChange={(e) => setForm({ ...form, observacion: e.target.value })} rows={2} placeholder="Notas del viaje..." className={inputCls + " resize-none"} />
          </div>
          {error && (
            <div className="text-sm px-3 py-2 rounded-lg bg-teus-danger-light border border-teus-danger/30 text-teus-danger">
              {error}
            </div>
          )}
          <div className="flex gap-3 pt-2 flex-wrap">
            {viaje && (
              <button
                type="button"
                onClick={generarHojaDeRuta}
                className={`px-4 py-2.5 rounded-lg text-sm font-bold flex items-center gap-2 transition-all ${
                  viaje.hoja_ruta_id
                    ? "bg-blue-50 border-2 border-blue-500 text-blue-700 hover:bg-blue-100"
                    : "bg-white border-2 border-teus-accent text-teus-accent hover:bg-teus-accent/5"
                }`}
                title={viaje.hoja_ruta_id ? "Ver hoja de ruta vinculada" : "Generar hoja de ruta desde este viaje"}
              >
                <FileText className="w-4 h-4" />
                {viaje.hoja_ruta_id ? `Ver hoja ${viaje.hoja?.numero || ""}` : "Generar hoja de ruta"}
              </button>
            )}
            <button type="button" onClick={onClose} className="flex-1 border border-teus-border_light text-teus-text_muted py-2.5 rounded-lg font-semibold text-sm hover:bg-teus-hover_light transition">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="flex-1 bg-teus-accent hover:bg-teus-accent-2 text-white py-2.5 rounded-lg font-bold text-sm shadow-accent-glow transition disabled:opacity-50 flex items-center justify-center gap-2">
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {viaje ? "Guardar cambios" : prefillHoja ? "Crear viaje y vincular" : "Crear viaje"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
