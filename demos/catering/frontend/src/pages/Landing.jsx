import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import {
  ShieldCheck, Clock, Salad, BadgeCheck, FileCheck2, Factory, UtensilsCrossed, Coffee, MessageCircle, Phone, Mail, MapPin, LogIn, Menu, X, Loader2,
} from "lucide-react";
import { API } from "@/lib/api";
import { waLink } from "@/lib/format";

const SERVICES = [
  { icon: Factory, title: "Katering Pabrik & Korporat", text: "Kontrak makan harian untuk karyawan pabrik dan kantor, terjadwal per shift dan per line produksi." },
  { icon: UtensilsCrossed, title: "Katering Harian", text: "Paket makan siang dan makan malam dengan menu berganti setiap hari, dikirim dalam kondisi hangat." },
  { icon: Coffee, title: "Snack & Paket Lembur", text: "Snack box dan makanan untuk lembur, rapat, hingga acara internal perusahaan." },
];
const ADVANTAGES = [
  { icon: ShieldCheck, title: "Higienis & terkontrol", text: "Dapur bersih dengan bahan segar yang dibelanjakan setiap hari." },
  { icon: Clock, title: "Tepat waktu per shift", text: "Armada sendiri memastikan makanan tiba sebelum jam istirahat." },
  { icon: Salad, title: "Menu bergizi bervariasi", text: "Komposisi nasi, lauk, sayur, dan buah yang seimbang." },
  { icon: FileCheck2, title: "Tagihan rapi & transparan", text: "Rekap porsi harian dan invoice resmi per periode." },
];
const GALLERY = [
  { src: "/img/menu5.jpg", title: "Nasi Paket Nusantara" },
  { src: "/img/menu2.jpg", title: "Nasi Ayam Bumbu" },
  { src: "/img/menu3.jpg", title: "Nasi Tumpeng Mini" },
  { src: "/img/menu4.jpg", title: "Nasi Bakar Komplit" },
  { src: "/img/menu1.jpg", title: "Prasmanan Korporat" },
  { src: "/img/menu6.jpg", title: "Snack Box" },
];
const CLIENTS = ["Ecotech / Shinsung", "Asahi", "Oh Sung"];

function Nav({ wa }) {
  const [open, setOpen] = useState(false);
  const links = [["#profil", "Profil"], ["#layanan", "Layanan"], ["#menu", "Menu"], ["#klien", "Klien"], ["#kontak", "Kontak"]];
  return (
    <header className="fixed top-0 inset-x-0 z-30 bg-white/95 border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-5 lg:px-8 h-16 flex items-center justify-between">
        <a href="#top" className="flex items-center gap-3" data-testid="landing-logo">
          <img src="/img/msj-logo.png" alt="NCD Catering" className="h-10 w-auto object-contain" />
          <span className="hidden sm:block text-sm font-semibold text-slate-800 leading-tight">CV Mandiri<br />Senang Jaya</span>
        </a>
        <nav className="hidden md:flex items-center gap-7 text-sm text-slate-600">
          {links.map(([h, l]) => <a key={h} href={h} className="hover:text-emerald-700 transition-colors" data-testid={`landing-nav-${l.toLowerCase()}`}>{l}</a>)}
        </nav>
        <div className="flex items-center gap-2">
          <Link to="/admin" data-testid="staff-login-btn" className="inline-flex items-center gap-2 h-10 px-4 rounded-md bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 transition-colors">
            <LogIn className="h-4 w-4" /> <span className="hidden sm:inline">Login Staff/Admin</span><span className="sm:hidden">Login</span>
          </Link>
          <button className="md:hidden h-10 w-10 grid place-items-center" onClick={() => setOpen(!open)} aria-label="Menu" data-testid="landing-menu-btn">
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>
      {open && (
        <div className="md:hidden border-t border-slate-200 bg-white px-5 py-3 flex flex-col">
          {links.map(([h, l]) => <a key={h} href={h} onClick={() => setOpen(false)} className="py-2.5 text-slate-700">{l}</a>)}
        </div>
      )}
    </header>
  );
}

