"""Ramadhan Countdown & One Day One Ayat Tadabbur (EQuran.id v2 + Curated Fallback)."""
from datetime import date, datetime, timedelta, timezone
import random
from typing import Optional

from fastapi import APIRouter, Depends, Query
import httpx

WIB = timezone(timedelta(hours=7))

# Perkiraan awal Ramadhan (1 Ramadhan) berdasarkan kalender Hijriah / Hisab
RAMADHAN_DATES = [
    (1448, date(2027, 2, 8), date(2027, 3, 9)),
    (1449, date(2028, 1, 28), date(2028, 2, 26)),
    (1450, date(2029, 1, 16), date(2029, 2, 14)),
    (1451, date(2030, 1, 6), date(2030, 2, 4)),
    (1452, date(2030, 12, 26), date(2031, 1, 24)),
]

# Surah-surah pilihan yang sarat makna tadabbur, kesabaran, syukur, dan keikhlasan bekerja
INSPIRING_SURAH_IDS = [2, 3, 13, 14, 16, 18, 20, 29, 31, 39, 42, 49, 55, 59, 65, 67, 87, 93, 94, 95, 99, 103]

# Fallback library (Kemenag RI translation) jika EQuran.id API tidak terjangkau
FALLBACK_AYAT_LIBRARY = [
    {
        "nomor_surat": 2,
        "nama_surat": "Al-Baqarah",
        "arti_surat": "Sapi Betina",
        "nomor_ayat": 183,
        "teks_arab": "يٰٓاَيُّهَا الَّذِيْنَ اٰمَنُوْا كُتِبَ عَلَيْكُمُ الصِّيَامُ كَمَا كُتِبَ عَلَى الَّذِيْنَ مِنْ قَبْلِكُمْ لَعَلَّكُمْ تَتَّقُوْنَۙ",
        "teks_latin": "Yā ayyuhal-lażīna āmanū kutiba 'alaikumuṣ-ṣiyāmu kamā kutiba 'alal-lażīna min qablikum la'allakum tattaqūn(a).",
        "teks_indonesia": "Wahai orang-orang yang beriman, diwajibkan atas kamu berpuasa sebagaimana diwajibkan atas orang-orang sebelum kamu agar kamu bertakwa.",
        "source": "fallback",
    },
    {
        "nomor_surat": 2,
        "nama_surat": "Al-Baqarah",
        "arti_surat": "Sapi Betina",
        "nomor_ayat": 186,
        "teks_arab": "وَاِذَا سَاَلَكَ عِبَادِيْ عَنِّيْ فَاِنِّيْ قَرِيْبٌ ۗ اُجِيْبُ دَعْوَةَ الدَّاعِ اِذَا دَعَانِۙ فَلْيَسْتَجِيْبُوْا لِيْ وَلْيُؤْمِنُوْا بِيْ لَعَلَّهُمْ يَرْشُدُوْنَ",
        "teks_latin": "Wa iżā sa'alaka 'ibādī 'annī fa innī qarīb(un), ujību da'watad-dā'i iżā da'ān(i), falyastajībū lī walyu'minū bī la'allahum yarsyudūn(a).",
        "teks_indonesia": "Apabila hamba-hamba-Ku bertanya kepadamu (Nabi Muhammad) tentang Aku, sesungguhnya Aku dekat. Aku mengabulkan permohonan orang yang berdoa apabila dia berdoa kepada-Ku. Maka, hendaklah mereka memenuhi (perintah)-Ku dan beriman kepada-Ku agar mereka selalu berada dalam kebenaran.",
        "source": "fallback",
    },
    {
        "nomor_surat": 94,
        "nama_surat": "Asy-Syarh",
        "arti_surat": "Melapangkan",
        "nomor_ayat": 5,
        "teks_arab": "فَاِنَّ مَعَ الْعُسْرِ يُسْرًاۙ",
        "teks_latin": "Fa inna ma'al-'usri yusrā(n).",
        "teks_indonesia": "Maka, sesungguhnya beserta kesulitan ada kemudahan.",
        "source": "fallback",
    },
    {
        "nomor_surat": 94,
        "nama_surat": "Asy-Syarh",
        "arti_surat": "Melapangkan",
        "nomor_ayat": 6,
        "teks_arab": "اِنَّ مَعَ الْعُسْرِ يُسْرًاۗ",
        "teks_latin": "Inna ma'al-'usri yusrā(n).",
        "teks_indonesia": "Sesungguhnya beserta kesulitan ada kemudahan.",
        "source": "fallback",
    },
    {
        "nomor_surat": 13,
        "nama_surat": "Ar-Ra'd",
        "arti_surat": "Guruh",
        "nomor_ayat": 28,
        "teks_arab": "الَّذِيْنَ اٰمَنُوْا وَتَطْمَىِٕنُّ قُلُوْبُهُمْ بِذِكْرِ اللّٰهِ ۗ اَلَا بِذِكْرِ اللّٰهِ تَطْمَىِٕنُّ الْقُلُوْبُ ۗ",
        "teks_latin": "Allażīna āmanū wa taṭma'innu qulūbuhum biżikrillāh(i), alā biżikrillāhi taṭma'innul-qulūb(u).",
        "teks_indonesia": "(Yaitu) orang-orang yang beriman dan hati mereka menjadi tenteram dengan mengingat Allah. Ingatlah, hanya dengan mengingat Allah hati menjadi tenteram.",
        "source": "fallback",
    },
    {
        "nomor_surat": 14,
        "nama_surat": "Ibrahim",
        "arti_surat": "Ibrahim",
        "nomor_ayat": 7,
        "teks_arab": "وَاِذْ تَاَذَّنَ رَبُّكُمْ لَىِٕنْ شَكَرْتُمْ لَاَزِيْدَنَّكُمْ وَلَىِٕنْ كَفَرْتُمْ اِنَّ عَذَابِيْ لَشَدِيْدٌ",
        "teks_latin": "Wa iż ta'ażżana rabbukum la'in syakartum la'azīdannakum wa la'in kafartum inna 'ażābī lasyadīd(un).",
        "teks_indonesia": "(Ingatlah) ketika Tuhanmu memaklumkan, 'Sesungguhnya jika kamu bersyukur, niscaya Aku akan menambah (nikmat) kepadamu, tetapi jika kamu mengingkari (nikmat-Ku), sesungguhnya azab-Ku benar-benar sangat keras.'",
        "source": "fallback",
    },
    {
        "nomor_surat": 2,
        "nama_surat": "Al-Baqarah",
        "arti_surat": "Sapi Betina",
        "nomor_ayat": 286,
        "teks_arab": "لَا يُكَلِّفُ اللّٰهُ نَفْسًا اِلَّا وُسْعَهَا ۗ لَهَا مَا كَسَبَتْ وَعَلَيْهَا مَا اكْتَسَبَتْ ۗ",
        "teks_latin": "Lā yukallifullāhu nafsan illā wus'ahā, lahā mā kasabat wa 'alaihā maktasabat.",
        "teks_indonesia": "Allah tidak membebani seseorang, kecuali menurut kesanggupannya. Baginya ada sesuatu (pahala) dari (kebajikan) yang diusahakannya dan terhadapnya ada (pula) sesuatu (siksa) atas (kejahatan) yang diperbuatnya.",
        "source": "fallback",
    },
    {
        "nomor_surat": 65,
        "nama_surat": "At-Talaq",
        "arti_surat": "Talak",
        "nomor_ayat": 3,
        "teks_arab": "وَّيَرْزُقْهُ مِنْ حَيْثُ لَا يَحْتَسِبُۗ وَمَنْ يَّتَوَكَّلْ عَلَى اللّٰهِ فَهُوَ حَسْبُهٗ ۗ",
        "teks_latin": "Wa yarzuqhu min ḥaiṡu lā yaḥtasib(u), wa may yatawakkal 'alallāhi fahuwa ḥasbuh(ū).",
        "teks_indonesia": "Dan Dia menganugerahkan kepadanya rezeki dari arah yang tidak dia duga. Siapa yang bertawakal kepada Allah, niscaya Allah akan mencukupkan (keperluan)-nya.",
        "source": "fallback",
    },
    {
        "nomor_surat": 39,
        "nama_surat": "Az-Zumar",
        "arti_surat": "Rombongan",
        "nomor_ayat": 53,
        "teks_arab": "قُلْ يٰعِبَادِيَ الَّذِيْنَ اَسْرَفُوْا عَلٰىٓ اَنْفُسِهِمْ لَا تَقْنَطُوْا مِنْ رَّحْمَةِ اللّٰهِ ۗ اِنَّ اللّٰهَ يَغْفِرُ الذُّنُوْبَ جَمِيْعًا ۗ اِنَّهٗ هُوَ الْغَفُوْرُ الرَّحِيْمُ",
        "teks_latin": "Qul yā 'ibādiyallażīna asrafū 'alā anfusihim lā taqnaṭū mir raḥmatillāh(i), innallāha yagfiruż-żunūba jamī'ā(n), innahū huwal-gafūrur-raḥīm(u).",
        "teks_indonesia": "Katakanlah (Nabi Muhammad), 'Wahai hamba-hamba-Ku yang melampaui batas (dengan menzalimi) dirinya sendiri, janganlah berputus asa dari rahmat Allah. Sesungguhnya Allah mengampuni dosa semuanya. Sesungguhnya Dialah Yang Maha Pengampun lagi Maha Penyayang.'",
        "source": "fallback",
    },
    {
        "nomor_surat": 59,
        "nama_surat": "Al-Hasyr",
        "arti_surat": "Pengusiran",
        "nomor_ayat": 18,
        "teks_arab": "يٰٓاَيُّهَا الَّذِيْنَ اٰمَنُوا اتَّقُوا اللّٰهَ وَلْتَنْظُرْ نَفْسٌ مَّا قَدَّمَتْ لِغَدٍۚ وَاتَّقُوا اللّٰهَ ۗاِنَّ اللّٰهَ خَبِيْرٌ ۢبِمَا تَعْمَلُوْنَ",
        "teks_latin": "Yā ayyuhallażīna āmanuttaqullāha waltanẓur nafsum mā qaddamat ligad(in), wattaqullāh(a), innallāha khabīrum bimā ta'malūn(a).",
        "teks_indonesia": "Wahai orang-orang yang beriman, bertakwalah kepada Allah dan hendaklah setiap orang memperhatikan apa yang telah diperbuatnya untuk hari esok (akhirat). Bertakwalah kepada Allah. Sesungguhnya Allah Maha Teliti terhadap apa yang kamu kerjakan.",
        "source": "fallback",
    },
    {
        "nomor_surat": 103,
        "nama_surat": "Al-'Asr",
        "arti_surat": "Masa",
        "nomor_ayat": 2,
        "teks_arab": "اِنَّ الْاِنْسَانَ لَفِيْ خُسْرٍۙ",
        "teks_latin": "Innal-insāna lafī khusr(in).",
        "teks_indonesia": "Sesungguhnya manusia benar-benar berada dalam kerugian,",
        "source": "fallback",
    },
    {
        "nomor_surat": 3,
        "nama_surat": "Ali 'Imran",
        "arti_surat": "Keluarga Imran",
        "nomor_ayat": 159,
        "teks_arab": "فَاِذَا عَزَمْتَ فَتَوَكَّلْ عَلَى اللّٰهِ ۗ اِنَّ اللّٰهَ يُحِبُّ الْمُتَوَكِّلِيْنَ",
        "teks_latin": "Fa iżā 'azamta fa tawakkal 'alallāh(i), innallāha yuḥibbul-mutawakkilīn(a).",
        "teks_indonesia": "Kemudian, apabila engkau telah membulatkan tekad, bertawakallah kepada Allah. Sesungguhnya Allah mencintai orang-orang yang bertawakal.",
        "source": "fallback",
    },
]


