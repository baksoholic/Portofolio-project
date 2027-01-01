import random
import uuid
from datetime import date, datetime, timedelta, timezone

START = date(2026, 7, 1)


def nid():
    return str(uuid.uuid4())


def ts(i=0):
    return (datetime(2026, 7, 1, tzinfo=timezone.utc) + timedelta(seconds=i)).isoformat()


SETTINGS = {
    "key": "company",
    "company_name": "Nusantara Catering Demo",
    "short_name": "NCD",
    "tagline": "Katering pabrik & korporat yang higienis, tepat waktu, dan konsisten setiap hari.",
    "about": "Nusantara Catering Demo (NCD) melayani katering harian untuk pabrik, kantor, dan acara korporat. Dapur kami mengolah ribuan porsi setiap hari dengan standar kebersihan yang ketat, menu bergizi yang berganti setiap hari, dan pengiriman tepat waktu untuk setiap shift.",
    "address": "[Alamat kantor & dapur CV NCD]",
    "phone": "[Nomor telepon kantor]",
    "whatsapp": "[Nomor WhatsApp, contoh 6281234567890]",
    "email": "halo@catering-demo.local",
    "npwp": "[NPWP perusahaan]",
    "director": "[Nama Direktur]",
    "bank_accounts": [{"bank": "[Nama Bank]", "number": "[Nomor Rekening]", "holder": "Nusantara Catering Demo"}],
    "pph_rate": 2.0,
    "due_days": 14,
}

CATEGORIES = {
    "Belanja Bahan": ["Beras", "Sayuran", "Bumbu", "Bahan Tambahan", "Lauk"],
    "Operasional": ["BBM", "Sewa Lahan", "Listrik", "Fee Layanan", "Kayu Bakar", "Gas LPG", "Gaji Tenaga Kerja"],
}

CUSTOMERS = [
    ("Ecotech / Shinsung", [("Makan Siang Shift 1", 17000, 450), ("Makan Malam Shift 2", 17000, 220)], "Line Produksi A"),
    ("Asahi", [("Makan Siang Reguler", 16000, 300), ("Makan Malam Shift 2", 16000, 150)], "Kantin Utama"),
    ("Oh Sung", [("Makan Siang Reguler", 16500, 250), ("Makan Shift 3", 16500, 100)], "Gedung 2"),
]

# code, name, unit, category, daily usage, price, purchase every N workdays, expense sub-category
ITEMS = [
    ("001BDP", "BERAS RP", "kg", "Bahan Pokok", 180, 13500, 3, "Beras"),
    ("002BDP", "MINYAK GORENG", "liter", "Bahan Pokok", 25, 17000, 6, "Bahan Tambahan"),
    ("003BDP", "GULA PASIR", "kg", "Bahan Pokok", 8, 16000, 6, "Bahan Tambahan"),
    ("004BDP", "TELUR AYAM", "kg", "Lauk", 40, 28000, 3, "Lauk"),
    ("005BDP", "AYAM POTONG", "kg", "Lauk", 120, 38000, 1, "Lauk"),
    ("006BDP", "TEMPE", "pcs", "Lauk", 150, 5000, 1, "Lauk"),
    ("007BDP", "BAWANG MERAH", "kg", "Bumbu", 12, 38000, 3, "Bumbu"),
    ("008BDP", "BAWANG PUTIH", "kg", "Bumbu", 8, 35000, 3, "Bumbu"),
    ("009BDP", "CABAI MERAH", "kg", "Bumbu", 10, 45000, 2, "Bumbu"),
    ("010BDP", "GAS LPG 12 KG", "pcs", "Bahan Bakar", 4, 210000, 3, "Gas LPG"),
    ("011BDP", "KECAP MANIS", "liter", "Bumbu", 6, 22000, 6, "Bumbu"),
    ("012BDP", "GARAM", "krg", "Bumbu", 0.2, 120000, 12, "Bumbu"),
]

