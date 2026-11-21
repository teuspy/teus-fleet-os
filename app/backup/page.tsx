"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useUserRole } from "@/lib/supabase/useUserRole";
import { Database, Download, ShieldCheck, Loader2, AlertCircle, CheckCircle2, Calendar } from "lucide-react";

type UltimoBackup = {
  fecha: string;
  hora: string;
};

export default function BackupPage() {
  const supabase = createClient();
  const router = useRouter();
  const { isAdmin, loading: rolLoading } = useUserRole();

  const [generando, setGenerando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ultimoBackup, setUltimoBackup] = useState<UltimoBackup | null>(null);
  const [tamanoEstimadoMb, setTamanoEstimadoMb] = useState<string | null>(null);

  // Redirige al coordinador si intenta entrar directo a /backup
  useEffect(() => {
    if (!rolLoading && !isAdmin) {
      router.replace("/hojas-de-ruta");
    }
  }, [rolLoading, isAdmin, router]);

  // Carga la fecha del último backup desde localStorage
  useEffect(() => {
    const stored = localStorage.getItem("teus_ultimo_backup");
    if (stored) {
      try {
        setUltimoBackup(JSON.parse(stored));
      } catch {}
    }
  }, []);

  async function descargarBackup() {
    setGenerando(true);
    setError(null);

    try {
      // 1. Llamar a la función Postgres que vuelca toda la base como JSON
      const { data, error: rpcError } = await supabase.rpc("backup_full_database");

      if (rpcError) {
        throw new Error(rpcError.message);
      }

      if (!data) {
        throw new Error("La base no devolvió datos.");
      }

      // 2. Convertir a texto JSON con formato legible
      const jsonString = JSON.stringify(data, null, 2);

      // 3. Calcular tamaño en MB
      const sizeInMB = (new Blob([jsonString]).size / (1024 * 1024)).toFixed(2);
      setTamanoEstimadoMb(sizeInMB);

      // 4. Armar el nombre del archivo con fecha/hora
      const now = new Date();
      const yyyy = now.getFullYear();
      const mm = String(now.getMonth() + 1).padStart(2, "0");
      const dd = String(now.getDate()).padStart(2, "0");
      const hh = String(now.getHours()).padStart(2, "0");
      const min = String(now.getMinutes()).padStart(2, "0");
      const filename = `teus-backup-${yyyy}-${mm}-${dd}-${hh}${min}.json`;

      // 5. Disparar descarga en el navegador
      const blob = new Blob([jsonString], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      // 6. Guardar en localStorage la fecha del último backup
      const nuevoUltimo: UltimoBackup = {
        fecha: `${dd}/${mm}/${yyyy}`,
        hora: `${hh}:${min}`,
      };
      localStorage.setItem("teus_ultimo_backup", JSON.stringify(nuevoUltimo));
      setUltimoBackup(nuevoUltimo);
    } catch (err: any) {
      setError(err.message || "Error al generar el backup");
    } finally {
      setGenerando(false);
    }
  }

  if (rolLoading) {
    return (
      <div className="px-8 py-6">
        <div className="text-teus-text_muted">Cargando...</div>
      </div>
    );
  }

  if (!isAdmin) return null;

  return (
    <div className="px-8 py-6 pb-16 max-w-4xl">
      {/* HEADER */}
      <div className="mb-6">
        <h1 className="text-3xl font-black tracking-tight text-teus-text_dark flex items-center gap-3">
          <Database className="w-8 h-8 text-teus-accent" />
          Respaldo de datos
        </h1>
        <p className="text-sm text-teus-text_muted mt-1">
          Descargá un respaldo completo de todo el sistema en un solo archivo
        </p>
      </div>

      {/* CARD PRINCIPAL */}
      <div className="bg-teus-card_light border border-teus-border_light rounded-2xl p-8 shadow-card mb-6">
        <div className="flex items-start gap-4 mb-6">
          <div className="w-14 h-14 rounded-xl bg-teus-accent/10 flex items-center justify-center flex-shrink-0">
            <ShieldCheck className="w-8 h-8 text-teus-accent" />
          </div>
          <div className="flex-1">
            <h2 className="text-xl font-bold text-teus-text_dark mb-2">
              Backup completo del sistema
            </h2>
            <p className="text-sm text-teus-text_muted leading-relaxed">
              Con un solo clic descargás un archivo con <strong>TODA</strong> tu base de datos:
              viajes, facturas, cheques, hojas de ruta, mantenimientos, habilitaciones,
              informes de flota, choferes, vehículos, clientes, proveedores, y todo lo demás.
              Guardalo en Google Drive para dormir tranquilo.
            </p>
          </div>
        </div>

        {/* ESTADO */}
        {ultimoBackup ? (
          <div className="bg-teus-success-light border border-teus-success/30 rounded-lg p-3 mb-6 flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-teus-success flex-shrink-0" />
            <div className="text-sm text-teus-text_dark">
              <strong>Último backup descargado:</strong> {ultimoBackup.fecha} a las {ultimoBackup.hora} hs
              {tamanoEstimadoMb && (
                <span className="text-teus-text_muted ml-2">· {tamanoEstimadoMb} MB</span>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mb-6 flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-amber-700 flex-shrink-0" />
            <div className="text-sm text-amber-900">
              <strong>No hay backups recientes.</strong> Descargá el primero ahora.
            </div>
          </div>
        )}

        {/* BOTÓN PRINCIPAL */}
        <button
          onClick={descargarBackup}
          disabled={generando}
          className="w-full bg-teus-accent hover:bg-teus-accent-2 disabled:opacity-60 text-white px-6 py-4 rounded-xl text-base font-bold flex items-center justify-center gap-3 shadow-accent-glow transition-all hover:-translate-y-0.5"
        >
          {generando ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Generando backup, esperá unos segundos...
            </>
          ) : (
            <>
              <Download className="w-5 h-5" />
              Descargar backup completo
            </>
          )}
        </button>

        {error && (
          <div className="mt-4 bg-teus-danger-light border border-teus-danger/30 rounded-lg p-3 text-sm text-teus-danger">
            <strong>Error:</strong> {error}
          </div>
        )}
      </div>

      {/* INSTRUCCIONES */}
      <div className="bg-teus-card_light border border-teus-border_light rounded-2xl p-6 shadow-card mb-6">
        <h3 className="text-lg font-bold text-teus-text_dark mb-4 flex items-center gap-2">
          <Calendar className="w-5 h-5 text-teus-accent" />
          Rutina semanal recomendada (5 min los lunes)
        </h3>
        <ol className="space-y-3 text-sm text-teus-text_dark">
          <li className="flex gap-3">
            <span className="bg-teus-accent text-white rounded-full w-6 h-6 flex items-center justify-center flex-shrink-0 text-xs font-bold">1</span>
            <span>Cada <strong>lunes a la mañana</strong>, entrá a esta página y tocá el botón verde de arriba.</span>
          </li>
          <li className="flex gap-3">
            <span className="bg-teus-accent text-white rounded-full w-6 h-6 flex items-center justify-center flex-shrink-0 text-xs font-bold">2</span>
            <span>Se va a descargar un archivo <code className="bg-teus-hover_light px-1.5 py-0.5 rounded font-mono text-xs">teus-backup-AAAA-MM-DD.json</code></span>
          </li>
          <li className="flex gap-3">
            <span className="bg-teus-accent text-white rounded-full w-6 h-6 flex items-center justify-center flex-shrink-0 text-xs font-bold">3</span>
            <span>Abrí <strong>Google Drive</strong> (con tu cuenta joselo@teuspy.com).</span>
          </li>
          <li className="flex gap-3">
            <span className="bg-teus-accent text-white rounded-full w-6 h-6 flex items-center justify-center flex-shrink-0 text-xs font-bold">4</span>
            <span>Creá una carpeta "<strong>TEUS Backups</strong>" si no existe. Arrastrá el archivo adentro.</span>
          </li>
          <li className="flex gap-3">
            <span className="bg-teus-accent text-white rounded-full w-6 h-6 flex items-center justify-center flex-shrink-0 text-xs font-bold">5</span>
            <span>Cada <strong>2 meses</strong>, borrá los backups más viejos para no acumular. Quedate con los últimos 8.</span>
          </li>
        </ol>
      </div>

      {/* QUÉ HACER SI PASA ALGO */}
      <div className="bg-blue-50 border border-blue-200 rounded-2xl p-6">
        <h3 className="text-lg font-bold text-blue-900 mb-2 flex items-center gap-2">
          🚨 ¿Qué hacer si pasa algo grave?
        </h3>
        <p className="text-sm text-blue-900 leading-relaxed">
          Si en algún momento <strong>se corrompen datos, se borra algo sin querer o la base
          tiene problemas</strong>, lo que hacés es:
        </p>
        <ol className="space-y-1 text-sm text-blue-900 mt-3 list-decimal list-inside">
          <li>Buscás en Google Drive el <strong>último backup bueno</strong>.</li>
          <li>Me lo pasás (adjuntando el <code className="bg-white px-1.5 py-0.5 rounded font-mono text-xs">.json</code>).</li>
          <li>Yo te restauro el sistema en aproximadamente <strong>10-15 minutos</strong>.</li>
          <li>Volvés a trabajar como si nada hubiera pasado.</li>
        </ol>
        <p className="text-sm text-blue-900 mt-3 italic">
          Por eso es tan importante <strong>no saltearse ningún lunes.</strong> Un backup de hace
          8 días es mejor que no tener nada, pero perderías esos 8 días de datos cargados.
        </p>
      </div>
    </div>
  );
}