def get_ramadhan_countdown_info(today_wib: Optional[date] = None) -> dict:
    today = today_wib or datetime.now(WIB).date()
    for hijri_yr, start_d, end_d in RAMADHAN_DATES:
        if today < start_d:
            days_left = (start_d - today).days
            return {
                "hijri_year": hijri_yr,
                "start_date": start_d.isoformat(),
                "end_date": end_d.isoformat(),
                "is_ramadhan": False,
                "ramadhan_day": 0,
                "days_left": days_left,
                "label": f"Menuju Ramadhan {hijri_yr} H",
            }
        if start_d <= today <= end_d:
            day_num = (today - start_d).days + 1
            return {
                "hijri_year": hijri_yr,
                "start_date": start_d.isoformat(),
                "end_date": end_d.isoformat(),
                "is_ramadhan": True,
                "ramadhan_day": day_num,
                "days_left": 0,
                "label": f"Ramadhan Mubarak {hijri_yr} H · Hari ke-{day_num}",
            }
    return {
        "hijri_year": 1453,
        "start_date": "2031-12-15",
        "end_date": "2032-01-13",
        "is_ramadhan": False,
        "ramadhan_day": 0,
        "days_left": 0,
        "label": "Menuju Ramadhan",
    }


async def fetch_random_ayat_from_equran() -> Optional[dict]:
    """Fetch a random inspiring ayat from EQuran.id API v2 (Kemenag RI)."""
    surah_id = random.choice(INSPIRING_SURAH_IDS)
    url = f"https://equran.id/api/v2/surat/{surah_id}"
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            r = await client.get(url, headers={"Accept": "application/json"})
            r.raise_for_status()
            payload = r.json()
        data = payload.get("data") or {}
        ayat_list = data.get("ayat") or []
        if not ayat_list:
            return None
        # Prefer concise/readable verses when available (length <= 380 chars), else any
        readable = [a for a in ayat_list if len(str(a.get("teksIndonesia") or "")) <= 380]
        picked = random.choice(readable or ayat_list)
        audio_map = picked.get("audio") or {}
        audio_url = audio_map.get("05") or next(iter(audio_map.values()), "") if isinstance(audio_map, dict) else ""
        return {
            "nomor_surat": int(data.get("nomor") or surah_id),
            "nama_surat": str(data.get("namaLatin") or ""),
            "nama_arab_surat": str(data.get("nama") or ""),
            "arti_surat": str(data.get("arti") or ""),
            "nomor_ayat": int(picked.get("nomorAyat") or 1),
            "teks_arab": str(picked.get("teksArab") or ""),
            "teks_latin": str(picked.get("teksLatin") or ""),
            "teks_indonesia": str(picked.get("teksIndonesia") or ""),
            "audio_url": str(audio_url or ""),
            "source": "equran.id",
        }
    except Exception:
        return None


