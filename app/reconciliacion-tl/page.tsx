"use client";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Wallet, Loader2, Calendar, ArrowUpRight, ArrowDownLeft, Download } from "lucide-react";
import * as XLSX from "xlsx";
type Viaje = {
  id: string;
  fecha: string;
  vehiculo_id: string | null;
  cliente_id: string | null;
  chofer_id: string | null;
  vehiculo_externo_id: string | null;
  chofer_externo_nombre: string | null;
  origen: string;
  destino: string;
  precio_flete: number;
  costo_combustible: number;
  litros: number;
  gs_por_litro: number;
  viatico: number;
  viatico_pagado_personal: boolean;
  otros_costos: number;
  precio_pagado_al_externo: number;
  comision_recibida: number;
  insumos_estacion_monto: number;
  insumos_estacion_detalle: string | null;
  ingresos_extras_monto: number;
  ingresos_extras_detalle: string | null;
  nro_contenedor: string | null;
  proveedor_combustible_id: string | null;
  cliente?: { nombre: string } | null;
  vehiculo?: { alias: string | null; chapa: string } | null;
  chofer?: { nombre_completo: string } | null;
  proveedor_combustible?: { nombre: string } | null;
};
type PagoViatico = {
  id: string;
  fecha_pago: string;
  monto: number;
  semana_inicio: string;
  notas: string | null;
};
type RecargaCombustible = {
  id: string;
  fecha: string;
  vehiculo_id: string | null;
  proveedor_id: string | null;
  litros: number;
  gs_por_litro: number;
  monto_total: number;
  observacion: string | null;
  proveedor?: { nombre: string } | null;
};
const MESES = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
function esProveedorDavid(nombre?: string | null): boolean {
  return !!nombre && nombre.toUpperCase().includes("TL");
}
function fmtGs(n: number) {
  const sign = n < 0 ? "-" : "";
  return sign + "Gs. " + Math.round(Math.abs(n || 0)).toLocaleString("es-PY");
}
function fmtFecha(fechaStr: string) {
  const [, m, d] = fechaStr.split("T")[0].split("-");
  return `${d}/${m}`;
}
function fmtFechaFull(fechaStr: string) {
  const [y, m, d] = fechaStr.split("T")[0].split("-");
  return `${d}/${m}/${y}`;
}
export default function ReconciliacionTLPage() {
  const supabase = createClient();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [quincena, setQuincena] = useState<"1" | "2">(now.getDate() <= 15 ? "1" : "2");
  const [viajes, setViajes] = useState<Viaje[]>([]);
  const [pagosViatico, setPagosViatico] = useState<PagoViatico[]>([]);
  const [recargasCombustible, setRecargasCombustible] = useState<RecargaCombustible[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  async function loadData() {
    setLoading(true);
    const startDay = quincena === "1" ? "01" : "16";
    const endDay = quincena === "1" ? "15" : String(new Date(year, month, 0).getDate()).padStart(2, "0");
    const startDate = `${year}-${String(month).padStart(2, "0")}-${startDay}`;
    const endDate = `${year}-${String(month).padStart(2, "0")}-${endDay}`;
    const [viajesRes, pagosRes, recargasRes] = await Promise.all([
      supabase.from("viajes")
        .select("*, cliente:cliente_id(nombre), vehiculo:vehiculo_id(alias, chapa), chofer:chofer_id(nombre_completo), proveedor_combustible:proveedor_combustible_id(nombre)")
        .gte("fecha", startDate).lte("fecha", endDate)
        .order("fecha"),
      supabase.from("pagos_viatico")
        .select("*")
        .gte("semana_inicio", startDate).lte("semana_inicio", endDate)
        .order("fecha_pago"),
      supabase.from("recargas_combustible")
        .select("*, proveedor:proveedor_id(nombre)")
        .gte("fecha", startDate).lte("fecha", endDate)
        .order("fecha"),
    ]);
    setViajes((viajesRes.data as unknown as Viaje[]) || []);
    setPagosViatico((pagosRes.data as unknown as PagoViatico[]) || []);
    setRecargasCombustible((recargasRes.data as unknown as RecargaCombustible[]) || []);
    setLoading(false);
  }
  useEffect(() => { loadData(); }, [year, month, quincena]);
  const debitos = useMemo(() => {
    const viajesConCamionPropio = viajes.filter(v => !v.vehiculo_externo_id);
    const viajesCombustibleDavid = viajesConCamionPropio.filter(
      v => esProveedorDavid(v.proveedor_combustible?.nombre)
    );
    const combustibleViajes = viajesCombustibleDavid.reduce((s, v) => s + (v.costo_combustible || 0), 0);
    const litrosViajes = viajesCombustibleDavid.reduce((s, v) => s + (v.litros || 0), 0);
    const recargasDavid = recargasCombustible.filter(
      r => esProveedorDavid(r.proveedor?.nombre)
    );
    const combustibleRecargas = recargasDavid.reduce((s, r) => s + (r.monto_total || 0), 0);
    const litrosRecargas = recargasDavid.reduce((s, r) => s + (r.litros || 0), 0);
    const totalInsumosEstacion = viajesCombustibleDavid.reduce((s, v) => s + (v.insumos_estacion_monto || 0), 0);
    const totalCombustible = combustibleViajes + combustibleRecargas + totalInsumosEstacion;
    const totalLitros = litrosViajes + litrosRecargas;
    // Solo viáticos que NO fueron pagados de bolsillo (preserva histórico, excluye viajes nuevos)
    const totalViatico = viajesConCamionPropio
      .filter(v => !v.viatico_pagado_personal)
      .reduce((s, v) => s + (v.viatico || 0), 0);
    const viajesConCamionTL = viajes.filter(v => v.vehiculo_externo_id === "TL");
    const totalFletesConTL = viajesConCamionTL.reduce((s, v) => s + (v.precio_pagado_al_externo || v.precio_flete || 0), 0);
    const totalComision = viajesConCamionTL.reduce((s, v) => s + (v.comision_recibida || 0), 0);
    const debeFletesTL = totalFletesConTL;
    const estadiasConCamionTL = viajesConCamionTL.reduce((s, v) => s + (v.ingresos_extras_monto || 0), 0);
    return {
      totalCombustible, totalLitros, combustibleViajes, litrosViajes, combustibleRecargas, litrosRecargas, totalInsumosEstacion,
      totalViatico, totalFletesConTL, totalComision, debeFletesTL, estadiasConCamionTL,
      viajesConCamionPropio, viajesConCamionTL, viajesCombustibleDavid, recargasDavid,
      total: totalCombustible + totalViatico + debeFletesTL + estadiasConCamionTL,
    };
  }, [viajes, recargasCombustible]);
  const creditos = useMemo(() => {
    const viajesParaTL = viajes.filter(v =>
      v.cliente?.nombre?.toUpperCase().includes("T&L") && !v.vehiculo_externo_id
    );
    const totalFletesParaTL = viajesParaTL.reduce((s, v) => s + (v.precio_flete || 0), 0);
    const totalComisionRecibida = debitos.totalComision;
    const totalPagosViatico = pagosViatico.reduce((s, p) => s + (p.monto || 0), 0);
    const estadiasParaTL = viajesParaTL.reduce((s, v) => s + (v.ingresos_extras_monto || 0), 0);
    return {
      viajesParaTL, totalFletesParaTL, totalComisionRecibida, totalPagosViatico, estadiasParaTL,
      total: totalFletesParaTL + totalComisionRecibida + totalPagosViatico + estadiasParaTL,
    };
  }, [viajes, debitos, pagosViatico]);
  const neto = debitos.total - creditos.total;
  async function exportarExcel(scope: "quincena" | "mes") {
    setExporting(true);
    try {
      let startDate: string, endDate: string, tituloRango: string;
      if (scope === "quincena") {
        const startDay = quincena === "1" ? "01" : "16";
        const endDay = quincena === "1" ? "15" : String(new Date(year, month, 0).getDate()).padStart(2, "0");
        startDate = `${year}-${String(month).padStart(2, "0")}-${startDay}`;
        endDate = `${year}-${String(month).padStart(2, "0")}-${endDay}`;
        tituloRango = `${MESES[month-1]} ${year} - ${quincena === "1" ? "1ra Q (1-15)" : "2da Q (16-fin)"}`;
      } else {
        startDate = `${year}-${String(month).padStart(2, "0")}-01`;
        const lastDay = String(new Date(year, month, 0).getDate()).padStart(2, "0");
        endDate = `${year}-${String(month).padStart(2, "0")}-${lastDay}`;
        tituloRango = `${MESES[month-1]} ${year} - Mes completo`;
      }
      const [viajesRes, pagosRes, recargasRes] = await Promise.all([
        supabase.from("viajes")
          .select("*, cliente:cliente_id(nombre), vehiculo:vehiculo_id(alias, chapa), chofer:chofer_id(nombre_completo), proveedor_combustible:proveedor_combustible_id(nombre)")
          .gte("fecha", startDate).lte("fecha", endDate)
          .order("fecha"),
        supabase.from("pagos_viatico")
          .select("*")
          .gte("semana_inicio", startDate).lte("semana_inicio", endDate)
          .order("fecha_pago"),
        supabase.from("recargas_combustible")
          .select("*, proveedor:proveedor_id(nombre)")
          .gte("fecha", startDate).lte("fecha", endDate)
          .order("fecha"),
      ]);
      const vs = (viajesRes.data as unknown as Viaje[]) || [];
      const ps = (pagosRes.data as unknown as PagoViatico[]) || [];
      const rs = (recargasRes.data as unknown as RecargaCombustible[]) || [];
      const vsPropio = vs.filter(v => !v.vehiculo_externo_id);
      const vsPropioDavid = vsPropio.filter(v => esProveedorDavid(v.proveedor_combustible?.nombre));
      const vsPropioOtros = vsPropio.filter(v => !esProveedorDavid(v.proveedor_combustible?.nombre));
      const rsDavid = rs.filter(r => esProveedorDavid(r.proveedor?.nombre));
      const rsOtros = rs.filter(r => !esProveedorDavid(r.proveedor?.nombre));
      const vsTL = vs.filter(v => v.vehiculo_externo_id === "TL");
      const vsParaTL = vs.filter(v => v.cliente?.nombre?.toUpperCase().includes("T&L") && !v.vehiculo_externo_id);

      const combViajesDavid = vsPropioDavid.reduce((s, v) => s + (v.costo_combustible || 0), 0);
      const litrosVDavid = vsPropioDavid.reduce((s, v) => s + (v.litros || 0), 0);
      const combRecDavid = rsDavid.reduce((s, r) => s + (r.monto_total || 0), 0);
      const litrosRDavid = rsDavid.reduce((s, r) => s + (r.litros || 0), 0);
      const insumosDavid = vsPropioDavid.reduce((s, v) => s + (v.insumos_estacion_monto || 0), 0);
      // Viáticos que SÍ cuentan con David (solo los que no se pagaron de bolsillo)
      const viaticosDavid = vsPropioDavid
        .filter(v => !v.viatico_pagado_personal)
        .reduce((s, v) => s + (v.viatico || 0), 0);
      const otrosCostosDavid = vsPropioDavid.reduce((s, v) => s + (v.otros_costos || 0), 0);

      // Total viáticos que van al arreglo con David (excluye los pagados de bolsillo)
      const totalViat = vsPropio
        .filter(v => !v.viatico_pagado_personal)
        .reduce((s, v) => s + (v.viatico || 0), 0);
      // Total viáticos cargados en TODOS los viajes (info general, incluye los de bolsillo)
      const totalViatBolsillo = vsPropio
        .filter(v => v.viatico_pagado_personal)
        .reduce((s, v) => s + (v.viatico || 0), 0);
      const totalComb = combViajesDavid + combRecDavid + insumosDavid;
      const totalFletesTL = vsTL.reduce((s, v) => s + (v.precio_pagado_al_externo || v.precio_flete || 0), 0);
      const totalCom = vsTL.reduce((s, v) => s + (v.comision_recibida || 0), 0);
      const estadiasTL = vsTL.reduce((s, v) => s + (v.ingresos_extras_monto || 0), 0);
      const totalFletesPara = vsParaTL.reduce((s, v) => s + (v.precio_flete || 0), 0);
      const estadiasPara = vsParaTL.reduce((s, v) => s + (v.ingresos_extras_monto || 0), 0);
      const totalPagosViat = ps.reduce((s, p) => s + (p.monto || 0), 0);

      const combOtrosViajes = vsPropioOtros.reduce((s, v) => s + (v.costo_combustible || 0), 0);
      const combOtrosRecargas = rsOtros.reduce((s, r) => s + (r.monto_total || 0), 0);
      const combOtrosProveedores = combOtrosViajes + combOtrosRecargas;

      const totalDebo = totalComb + totalViat + totalFletesTL + estadiasTL;
      const totalMeDebe = totalFletesPara + totalCom + totalPagosViat + estadiasPara;
      const netoFinal = totalDebo - totalMeDebe;

      const wb = XLSX.utils.book_new();

      const resumen = [
        ["RECONCILIACIÓN CON DAVID (TL)"],
        [tituloRango],
        ["Solo combustible/insumos cargados en Petrobras Ypane / TL cuentan al débito."],
        [""],
        ["YO LE DEBO A DAVID", "", "Monto (Gs.)"],
        ["Combustible (viajes + recargas + insumos)", "", totalComb],
        ["  · En viajes propios (solo TL)", `${litrosVDavid} lts`, combViajesDavid],
        ["  · Recargas sueltas (solo TL)", `${litrosRDavid} lts`, combRecDavid],
        ["  · Insumos extra estación (solo TL)", "", insumosDavid],
        ["Viáticos (solo los que NO se pagaron de bolsillo)", "", totalViat],
        ["Fletes con camión TL", `${vsTL.length} viajes`, totalFletesTL],
        ["Estadías con camión TL (100%)", "", estadiasTL],
        ["TOTAL DEBO", "", totalDebo],
        [""],
        ["INFO: Combustible en otros proveedores (NO cuenta con David)", "", combOtrosProveedores],
        ["INFO: Viáticos pagados de bolsillo (NO cuentan con David)", "", totalViatBolsillo],
        [""],
        ["DAVID ME DEBE", "", "Monto (Gs.)"],
        ["Fletes hechos para TL", `${vsParaTL.length} viajes`, totalFletesPara],
        ["Comisión 5%", "", totalCom],
        ["Pagos viáticos en efectivo", `${ps.length} pagos`, totalPagosViat],
        ["Estadías cobradas a TL (100%)", "", estadiasPara],
        ["TOTAL ME DEBE", "", totalMeDebe],
        [""],
        ["NETEO FINAL", "", ""],
        ["Debo a David", "", totalDebo],
        ["(-) David me debe", "", totalMeDebe],
        [netoFinal >= 0 ? "YO LE PAGO A DAVID" : "DAVID ME PAGA A MÍ", "", Math.abs(netoFinal)],
      ];
      const ws1 = XLSX.utils.aoa_to_sheet(resumen);
      ws1["!cols"] = [{ wch: 45 }, { wch: 15 }, { wch: 18 }];
      XLSX.utils.book_append_sheet(wb, ws1, "Resumen");

      if (vsPropio.length > 0) {
        const totalLitrosAll = vsPropio.reduce((s, v) => s + (v.litros || 0), 0);
        const totalCombAll = vsPropio.reduce((s, v) => s + (v.costo_combustible || 0), 0);
        const totalInsAll = vsPropio.reduce((s, v) => s + (v.insumos_estacion_monto || 0), 0);
        const totalOtrosAll = vsPropio.reduce((s, v) => s + (v.otros_costos || 0), 0);
        const totalViatAll = vsPropio.reduce((s, v) => s + (v.viatico || 0), 0);
        const totalGeneralAll = totalCombAll + totalViatAll + totalInsAll + totalOtrosAll;
        const totalGeneralDavid = combViajesDavid + viaticosDavid + insumosDavid + otrosCostosDavid;

        const viajesTodoJunto: any[][] = [
          ["Fecha", "Chofer", "Cliente", "Ruta", "Contenedor", "Proveedor combustible", "Cuenta con David?", "Viático bolsillo?", "Litros", "Gs/Litro", "Combustible", "Viático", "Insumos", "Otros costos", "TOTAL viaje"],
          ...vsPropio.map(v => {
            const esDavid = esProveedorDavid(v.proveedor_combustible?.nombre);
            const combustible = v.costo_combustible || 0;
            const viatico = v.viatico || 0;
            const insumos = v.insumos_estacion_monto || 0;
            const otros = v.otros_costos || 0;
            const totalViaje = combustible + viatico + insumos + otros;
            return [
              fmtFechaFull(v.fecha),
              v.chofer?.nombre_completo || "-",
              v.cliente?.nombre || "-",
              `${v.origen} → ${v.destino}`,
              v.nro_contenedor || "-",
              v.proveedor_combustible?.nombre || "(sin proveedor)",
              esDavid ? "SÍ" : "NO",
              v.viatico_pagado_personal ? "SÍ (de bolsillo)" : "NO",
              v.litros || 0,
              v.gs_por_litro || 0,
              combustible,
              viatico,
              insumos,
              otros,
              totalViaje,
            ];
          }),
          [],
          ["TOTALES — Lo que va al arreglo con David (combustible TL + viáticos NO de bolsillo):"],
          ["", "", "", "", "", "", `${vsPropioDavid.length} viajes TL`, "", litrosVDavid, "", combViajesDavid, viaticosDavid, insumosDavid, otrosCostosDavid, totalGeneralDavid],
          [],
          ["TOTALES — TODOS los viajes propios (info general):"],
          ["", "", "", "", "", "", `${vsPropio.length} viajes`, "", totalLitrosAll, "", totalCombAll, totalViatAll, totalInsAll, totalOtrosAll, totalGeneralAll],
          [],
          ["INFO: Viáticos pagados de bolsillo (marca SÍ en la columna) NO cuentan en el arreglo con David."],
          ["INFO: Combustible/Insumos/Otros costos de proveedores NO-TL NO cuentan en el arreglo con David."],
        ];
        const ws = XLSX.utils.aoa_to_sheet(viajesTodoJunto);
        ws["!cols"] = [
          { wch: 12 }, { wch: 22 }, { wch: 28 }, { wch: 28 }, { wch: 14 },
          { wch: 26 }, { wch: 18 }, { wch: 18 }, { wch: 10 }, { wch: 12 },
          { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 16 }
        ];
        XLSX.utils.book_append_sheet(wb, ws, "Viajes propios (todo junto)");
      }

      if (rs.length > 0) {
        const rec = [
          ["Fecha", "Proveedor", "Cuenta con David?", "Litros", "Gs/Litro", "Total", "Observación"],
          ...rs.map(r => {
            const esDavid = esProveedorDavid(r.proveedor?.nombre);
            return [
              fmtFechaFull(r.fecha),
              r.proveedor?.nombre || "(sin proveedor)",
              esDavid ? "SÍ" : "NO",
              r.litros || 0,
              r.gs_por_litro || 0,
              r.monto_total || 0,
              r.observacion || "-",
            ];
          }),
          ["TOTAL solo David (TL)", "", "", litrosRDavid, "", combRecDavid, ""],
        ];
        const ws = XLSX.utils.aoa_to_sheet(rec);
        ws["!cols"] = [{ wch: 12 }, { wch: 26 }, { wch: 18 }, { wch: 10 }, { wch: 12 }, { wch: 16 }, { wch: 40 }];
        XLSX.utils.book_append_sheet(wb, ws, "Recargas sueltas");
      }

      if (vsTL.length > 0) {
        const fle = [
          ["Fecha", "Cliente", "Chofer TL", "Ruta", "Contenedor", "Flete pagado a David", "Comisión 5%", "Estadía", "Neto"],
          ...vsTL.map(v => {
            const pagado = v.precio_pagado_al_externo || v.precio_flete || 0;
            const com = v.comision_recibida || 0;
            const est = v.ingresos_extras_monto || 0;
            return [
              fmtFechaFull(v.fecha),
              v.cliente?.nombre || "-",
              v.chofer_externo_nombre || "-",
              `${v.origen} → ${v.destino}`,
              v.nro_contenedor || "-",
              pagado,
              com,
              est,
              pagado - com + est,
            ];
          }),
          ["", "", "", "", "TOTAL", totalFletesTL, totalCom, estadiasTL, totalFletesTL - totalCom + estadiasTL],
        ];
        const ws = XLSX.utils.aoa_to_sheet(fle);
        ws["!cols"] = [{ wch: 12 }, { wch: 30 }, { wch: 18 }, { wch: 30 }, { wch: 16 }, { wch: 18 }, { wch: 14 }, { wch: 14 }, { wch: 16 }];
        XLSX.utils.book_append_sheet(wb, ws, "Fletes con camión TL");
      }

      if (vsParaTL.length > 0) {
        const para = [
          ["Fecha", "Chofer", "Equipo", "Contenedor", "Ruta", "Flete facturado", "Estadía"],
          ...vsParaTL.map(v => [
            fmtFechaFull(v.fecha),
            v.chofer?.nombre_completo || "-",
            v.vehiculo?.alias || "-",
            v.nro_contenedor || "-",
            `${v.origen} → ${v.destino}`,
            v.precio_flete || 0,
            v.ingresos_extras_monto || 0,
          ]),
          ["", "", "", "", "TOTAL", totalFletesPara, estadiasPara],
        ];
        const ws = XLSX.utils.aoa_to_sheet(para);
        ws["!cols"] = [{ wch: 12 }, { wch: 22 }, { wch: 14 }, { wch: 16 }, { wch: 30 }, { wch: 16 }, { wch: 14 }];
        XLSX.utils.book_append_sheet(wb, ws, "Fletes para TL");
      }

      if (ps.length > 0) {
        const pag = [
          ["Fecha pago", "Semana pagada (lunes)", "Notas", "Monto"],
          ...ps.map(p => [
            fmtFechaFull(p.fecha_pago),
            fmtFechaFull(p.semana_inicio),
            p.notas || "-",
            p.monto || 0,
          ]),
          ["", "", "TOTAL", totalPagosViat],
        ];
        const ws = XLSX.utils.aoa_to_sheet(pag);
        ws["!cols"] = [{ wch: 14 }, { wch: 22 }, { wch: 40 }, { wch: 16 }];
        XLSX.utils.book_append_sheet(wb, ws, "Pagos viáticos efectivo");
      }

      const nombreScope = scope === "quincena" ? `Q${quincena}` : "Mes";
      const nombreArchivo = `Reconciliacion-TL-${MESES[month-1]}-${year}-${nombreScope}.xlsx`;
      XLSX.writeFile(wb, nombreArchivo);
    } catch (err: any) {
      alert("Error al exportar: " + (err.message || "desconocido"));
    } finally {
      setExporting(false);
    }
  }
  return (
    <div className="px-8 py-6 pb-16">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-black text-teus-text_dark flex items-center gap-3">
            <Wallet className="w-8 h-8 text-teus-accent" />
            Reconciliación con David (TL)
          </h1>
          <p className="text-sm text-teus-text_muted mt-1">Libro de contabilidad quincenal · Débitos / Créditos / Neteo automático</p>
          <a href="/conciliacion-viaticos" className="inline-flex items-center gap-2 mt-3 bg-green-100 hover:bg-green-200 text-green-900 px-4 py-2 rounded-lg text-sm font-bold transition">
            💵 Ir a Conciliación Viáticos Semanal (pagos parciales) →
          </a>
        </div>
        <div className="flex flex-col gap-2 items-end">
          <div className="flex items-center gap-3 bg-teus-card_light border border-teus-border_light rounded-xl px-4 py-2 shadow-card">
            <Calendar className="w-4 h-4 text-teus-accent" />
            <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className="bg-white border rounded-lg px-3 py-1.5 text-sm font-semibold">
              {MESES.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
            </select>
            <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="bg-white border rounded-lg px-3 py-1.5 text-sm font-semibold">
              {[2025, 2026, 2027].map(y => <option key={y} value={y}>{y}</option>)}
            </select>
            <select value={quincena} onChange={(e) => setQuincena(e.target.value as "1" | "2")} className="bg-white border rounded-lg px-3 py-1.5 text-sm font-semibold">
              <option value="1">1ra Q (1-15)</option>
              <option value="2">2da Q (16-fin)</option>
            </select>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => exportarExcel("quincena")}
              disabled={exporting}
              className="bg-green-600 hover:bg-green-700 text-white px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1 disabled:opacity-50"
            >
              {exporting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
              Exportar Quincena
            </button>
            <button
              onClick={() => exportarExcel("mes")}
              disabled={exporting}
              className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1 disabled:opacity-50"
            >
              {exporting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
              Exportar Mes Completo
            </button>
          </div>
        </div>
      </div>
      <div className="bg-yellow-50 border-2 border-yellow-300 rounded-xl p-4 mb-6">
        <div className="text-sm font-black text-yellow-900 mb-2">📖 REGLAS DEL LIBRO CON DAVID (memorizá esto)</div>
        <div className="grid grid-cols-2 gap-4 text-xs text-yellow-900">
          <div>
            <div className="font-bold mb-1">💸 YO LE DEBO A DAVID:</div>
            <ul className="space-y-0.5">
              <li>⛽ Combustible <b>SOLO en Petrobras Ypane / TL</b> (viajes + recargas + insumos)</li>
              <li>💵 Viáticos cargados a crédito con David (viajes históricos)</li>
              <li>🚛 Fletes con SUS camiones (flete completo)</li>
              <li>🕐 Estadías con SUS camiones (100%, sin comisión)</li>
            </ul>
          </div>
          <div>
            <div className="font-bold mb-1">💰 DAVID ME DEBE:</div>
            <ul className="space-y-0.5">
              <li>🚛 Fletes que hice PARA él (con mis camiones)</li>
              <li>💰 5% de comisión sobre fletes con SUS camiones</li>
              <li>💵 Pagos viáticos que le hice en efectivo (semanales)</li>
              <li>🕐 Estadías cobradas a TL (con mis camiones, 100%)</li>
            </ul>
          </div>
        </div>
        <div className="text-xs text-yellow-900 mt-2 font-bold">🎯 NETEO = DEBO − ME DEBE. Positivo = yo pago. Negativo = él paga.</div>
        <div className="text-[11px] text-yellow-800 mt-1 italic">⚠️ Combustible cargado en OTROS proveedores (CM Group, Copasa, etc.) NO entra acá — ya lo pagás por tu cuenta y va a Gastos.</div>
      </div>
      {loading ? (
        <div className="p-16 text-center text-teus-text_muted">
          <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2" />Cargando...
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 mb-6">
            <div className="bg-red-50 border-2 border-red-300 rounded-2xl p-5 shadow-card">
              <div className="flex items-center gap-2 mb-4">
                <ArrowUpRight className="w-5 h-5 text-red-600" />
                <h2 className="text-lg font-black text-red-900">💸 YO LE DEBO A DAVID</h2>
              </div>
              <div className="space-y-3">
                <div className="bg-white rounded-lg p-3 border border-red-200">
                  <div className="flex justify-between items-baseline">
                    <div>
                      <div className="text-xs uppercase font-bold text-red-700">⛽ Combustible (solo Petrobras/TL)</div>
                      <div className="text-[10px] text-red-600 mt-0.5">{debitos.totalLitros.toLocaleString("es-PY")} lts · {debitos.litrosViajes.toLocaleString("es-PY")} en viajes + {debitos.litrosRecargas.toLocaleString("es-PY")} en recargas{debitos.totalInsumosEstacion > 0 ? ` + ${fmtGs(debitos.totalInsumosEstacion)} en insumos` : ""}</div>
                    </div>
                    <div className="text-lg font-black text-red-900">{fmtGs(debitos.totalCombustible)}</div>
                  </div>
                </div>
                <div className="bg-white rounded-lg p-3 border border-red-200">
                  <div className="flex justify-between items-baseline">
                    <div>
                      <div className="text-xs uppercase font-bold text-red-700">💵 Viáticos</div>
                      <div className="text-[10px] text-red-600 mt-0.5">solo los que se cargaron a crédito con David</div>
                    </div>
                    <div className="text-lg font-black text-red-900">{fmtGs(debitos.totalViatico)}</div>
                  </div>
                </div>
                <div className="bg-white rounded-lg p-3 border border-red-200">
                  <div className="flex justify-between items-baseline">
                    <div>
                      <div className="text-xs uppercase font-bold text-red-700">🚛 Fletes con camión TL</div>
                      <div className="text-[10px] text-red-600 mt-0.5">{debitos.viajesConCamionTL.length} viajes · flete completo</div>
                    </div>
                    <div className="text-lg font-black text-red-900">{fmtGs(debitos.debeFletesTL)}</div>
                  </div>
                </div>
                {debitos.estadiasConCamionTL > 0 && (
                  <div className="bg-white rounded-lg p-3 border border-red-200">
                    <div className="flex justify-between items-baseline">
                      <div>
                        <div className="text-xs uppercase font-bold text-red-700">🕐 Estadías con camión TL</div>
                        <div className="text-[10px] text-red-600 mt-0.5">le paso al 100% lo que cobré al cliente</div>
                      </div>
                      <div className="text-lg font-black text-red-900">{fmtGs(debitos.estadiasConCamionTL)}</div>
                    </div>
                  </div>
                )}
                <div className="bg-red-600 text-white rounded-lg p-4 mt-4">
                  <div className="text-xs uppercase font-bold opacity-90">TOTAL DEBO</div>
                  <div className="text-3xl font-black">{fmtGs(debitos.total)}</div>
                </div>
              </div>
            </div>
            <div className="bg-green-50 border-2 border-green-300 rounded-2xl p-5 shadow-card">
              <div className="flex items-center gap-2 mb-4">
                <ArrowDownLeft className="w-5 h-5 text-green-600" />
                <h2 className="text-lg font-black text-green-900">💰 DAVID ME DEBE</h2>
              </div>
              <div className="space-y-3">
                <div className="bg-white rounded-lg p-3 border border-green-200">
                  <div className="flex justify-between items-baseline">
                    <div>
                      <div className="text-xs uppercase font-bold text-green-700">🚛 Fletes hechos PARA TL</div>
                      <div className="text-[10px] text-green-600 mt-0.5">{creditos.viajesParaTL.length} viajes · con mis camiones</div>
                    </div>
                    <div className="text-lg font-black text-green-900">{fmtGs(creditos.totalFletesParaTL)}</div>
                  </div>
                </div>
                <div className="bg-white rounded-lg p-3 border border-green-200">
                  <div className="flex justify-between items-baseline">
                    <div>
                      <div className="text-xs uppercase font-bold text-green-700">💰 Comisión 5%</div>
                      <div className="text-[10px] text-green-600 mt-0.5">sobre fletes con camiones TL</div>
                    </div>
                    <div className="text-lg font-black text-green-900">{fmtGs(creditos.totalComisionRecibida)}</div>
                  </div>
                </div>
                <div className="bg-white rounded-lg p-3 border border-green-200">
                  <div className="flex justify-between items-baseline">
                    <div>
                      <div className="text-xs uppercase font-bold text-green-700">💵 Pagos viáticos en efectivo</div>
                      <div className="text-[10px] text-green-600 mt-0.5">{pagosViatico.length} {pagosViatico.length === 1 ? "pago semanal" : "pagos semanales"} en esta quincena</div>
                    </div>
                    <div className="text-lg font-black text-green-900">{fmtGs(creditos.totalPagosViatico)}</div>
                  </div>
                </div>
                {creditos.estadiasParaTL > 0 && (
                  <div className="bg-white rounded-lg p-3 border border-green-200">
                    <div className="flex justify-between items-baseline">
                      <div>
                        <div className="text-xs uppercase font-bold text-green-700">🕐 Estadías cobradas a TL</div>
                        <div className="text-[10px] text-green-600 mt-0.5">le facturo al 100% las estadías con mis camiones</div>
                      </div>
                      <div className="text-lg font-black text-green-900">{fmtGs(creditos.estadiasParaTL)}</div>
                    </div>
                  </div>
                )}
                <div className="bg-green-600 text-white rounded-lg p-4 mt-4">
                  <div className="text-xs uppercase font-bold opacity-90">TOTAL ME DEBE</div>
                  <div className="text-3xl font-black">{fmtGs(creditos.total)}</div>
                </div>
              </div>
            </div>
          </div>
          <div className="bg-gradient-to-br from-teus-text_dark to-gray-900 text-white rounded-2xl p-6 shadow-2xl mb-6">
            <div className="text-xs uppercase tracking-widest opacity-70 mb-3">🎯 NETEO FINAL</div>
            <div className="grid grid-cols-3 gap-4 items-center">
              <div>
                <div className="text-xs opacity-70">DEBO A DAVID</div>
                <div className="text-2xl font-black text-red-300">{fmtGs(debitos.total)}</div>
              </div>
              <div>
                <div className="text-xs opacity-70">(−) DAVID ME DEBE</div>
                <div className="text-2xl font-black text-green-300">{fmtGs(creditos.total)}</div>
              </div>
              <div className={`p-4 rounded-xl ${neto >= 0 ? "bg-red-500" : "bg-green-500"}`}>
                <div className="text-xs opacity-90 font-bold uppercase">
                  {neto >= 0 ? "➡️ YO LE PAGO A DAVID" : "⬅️ DAVID ME PAGA A MÍ"}
                </div>
                <div className="text-3xl font-black">{fmtGs(Math.abs(neto))}</div>
              </div>
            </div>
          </div>
          <details className="bg-teus-card_light border border-teus-border_light rounded-xl mb-4 shadow-card">
            <summary className="cursor-pointer px-5 py-3 font-bold text-teus-text_dark hover:bg-teus-bg_soft">
              📋 Detalle: {debitos.viajesConCamionPropio.length} viajes con camión propio (los NO-TL están en gris — no cuentan con David)
            </summary>
            <div className="overflow-x-auto p-3">
              <table className="w-full text-xs">
                <thead className="bg-teus-bg_soft">
                  <tr>
                    <th className="text-left p-2">Fecha</th>
                    <th className="text-left p-2">Cliente</th>
                    <th className="text-left p-2">Ruta</th>
                    <th className="text-left p-2">Chofer</th>
                    <th className="text-left p-2">Proveedor combustible</th>
                    <th className="text-right p-2">Litros</th>
                    <th className="text-right p-2">Combustible</th>
                    <th className="text-right p-2">Viático</th>
                    <th className="text-right p-2">Insumos</th>
                  </tr>
                </thead>
                <tbody>
                  {debitos.viajesConCamionPropio.map(v => {
                    const esDavid = esProveedorDavid(v.proveedor_combustible?.nombre);
                    const rowClass = esDavid ? "" : "opacity-50";
                    const costClass = esDavid ? "text-red-600 font-bold" : "text-gray-400 line-through";
                    const viaticoClass = v.viatico_pagado_personal
                      ? "text-gray-400 line-through"
                      : "text-red-600 font-bold";
                    return (
                      <tr key={v.id} className={`border-t border-teus-border_light ${rowClass}`}>
                        <td className="p-2">{fmtFecha(v.fecha)}</td>
                        <td className="p-2">{v.cliente?.nombre || "-"}</td>
                        <td className="p-2">{v.origen}→{v.destino}</td>
                        <td className="p-2 font-semibold">{v.chofer?.nombre_completo || "-"}</td>
                        <td className="p-2">
                          {v.proveedor_combustible?.nombre || <span className="text-gray-400">(sin proveedor)</span>}
                          {esDavid && <span className="ml-1 text-[10px] bg-red-100 text-red-700 px-1 rounded font-bold">TL</span>}
                        </td>
                        <td className="p-2 text-right">{v.litros}</td>
                        <td className={`p-2 text-right ${costClass}`}>{fmtGs(v.costo_combustible)}</td>
                        <td className={`p-2 text-right ${viaticoClass}`}>
                          {fmtGs(v.viatico)}
                          {v.viatico_pagado_personal && (v.viatico || 0) > 0 && (
                            <span className="ml-1 text-[9px] bg-gray-200 text-gray-700 px-1 rounded font-bold no-underline">bolsillo</span>
                          )}
                        </td>
                        <td className={`p-2 text-right ${costClass}`}>{fmtGs(v.insumos_estacion_monto || 0)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </details>
          {recargasCombustible.length > 0 && (
            <details className="bg-teus-card_light border border-teus-border_light rounded-xl mb-4 shadow-card">
              <summary className="cursor-pointer px-5 py-3 font-bold text-teus-text_dark hover:bg-teus-bg_soft">
                ⛽ Detalle: {recargasCombustible.length} recargas de combustible sueltas (los NO-TL están en gris)
              </summary>
              <div className="overflow-x-auto p-3">
                <table className="w-full text-xs">
                  <thead className="bg-teus-bg_soft">
                    <tr>
                      <th className="text-left p-2">Fecha</th>
                      <th className="text-left p-2">Proveedor</th>
                      <th className="text-left p-2">Observación</th>
                      <th className="text-right p-2">Litros</th>
                      <th className="text-right p-2">Gs/L</th>
                      <th className="text-right p-2">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recargasCombustible.map(r => {
                      const esDavid = esProveedorDavid(r.proveedor?.nombre);
                      const rowClass = esDavid ? "" : "opacity-50";
                      const costClass = esDavid ? "text-red-600 font-bold" : "text-gray-400 line-through";
                      return (
                        <tr key={r.id} className={`border-t border-teus-border_light ${rowClass}`}>
                          <td className="p-2">{fmtFecha(r.fecha)}</td>
                          <td className="p-2">
                            {r.proveedor?.nombre || <span className="text-gray-400">(sin proveedor)</span>}
                            {esDavid && <span className="ml-1 text-[10px] bg-red-100 text-red-700 px-1 rounded font-bold">TL</span>}
                          </td>
                          <td className="p-2">{r.observacion || "-"}</td>
                          <td className="p-2 text-right">{r.litros}</td>
                          <td className="p-2 text-right">{fmtGs(r.gs_por_litro)}</td>
                          <td className={`p-2 text-right ${costClass}`}>{fmtGs(r.monto_total)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </details>
          )}
          {pagosViatico.length > 0 && (
            <details className="bg-teus-card_light border border-teus-border_light rounded-xl mb-4 shadow-card">
              <summary className="cursor-pointer px-5 py-3 font-bold text-teus-text_dark hover:bg-teus-bg_soft">
                📋 Detalle: {pagosViatico.length} pagos de viáticos en efectivo (esta quincena)
              </summary>
              <div className="overflow-x-auto p-3">
                <table className="w-full text-xs">
                  <thead className="bg-teus-bg_soft">
                    <tr>
                      <th className="text-left p-2">Fecha pago</th>
                      <th className="text-left p-2">Semana pagada</th>
                      <th className="text-left p-2">Notas</th>
                      <th className="text-right p-2">Monto</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagosViatico.map(p => (
                      <tr key={p.id} className="border-t border-teus-border_light">
                        <td className="p-2">{fmtFecha(p.fecha_pago)}</td>
                        <td className="p-2">Lun {fmtFecha(p.semana_inicio)}</td>
                        <td className="p-2">{p.notas || "-"}</td>
                        <td className="p-2 text-right font-bold text-green-600">{fmtGs(p.monto)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          )}
          {creditos.viajesParaTL.length > 0 && (
            <details className="bg-teus-card_light border border-teus-border_light rounded-xl mb-4 shadow-card">
              <summary className="cursor-pointer px-5 py-3 font-bold text-teus-text_dark hover:bg-teus-bg_soft">
                📋 Detalle: {creditos.viajesParaTL.length} fletes hechos PARA David
              </summary>
              <div className="overflow-x-auto p-3">
                <table className="w-full text-xs">
                  <thead className="bg-teus-bg_soft">
                    <tr>
                      <th className="text-left p-2">Fecha</th>
                      <th className="text-left p-2">Contenedor</th>
                      <th className="text-left p-2">Ruta</th>
                      <th className="text-left p-2">Chofer</th>
                      <th className="text-right p-2">Flete</th>
                      <th className="text-right p-2">Estadía</th>
                    </tr>
                  </thead>
                  <tbody>
                    {creditos.viajesParaTL.map(v => (
                      <tr key={v.id} className="border-t border-teus-border_light">
                        <td className="p-2">{fmtFecha(v.fecha)}</td>
                        <td className="p-2 font-mono">{v.nro_contenedor || "-"}</td>
                        <td className="p-2">{v.origen}→{v.destino}</td>
                        <td className="p-2 font-semibold">{v.chofer?.nombre_completo || "-"}</td>
                        <td className="p-2 text-right font-bold text-green-600">{fmtGs(v.precio_flete)}</td>
                        <td className="p-2 text-right font-bold text-green-600">{fmtGs(v.ingresos_extras_monto || 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          )}
          {debitos.viajesConCamionTL.length > 0 && (
            <details className="bg-teus-card_light border border-teus-border_light rounded-xl shadow-card">
              <summary className="cursor-pointer px-5 py-3 font-bold text-teus-text_dark hover:bg-teus-bg_soft">
                📋 Detalle: {debitos.viajesConCamionTL.length} fletes con camión de David
              </summary>
              <div className="overflow-x-auto p-3">
                <table className="w-full text-xs">
                  <thead className="bg-teus-bg_soft">
                    <tr>
                      <th className="text-left p-2">Fecha</th>
                      <th className="text-left p-2">Cliente</th>
                      <th className="text-left p-2">Chofer TL</th>
                      <th className="text-left p-2">Ruta</th>
                      <th className="text-right p-2">Flete pagado</th>
                      <th className="text-right p-2">Comisión 5%</th>
                      <th className="text-right p-2">Estadía</th>
                      <th className="text-right p-2">Debo neto</th>
                    </tr>
                  </thead>
                  <tbody>
                    {debitos.viajesConCamionTL.map(v => {
                      const pagado = v.precio_pagado_al_externo || v.precio_flete || 0;
                      const com = v.comision_recibida || 0;
                      const est = v.ingresos_extras_monto || 0;
                      return (
                        <tr key={v.id} className="border-t border-teus-border_light">
                          <td className="p-2">{fmtFecha(v.fecha)}</td>
                          <td className="p-2">{v.cliente?.nombre || "-"}</td>
                          <td className="p-2 font-semibold">{v.chofer_externo_nombre || "-"}</td>
                          <td className="p-2">{v.origen}→{v.destino}</td>
                          <td className="p-2 text-right">{fmtGs(pagado)}</td>
                          <td className="p-2 text-right text-green-600">{fmtGs(com)}</td>
                          <td className="p-2 text-right text-red-600">{fmtGs(est)}</td>
                          <td className="p-2 text-right font-bold text-red-600">{fmtGs(pagado - com + est)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </details>
          )}
        </>
      )}
    </div>
  );
}
