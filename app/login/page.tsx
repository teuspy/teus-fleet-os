"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import { Lock, Mail, Loader2 } from "lucide-react";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) throw error;
      router.push("/dashboard");
      router.refresh();
    } catch (err: any) {
      // Mensaje de error amigable en español
      const raw = err.message || "Error inesperado";
      let mensaje = raw;
      if (raw.toLowerCase().includes("invalid login credentials")) {
        mensaje = "Email o contraseña incorrectos.";
      } else if (raw.toLowerCase().includes("email not confirmed")) {
        mensaje = "Este email aún no fue confirmado. Contactá al administrador.";
      } else if (raw.toLowerCase().includes("failed to fetch")) {
        mensaje = "No se pudo conectar con el servidor. Revisá tu conexión e intentá de nuevo.";
      }
      setError(mensaje);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-gradient-to-br from-teus-bg via-teus-bg-2 to-teus-bg">
      <div className="w-full max-w-md animate-fade-in">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-block mb-3">
            <Image
              src="/logo-teus-blanco.png"
              alt="TEUS - End to end logistics"
              width={200}
              height={70}
              priority
              className="h-auto w-[200px] object-contain mx-auto"
            />
          </div>
          <p className="text-xs text-teus-text-dim tracking-[4px] uppercase mt-3">
            End to end logistics
          </p>
        </div>

        {/* Card */}
        <div className="bg-gradient-to-br from-teus-card to-teus-card-2 border border-teus-border rounded-2xl p-8 shadow-2xl animate-slide-up">
          <h2 className="text-xl font-bold mb-1 text-white">
            Iniciar sesión
          </h2>
          <p className="text-sm text-teus-text-dim mb-6">
            Ingresá a tu panel de flota
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-teus-text-dim uppercase tracking-wider">
                Email
              </label>
              <div className="relative mt-1">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-teus-text-dim" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  placeholder="tu@empresa.com"
                  className="w-full bg-teus-bg/50 border border-teus-border rounded-lg px-10 py-3 text-sm text-white placeholder-teus-text-dim/50 focus:outline-none focus:border-teus-accent transition"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-teus-text-dim uppercase tracking-wider">
                Contraseña
              </label>
              <div className="relative mt-1">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-teus-text-dim" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className="w-full bg-teus-bg/50 border border-teus-border rounded-lg px-10 py-3 text-sm text-white placeholder-teus-text-dim/50 focus:outline-none focus:border-teus-accent transition"
                />
              </div>
            </div>

            {error && (
              <div className="text-sm px-3 py-2 rounded-lg border bg-teus-danger/10 border-teus-danger/30 text-teus-danger">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-teus-accent to-teus-accent-2 text-teus-bg font-bold py-3 rounded-lg shadow-lg shadow-teus-accent/30 hover:shadow-teus-accent/50 transition-all duration-200 hover:-translate-y-0.5 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              Ingresar
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-teus-border text-center">
            <p className="text-xs text-teus-text-dim/70">
              Acceso privado · Sistema interno de TEUS Logistics
            </p>
          </div>
        </div>

        <div className="text-center mt-6 text-xs text-teus-text-dim tracking-widest">
          TEUS FLEET OS · v1.0
        </div>
      </div>
    </div>
  );
}