MONTHLY_OPS = [(5, "Sewa Lahan", 15000000, "Sewa lahan dapur"), (10, "Listrik", 8500000, "Tagihan listrik PLN"),
               (25, "Gaji Tenaga Kerja", 75000000, "Gaji karyawan dapur & kurir"), (28, "Fee Layanan", 10000000, "Fee layanan mitra")]


def month_end(d: date) -> date:
    nxt = date(d.year + (d.month // 12), d.month % 12 + 1, 1)
    return nxt - timedelta(days=1)


async def seed_if_empty(db):
    if await db.settings.find_one({"key": "company"}):
        return
    rnd = random.Random(42)
    today = datetime.now(timezone.utc).date()
    last = today - timedelta(days=1)
    seq = [0]

    def stamp():
        seq[0] += 1
        return ts(seq[0])

    await db.settings.insert_one(dict(SETTINGS))
    await db.categories.insert_many([{"id": nid(), "type": t, "name": n} for t, ns in CATEGORIES.items() for n in ns])

    customers = []
    for name, pkgs, loc in CUSTOMERS:
        customers.append({"id": nid(), "name": name, "address": "Kawasan industri (mohon perbarui alamat)",
                          "pic": "PIC HRD / GA", "phone": "-", "active": True, "location": loc,
                          "packages": [{"name": p, "price": pr} for p, pr, _ in pkgs], "_base": pkgs})
    items = [{"id": nid(), "code": c, "name": n, "unit": u, "category": cat, "_cfg": (use, price, freq, sub)}
             for c, n, u, cat, use, price, freq, sub in ITEMS]

    workdays = []
    d = START
    while d <= last:
        if d.weekday() != 6:
            workdays.append(d)
        d += timedelta(days=1)

    deliveries, expenses, cash, moves = [], [], [], []

    def add_expense(day, main, sub, amount, note, item=None, qty=None):
        eid = nid()
        exp = {"id": eid, "date": day.isoformat(), "main_category": main, "sub_category": sub, "amount": int(amount),
               "note": note, "proof_url": "", "item_id": None, "qty": None, "move_id": None, "created_at": stamp()}
        if item:
            mid = nid()
            exp.update(item_id=item["id"], qty=qty, move_id=mid)
            moves.append({"id": mid, "date": day.isoformat(), "item_id": item["id"], "type": "masuk", "qty": qty, "delta": qty,
                          "note": f"Pembelian: {note}", "ref_type": "expense", "ref_id": eid, "created_at": stamp()})
        expenses.append(exp)
        cash.append({"id": nid(), "date": day.isoformat(), "type": "kredit", "category": "Pengeluaran",
                     "description": f"{sub} - {note}", "amount": int(amount), "ref_type": "expense", "ref_id": eid, "created_at": stamp()})

    cash.append({"id": nid(), "date": START.isoformat(), "type": "debit", "category": "Modal", "description": "Setoran modal awal",
                 "amount": 250000000, "ref_type": "manual", "ref_id": None, "created_at": stamp()})
    cash.append({"id": nid(), "date": START.isoformat(), "type": "debit", "category": "Hutang/Pinjaman", "description": "Pinjaman modal kerja bank",
                 "amount": 350000000, "ref_type": "manual", "ref_id": None, "created_at": stamp()})
    for it in items:
        use, _, freq, _ = it["_cfg"]
        q = round(use * freq * 1.3, 1)
        moves.append({"id": nid(), "date": START.isoformat(), "item_id": it["id"], "type": "masuk", "qty": q, "delta": q,
                      "note": "Saldo awal", "ref_type": "manual", "ref_id": None, "created_at": stamp()})

    for idx, day in enumerate(workdays):
        recent = (last - day).days < 2
        for c in customers:
            for pkg, price, base in c["_base"]:
                qty = max(1, int(base * rnd.uniform(0.9, 1.08)))
                deliveries.append({"id": nid(), "date": day.isoformat(), "customer_id": c["id"], "package": pkg, "qty": qty,
                                   "price": price, "total": qty * price, "note": c["location"],
                                   "status": "Menunggu" if recent else "Tervalidasi", "invoice_id": None, "created_at": stamp()})
            if c["name"].startswith("Ecotech") and day.weekday() == 5:
                qty = rnd.randint(50, 80)
                deliveries.append({"id": nid(), "date": day.isoformat(), "customer_id": c["id"], "package": "Snack Lembur", "qty": qty,
                                   "price": 7000, "total": qty * 7000, "note": "Lembur Sabtu",
                                   "status": "Menunggu" if recent else "Tervalidasi", "invoice_id": None, "created_at": stamp()})
        for it in items:
            use, price, freq, sub = it["_cfg"]
            if idx % freq == 0:
                q = round(use * freq * rnd.uniform(0.97, 1.06), 1)
                add_expense(day, "Operasional" if sub == "Gas LPG" else "Belanja Bahan", sub,
                            round(q * price * rnd.uniform(0.97, 1.04), -2), f"{it['name']} {q:g} {it['unit']}", it, q)
            out = round(use * rnd.uniform(0.92, 1.05), 1)
            moves.append({"id": nid(), "date": day.isoformat(), "item_id": it["id"], "type": "keluar", "qty": out, "delta": -out,
                          "note": "Pemakaian dapur harian", "ref_type": "manual", "ref_id": None, "created_at": stamp()})
        add_expense(day, "Belanja Bahan", "Sayuran", round(rnd.uniform(1.3, 1.7) * 1e6, -3), "Sayur mayur pasar induk")
        add_expense(day, "Belanja Bahan", "Lauk", round(rnd.uniform(1.6, 2.0) * 1e6, -3), "Ikan & daging sapi")
        add_expense(day, "Belanja Bahan", "Bahan Tambahan", round(rnd.uniform(0.7, 0.9) * 1e6, -3), "Kerupuk, buah & kemasan")
        add_expense(day, "Operasional", "BBM", round(rnd.uniform(400, 500) * 1e3, -3), "Solar armada pengiriman")
        add_expense(day, "Operasional", "Kayu Bakar", round(rnd.uniform(270, 330) * 1e3, -3), "Kayu bakar tungku")

    m = START
    while m <= last:
        for dd, sub, amt, note in MONTHLY_OPS:
            day = date(m.year, m.month, dd)
            if day <= last:
                add_expense(day, "Operasional", sub, amt, note)
        oth = date(m.year, m.month, 20)
        if oth <= last:
            cash.append({"id": nid(), "date": oth.isoformat(), "type": "debit", "category": "Pendapatan Lain-lain",
                         "description": "Penjualan minyak jelantah & kardus bekas", "amount": 850000, "ref_type": "manual",
                         "ref_id": None, "created_at": stamp()})
        m = month_end(m) + timedelta(days=1)
    cash.append({"id": nid(), "date": "2026-10-15", "type": "kredit", "category": "Pembayaran Hutang",
                 "description": "Cicilan pinjaman modal kerja bank", "amount": 100000000, "ref_type": "manual", "ref_id": None, "created_at": stamp()})

    # Semi-monthly invoices
    invoices, payments = [], []
    counters = {}
    m = START
    periods = []
    while m <= last:
        periods.append((date(m.year, m.month, 1), date(m.year, m.month, 15)))
        periods.append((date(m.year, m.month, 16), month_end(m)))
        m = month_end(m) + timedelta(days=1)
    for ps, pe in periods:
        if pe >= last:
            continue
        issue = pe + timedelta(days=1)
        for c in customers:
            rows = [x for x in deliveries if x["customer_id"] == c["id"] and ps.isoformat() <= x["date"] <= pe.isoformat()]
            if not rows:
                continue
            key = issue.strftime("%Y-%m")
            counters[key] = counters.get(key, 0) + 1
            iid = nid()
            subtotal = sum(r["total"] for r in rows)
            pph = round(subtotal * 0.02)
            total = subtotal - pph
            for r in rows:
                r["invoice_id"] = iid
            inv = {"id": iid, "number": f"INV/NCD/{issue.year}/{issue.month:02d}/{counters[key]:03d}", "customer_id": c["id"],
                   "customer_name": c["name"], "period_start": ps.isoformat(), "period_end": pe.isoformat(),
                   "issue_date": issue.isoformat(), "due_date": (issue + timedelta(days=14)).isoformat(),
                   "delivery_ids": [r["id"] for r in rows], "subtotal": subtotal, "pph_enabled": True, "pph_rate": 2.0,
                   "pph_amount": pph, "total": total, "paid": 0, "status": "Belum Lunas", "notes": "", "created_at": stamp()}
            pays = []
            if issue <= date(2026, 11, 1):
                pays = [(issue + timedelta(days=rnd.randint(18, 26)), total)]
            elif issue == date(2026, 11, 16):
                pays = [(date(2026, 12, 2), total if not c["name"].startswith("Ecotech") else round(total / 2, -3))]
            elif issue == date(2026, 12, 1) and c["name"] == "Asahi":
                pays = [(date(2026, 12, 15), round(total * 0.4, -3))]
            for pdate, amt in pays:
                if pdate > last:
                    continue
                pid = nid()
                payments.append({"id": pid, "invoice_id": iid, "invoice_number": inv["number"], "customer_id": c["id"],
                                 "customer_name": c["name"], "date": pdate.isoformat(), "amount": int(amt), "method": "Transfer",
                                 "note": "Pembayaran invoice", "created_at": stamp()})
                cash.append({"id": nid(), "date": pdate.isoformat(), "type": "debit", "category": "Pembayaran Customer",
                             "description": f"Pembayaran {c['name']} - {inv['number']}", "amount": int(amt),
                             "ref_type": "payment", "ref_id": pid, "created_at": stamp()})
                inv["paid"] += int(amt)
            inv["status"] = "Lunas" if inv["paid"] >= total else ("Sebagian" if inv["paid"] > 0 else "Belum Lunas")
            invoices.append(inv)

    # November stock opname with adjustment
    op_day = "2026-11-30"
    stock = {}
    for mv in moves:
        if mv["date"] <= op_day:
            stock[mv["item_id"]] = stock.get(mv["item_id"], 0) + mv["delta"]
    lines = []
    reasons = ["Susut", "Rusak", "Salah hitung"]
    for i, it in enumerate(items):
        sysq = round(stock.get(it["id"], 0), 2)
        phys = round(sysq * (1 - rnd.uniform(0.005, 0.03)), 1) if i % 3 == 0 else sysq
        diff = round(phys - sysq, 2)
        lines.append({"item_id": it["id"], "code": it["code"], "name": it["name"], "unit": it["unit"], "system": sysq,
                      "physical": phys, "diff": diff, "reason": reasons[i % 3] if diff else ""})
    op_id = nid()
    for ln in lines:
        if ln["diff"]:
            moves.append({"id": nid(), "date": op_day, "item_id": ln["item_id"], "type": "penyesuaian", "qty": abs(ln["diff"]),
                          "delta": ln["diff"], "note": f"Penyesuaian opname Nov 2026 ({ln['reason']})", "ref_type": "opname",
                          "ref_id": op_id, "created_at": stamp()})

    for c in customers:
        c.pop("_base")
    for it in items:
        it.pop("_cfg")
    await db.customers.insert_many(customers)
    await db.items.insert_many(items)
    await db.deliveries.insert_many(deliveries)
    await db.expenses.insert_many(expenses)
    await db.cash.insert_many(cash)
    await db.stock_moves.insert_many(moves)
    await db.invoices.insert_many(invoices)
    if payments:
        await db.payments.insert_many(payments)
    await db.opnames.insert_one({"id": op_id, "date": op_day, "period": "2026-11", "lines": lines, "adjusted": True,
                                 "note": "Stock opname akhir bulan November", "created_by": "Seed", "created_at": stamp()})
    for k, v in counters.items():
        await db.counters.update_one({"key": f"inv-{k}"}, {"$set": {"value": v}}, upsert=True)
