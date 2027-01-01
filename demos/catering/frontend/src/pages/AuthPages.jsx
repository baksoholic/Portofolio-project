import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useAuth } from "@/components/auth/ClerkAuthProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { errMsg } from "@/lib/api";

function Shell({ children }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-white">
      <div className="hidden lg:flex relative bg-emerald-900 text-white p-12 flex-col justify-between overflow-hidden">
        <img src="/img/kitchen.jpg" alt="" className="absolute inset-0 w-full h-full object-cover opacity-25" />
        <div className="relative">
          <div className="inline-flex items-center rounded-lg bg-white px-3 py-2 shadow-sm">
            <img src="/img/msj-logo.png" alt="NCD Catering" className="h-10 w-auto object-contain" />
          </div>
          <div className="gold-rule w-16 mt-3" />
        </div>
        <div className="relative max-w-md">
          <h2 className="text-3xl font-semibold leading-tight">Portal internal Nusantara Catering Demo</h2>
          <p className="mt-3 text-emerald-100">Kelola belanja harian, pengiriman, invoice, kas, piutang, dan stok logistik dalam satu sistem.</p>
        </div>
      </div>
      <div className="flex flex-col items-center justify-center p-6">
        <Link to="/" className="self-start lg:self-center mb-6 text-sm text-slate-600 inline-flex items-center gap-1 hover:text-emerald-700" data-testid="back-home-link">
          <ArrowLeft className="h-4 w-4" /> Kembali ke beranda
        </Link>
        <div className="w-full max-w-sm border border-slate-200 rounded-xl p-6 shadow-sm bg-white">
          {children}
        </div>
      </div>
    </div>
  );
}

export function SignInPage() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await signIn(email, password);
      navigate("/admin", { replace: true });
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Shell>
      <h1 className="text-xl font-semibold text-slate-900">Masuk ke Portal NCD</h1>
      <p className="text-sm text-slate-500 mt-1">Gunakan email dan password akun Anda.</p>
      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin.catering@educatech.my.id" required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required />
        </div>
        {error && <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">{error}</div>}
        <Button type="submit" disabled={loading} className="w-full bg-emerald-700 hover:bg-emerald-800">
          {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
          Masuk
        </Button>
      </form>
      <p className="mt-4 text-xs text-slate-500 text-center">
        Belum punya akun?{" "}
        <Link to="/sign-up" className="text-emerald-700 font-medium hover:underline">Daftar</Link>
      </p>
    </Shell>
  );
}

export function SignUpPage() {
  const { signUp } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await signUp(name, email, password);
      navigate("/admin", { replace: true });
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Shell>
      <h1 className="text-xl font-semibold text-slate-900">Daftar Akun Baru</h1>
      <p className="text-sm text-slate-500 mt-1">Akun baru menunggu persetujuan Admin untuk akses menu.</p>
      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="name">Nama Lengkap</Label>
          <Input id="name" type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama Anda" required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@email.com" required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Password (min. 6 karakter)</Label>
          <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={6} placeholder="••••••••" required />
        </div>
        {error && <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">{error}</div>}
        <Button type="submit" disabled={loading} className="w-full bg-emerald-700 hover:bg-emerald-800">
          {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
          Daftar
        </Button>
      </form>
      <p className="mt-4 text-xs text-slate-500 text-center">
        Sudah punya akun?{" "}
        <Link to="/sign-in" className="text-emerald-700 font-medium hover:underline">Masuk</Link>
      </p>
    </Shell>
  );
}