function Hero({ profile, wa }) {
  return (
    <section id="top" className="relative pt-16 min-h-[88vh] flex items-center bg-emerald-950 overflow-hidden">
      <img src="/img/hero.jpg" alt="Prasmanan katering NCD" className="absolute inset-0 w-full h-full object-cover opacity-40" />
      <div className="absolute inset-0 bg-gradient-to-r from-emerald-950 via-emerald-950/80 to-transparent" />
      <div className="relative max-w-7xl mx-auto px-5 lg:px-8 py-20 w-full">
        <div className="max-w-2xl reveal">
          <div className="inline-flex items-center gap-2 text-amber-300 text-sm font-medium"><BadgeCheck className="h-4 w-4" /> Katering pabrik & korporat</div>
          <h1 className="mt-5 text-4xl sm:text-5xl lg:text-6xl font-semibold text-white leading-[1.08] tracking-tight" data-testid="hero-title">
            Makan sehat setiap shift, <span className="text-amber-300">tepat waktu</span> setiap hari.
          </h1>
          <p className="mt-6 text-base md:text-lg text-emerald-50/90 max-w-xl">{profile.tagline}</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <a href={wa || "#kontak"} target={wa ? "_blank" : undefined} rel="noreferrer" data-testid="hero-whatsapp-btn"
              className="inline-flex items-center gap-2 h-12 px-6 rounded-md bg-amber-600 text-white font-medium hover:bg-amber-700 transition-colors">
              <MessageCircle className="h-5 w-5" /> Pesan via WhatsApp
            </a>
            <a href="#kontak" data-testid="hero-contact-btn" className="inline-flex items-center h-12 px-6 rounded-md border border-white/40 text-white font-medium hover:bg-white/10 transition-colors">
              Minta penawaran
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

function Profile({ profile }) {
  return (
    <section id="profil" className="scroll-mt-16 py-24 bg-white">
      <div className="max-w-7xl mx-auto px-5 lg:px-8 grid lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-5">
          <img src="/img/kitchen.jpg" alt="Dapur NCD" className="w-full aspect-[4/5] object-cover rounded-lg" />
        </div>
        <div className="lg:col-span-7">
          <div className="gold-rule w-14" />
          <h2 className="mt-5 text-3xl md:text-4xl font-semibold text-slate-900 tracking-tight">Tentang {profile.company_name}</h2>
          <p className="mt-6 text-slate-600 leading-relaxed text-base md:text-lg" data-testid="about-text">{profile.about}</p>
          <div className="mt-10 grid sm:grid-cols-2 gap-6">
            {ADVANTAGES.map((a) => (
              <div key={a.title} className="flex gap-4">
                <a.icon className="h-6 w-6 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-slate-900">{a.title}</div>
                  <p className="text-sm text-slate-600 mt-1">{a.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Services() {
  return (
    <section id="layanan" className="scroll-mt-16 py-24 bg-slate-50">
      <div className="max-w-7xl mx-auto px-5 lg:px-8">
        <h2 className="text-3xl md:text-4xl font-semibold text-slate-900 tracking-tight max-w-xl">Layanan katering untuk operasional perusahaan Anda</h2>
        <div className="mt-12 grid md:grid-cols-3 gap-6">
          {SERVICES.map((s) => (
            <div key={s.title} className="bg-white border border-slate-200 rounded-lg p-7 hover:border-emerald-600 transition-colors" data-testid="service-card">
              <s.icon className="h-8 w-8 text-amber-700" />
              <h3 className="mt-6 text-lg font-semibold text-slate-900">{s.title}</h3>
              <p className="mt-2 text-slate-600 text-sm leading-relaxed">{s.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Gallery() {
  return (
    <section id="menu" className="scroll-mt-16 py-24 bg-white">
      <div className="max-w-7xl mx-auto px-5 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <h2 className="text-3xl md:text-4xl font-semibold text-slate-900 tracking-tight">Galeri menu</h2>
          <p className="text-slate-600 max-w-md text-sm">Contoh sajian harian kami. Menu disusun bergilir dan dapat disesuaikan dengan kebutuhan perusahaan.</p>
        </div>
        <div className="mt-12 grid grid-cols-2 lg:grid-cols-3 gap-4">
          {GALLERY.map((g, i) => (
            <figure key={g.src} className={`group relative overflow-hidden rounded-lg ${i === 0 ? "lg:row-span-2" : ""}`} data-testid="gallery-item">
              <img src={g.src} alt={g.title} className="w-full h-full min-h-[180px] aspect-[4/3] object-cover group-hover:scale-105 transition-transform duration-500" />
              <figcaption className="absolute bottom-0 inset-x-0 p-4 bg-gradient-to-t from-black/70 to-transparent text-white text-sm font-medium">{g.title}</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

function Clients() {
  return (
    <section id="klien" className="scroll-mt-16 py-20 bg-emerald-900 text-white">
      <div className="max-w-7xl mx-auto px-5 lg:px-8">
        <h2 className="text-2xl md:text-3xl font-semibold tracking-tight">Dipercaya oleh</h2>
        <div className="mt-10 grid sm:grid-cols-3 gap-4">
          {CLIENTS.map((c) => (
            <div key={c} className="border border-emerald-700 rounded-lg h-24 grid place-items-center text-xl font-semibold text-emerald-50" data-testid="client-logo">{c}</div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Contact({ profile, wa }) {
  const [f, setF] = useState({ name: "", company: "", phone: "", portions: "", message: "" });
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await axios.post(`${API}/public/contact`, f);
      toast.success("Terima kasih! Tim kami akan segera menghubungi Anda.");
      setF({ name: "", company: "", phone: "", portions: "", message: "" });
    } catch {
      toast.error("Gagal mengirim. Pastikan nama, nomor telepon, dan pesan terisi.");
    } finally {
      setSaving(false);
    }
  };
  const inp = "w-full h-11 rounded-md border border-slate-300 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600";
  return (
    <section id="kontak" className="scroll-mt-16 py-24 bg-white">
      <div className="max-w-7xl mx-auto px-5 lg:px-8 grid lg:grid-cols-2 gap-14">
        <div>
          <div className="gold-rule w-14" />
          <h2 className="mt-5 text-3xl md:text-4xl font-semibold text-slate-900 tracking-tight">Pesan katering untuk perusahaan Anda</h2>
          <p className="mt-4 text-slate-600">Ceritakan jumlah karyawan, jadwal shift, dan lokasi. Kami kirimkan penawaran harga paket yang sesuai.</p>
          <ul className="mt-8 space-y-4 text-slate-700 text-sm">
            <li className="flex gap-3"><MapPin className="h-5 w-5 text-emerald-700" /> <span data-testid="contact-address">{profile.address}</span></li>
            <li className="flex gap-3"><Phone className="h-5 w-5 text-emerald-700" /> <span data-testid="contact-phone">{profile.phone}</span></li>
            <li className="flex gap-3"><Mail className="h-5 w-5 text-emerald-700" /> <span data-testid="contact-email">{profile.email}</span></li>
          </ul>
          {wa && (
            <a href={wa} target="_blank" rel="noreferrer" data-testid="contact-whatsapp-btn" className="mt-8 inline-flex items-center gap-2 h-12 px-6 rounded-md bg-emerald-700 text-white font-medium hover:bg-emerald-800">
              <MessageCircle className="h-5 w-5" /> Chat WhatsApp
            </a>
          )}
        </div>
        <form onSubmit={submit} className="bg-slate-50 border border-slate-200 rounded-lg p-6 md:p-8 grid sm:grid-cols-2 gap-4" data-testid="contact-form">
          <input required className={inp} placeholder="Nama lengkap" value={f.name} onChange={set("name")} data-testid="contact-name" />
          <input className={inp} placeholder="Nama perusahaan" value={f.company} onChange={set("company")} data-testid="contact-company" />
          <input required className={inp} placeholder="Nomor telepon / WhatsApp" value={f.phone} onChange={set("phone")} data-testid="contact-phone-input" />
          <input className={inp} placeholder="Perkiraan porsi per hari" value={f.portions} onChange={set("portions")} data-testid="contact-portions" />
          <textarea required rows={5} className="sm:col-span-2 w-full rounded-md border border-slate-300 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600" placeholder="Kebutuhan katering Anda" value={f.message} onChange={set("message")} data-testid="contact-message" />
          <button disabled={saving} className="sm:col-span-2 h-12 rounded-md bg-amber-600 text-white font-medium hover:bg-amber-700 disabled:opacity-60 inline-flex items-center justify-center gap-2" data-testid="contact-submit">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />} Kirim permintaan
          </button>
        </form>
      </div>
    </section>
  );
}

export default function Landing() {
  const [profile, setProfile] = useState({ company_name: "Nusantara Catering Demo", tagline: "", about: "" });
  useEffect(() => {
    axios.get(`${API}/public/profile`).then((r) => setProfile(r.data)).catch(() => {});
  }, []);
  const wa = waLink(profile.whatsapp, "Halo NCD, saya ingin memesan katering untuk perusahaan kami.");
  return (
    <div className="bg-white" data-testid="landing-page">
      <Nav wa={wa} />
      <Hero profile={profile} wa={wa} />
      <Profile profile={profile} />
      <Services />
      <Gallery />
      <Clients />
      <Contact profile={profile} wa={wa} />
      <footer className="bg-slate-950 text-slate-400 py-10 text-sm">
        <div className="max-w-7xl mx-auto px-5 lg:px-8 flex flex-col md:flex-row justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center rounded bg-white px-2 py-1">
              <img src="/img/msj-logo.png" alt="NCD Catering" className="h-6 w-auto object-contain" />
            </span>
            <span>{profile.company_name}</span>
          </div>
          <div>&copy; {new Date().getFullYear()} {profile.company_name}. Seluruh hak dilindungi.</div>
        </div>
      </footer>
    </div>
  );
}