def _pick_fallback_ayat() -> dict:
    item = dict(random.choice(FALLBACK_AYAT_LIBRARY))
    item.setdefault("nama_arab_surat", "")
    item.setdefault("audio_url", "")
    return item


def create_ramadhan_router(db, *, get_current_user):
    router = APIRouter(prefix="/api/ramadhan", tags=["ramadhan"])

    async def _get_or_create_daily_ayat(force_random: bool = False) -> dict:
        today_str = datetime.now(WIB).date().isoformat()
        if not force_random:
            cached = await db.daily_ayat.find_one({"tanggal": today_str}, {"_id": 0})
            if cached and cached.get("teks_arab") and cached.get("teks_indonesia"):
                return cached
        ayat = await fetch_random_ayat_from_equran()
        if not ayat:
            ayat = _pick_fallback_ayat()
        doc = {
            "tanggal": today_str,
            **ayat,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }
        if not force_random:
            await db.daily_ayat.update_one({"tanggal": today_str}, {"$set": doc}, upsert=True)
        return doc

    @router.get("/info")
    async def get_ramadhan_info(
        refresh: bool = Query(True),
        user=Depends(get_current_user),
    ):
        now_wib = datetime.now(WIB)
        countdown = get_ramadhan_countdown_info(now_wib.date())
        ayat = await _get_or_create_daily_ayat(force_random=refresh)
        return {
            "server_time_wib": now_wib.isoformat(),
            "countdown": countdown,
            "daily_ayat": ayat,
        }

    @router.get("/daily-ayat")
    async def get_daily_ayat(
        refresh: bool = Query(False),
        user=Depends(get_current_user),
    ):
        return await _get_or_create_daily_ayat(force_random=refresh)

    return router
