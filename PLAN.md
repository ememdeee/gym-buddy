# Gym Buddy — Rencana Aplikasi (v0.4, FINAL)

> Status: **FINAL, disetujui 21 Des 2026.** Langkah berikutnya: desain tampilan (mulai dari Home), lalu development fase 1.
>
> **Perubahan v0.4 (21 Des 2026, dari review):** volume resep dinaikkan + set bonus adaptif dari frekuensi asli; tanda "Berat" diganti sisa rep (RIR); isi rep dari sesi lalu dan wajib tap Simpan; tombol Sakit/nyeri + pengganti untuk semua latihan; tips aman bench/squat sendirian; profil opsional, deload, pemanasan umum, check-in di luar gym, review mingguan, mode waktu mepet, kesalahan umum per gerakan, rentang 20 rep untuk latihan kecil; uji 2 minggu di gym sebelum polish visual. Ringkasan lengkap di bagian 15.
>
> **Perubahan v0.3 (21 Des 2026):** tujuan latihan = badan lebih besar (hipertrofi) dengan prioritas upper back; Pull versi fokus upper back dipakai, dengan pengganti otomatis untuk 2 latihan yang alatnya belum dicek; Face Pull 2 × 15 ditambahkan di akhir Push; nama maskot **Buddy**.
>
> **Perubahan v0.2 (21 Des 2026), dari jawabanmu:**
> - Timer set: **stopwatch hitung naik + isi repetisi** (countdown 60 detik tetap ada sebagai opsi di Pengaturan).
> - **Tidak ada beban awal palsu.** Pertama kali mengerjakan latihan, app minta kamu isi beban yang dipakai; rekomendasi baru dihitung dari data asli itu.
> - **Tidak ada frekuensi tetap.** Rekomendasi hari dihitung dari data minggu ini, dengan **prioritas upper back** (Pull duluan), dan rotasi diulang dari Pull kalau kamu absen seminggu atau lebih.
> - Resep Pull diusulkan lebih fokus ke upper back (menunggu kamu cek alat di gym).
> - Repo **public**, hosting **GitHub Pages** (gratis).
> - Notifikasi cukup **di dalam app**. Push notification dari server dihapus dari rencana.
> - Maskot **mochi** disetujui (nama belum ditentukan).
> - **Tanpa dark mode.**
> - Alat di gym: semua latihan resep v0.1 tersedia (lateral raise pakai dumbbell).
> Bagian yang ditandai **💡 Saran** adalah rekomendasi dari Claude yang beda atau menambah dari yang kamu jelaskan. Kamu yang putuskan.
> Ringkasan semua keputusan ada di [bagian 15](#15-pertanyaan-terbuka).

---

## Daftar isi

1. [Ringkasan](#1-ringkasan)
2. [Tujuan dan batasan](#2-tujuan-dan-batasan)
3. [Tech stack dan alasannya](#3-tech-stack-dan-alasannya)
4. [PWA di iPhone: batasan dan cara mengatasinya](#4-pwa-di-iphone-batasan-dan-cara-mengatasinya)
5. [Penyimpanan lokal, export, dan import](#5-penyimpanan-lokal-export-dan-import)
6. [Model data](#6-model-data)
7. [Resep latihan Push / Pull / Leg](#7-resep-latihan-push--pull--leg)
8. [Logika coach: rekomendasi hari latihan](#8-logika-coach-rekomendasi-hari-latihan)
9. [Logika coach: rekomendasi beban](#9-logika-coach-rekomendasi-beban)
10. [Alur sesi latihan (state machine)](#10-alur-sesi-latihan-state-machine)
11. [Layar per layar](#11-layar-per-layar)
12. [Desain visual: abu-abu, putih, lucu](#12-desain-visual-abu-abu-putih-lucu)
13. [Maskot coach dan animasi](#13-maskot-coach-dan-animasi)
14. [Tahapan build (milestone)](#14-tahapan-build-milestone)
15. [Pertanyaan terbuka](#15-pertanyaan-terbuka)
16. [Lampiran](#16-lampiran)

---

## 1. Ringkasan

**Gym Buddy** adalah aplikasi web (PWA) yang bisa di-install ke Home Screen iPhone dan jalan **offline**. Fungsinya jadi **coach pribadi** di gym:

1. Kamu buka app, coach (maskot) merekomendasikan hari ini **Push**, **Pull**, atau **Leg** berdasarkan riwayat latihanmu. Kamu tetap bebas pilih yang mana.
2. Setiap hari latihan punya **resep tetap** (urutan latihan, jumlah set, target repetisi, waktu istirahat).
3. Untuk setiap latihan, app menampilkan nama, gambar/animasi gerakan, tips singkat, dan **rekomendasi beban** yang dihitung dari latihan sebelumnya. Beban bisa kamu ubah.
4. Kamu tekan **Mulai** → timer set jalan → tekan **Selesai** → isi berapa repetisi yang berhasil → **timer istirahat** jalan otomatis → app memberi tahu set atau latihan berikutnya.
5. Semua set tersimpan di HP. Di akhir sesi ada **ringkasan** dan perayaan dari maskot.
6. Ada halaman **riwayat**, dan di **Pengaturan** ada **Export / Import** data untuk pindah HP.

Semua data hanya ada di HP kamu. Tidak ada akun, tidak ada server, tidak ada biaya bulanan.

---

## 2. Tujuan dan batasan

### Tujuan (harus ada di versi 1)

- Install ke Home Screen iPhone, buka seperti app biasa (tanpa address bar).
- 100% bisa dipakai offline setelah install pertama.
- Data tersimpan lokal, cepat, tidak hilang saat app ditutup.
- Export semua data ke satu file, import kembali di HP lain.
- Pilih Push / Pull / Leg dengan rekomendasi dari coach.
- Resep latihan tetap untuk tiap hari.
- Rekomendasi beban otomatis yang bisa di-adjust.
- Timer kerja dan timer istirahat, dengan pengingat set berikutnya.
- Ringkasan sesi dan riwayat.
- Tampilan ramah, lucu, warna abu-abu dan putih, dengan maskot coach yang beranimasi.

### Bukan tujuan versi 1 (bisa nanti)

- Akun, login, atau sinkron cloud.
- Membuat atau mengedit resep latihan dari dalam app (resep di-hardcode di kode).
- Integrasi Apple Health (PWA tidak bisa akses HealthKit).
- Notifikasi saat layar terkunci (butuh server; **diputuskan tidak dipakai**, cukup notifikasi di dalam app, lihat [bagian 4](#4-pwa-di-iphone-batasan-dan-cara-mengatasinya)).
- Dark mode (diputuskan tidak perlu).
- Android-specific polish (tetap jalan di Android karena web, tapi target utama iPhone).

### Asumsi (tolong koreksi kalau salah)

- Target: iPhone dengan iOS 17 atau lebih baru.
- Bahasa tampilan: **Bahasa Indonesia**, nama latihan tetap **Inggris** (karena itu yang dipakai di gym), dengan penjelasan Indonesia.
- Satuan beban: **kg**.
- Pengguna: hanya kamu (satu orang per HP).

---

## 3. Tech stack dan alasannya

| Bagian | Pilihan | Kenapa |
|---|---|---|
| Bahasa | **TypeScript** | Mencegah bug di logika beban dan data. Wajib untuk app yang menyimpan data penting. |
| Framework UI | **React 19** | Ekosistem animasi dan PWA paling matang, gampang dirawat. |
| Build tool | **Vite** | Cepat, setup PWA paling mudah lewat plugin resmi komunitas. |
| PWA | **vite-plugin-pwa** (Workbox) | Membuat service worker dan manifest otomatis, semua aset di-cache supaya offline. |
| Database lokal | **IndexedDB lewat Dexie.js** | IndexedDB adalah satu-satunya storage besar dan andal di Safari. Dexie membuatnya gampang dipakai, mendukung migrasi skema, dan query reaktif (UI otomatis update). |
| State sesi aktif | **Zustand** | Ringan, gampang disimpan ke IndexedDB supaya sesi bisa dilanjutkan kalau app tertutup. |
| Styling | **Tailwind CSS** | Palet abu-abu/putih dikunci di config, jadi seluruh app konsisten. |
| Animasi UI | **Motion (Framer Motion)** | Transisi halus, animasi tombol, konfeti, animasi maskot berbasis SVG. |
| Maskot | **SVG + Motion** di versi 1, opsional **Rive** nanti | Lihat [bagian 13](#13-maskot-coach-dan-animasi). |
| Validasi data import | **Zod** | Memastikan file import valid sebelum menimpa data. |
| Grafik riwayat | **Recharts** atau SVG buatan sendiri | Grafik progres beban per latihan. |
| Routing | **React Router** (mode hash atau history) | Navigasi antar layar. |
| Test | **Vitest** (unit) + **Playwright WebKit** (alur end-to-end) | Rumus beban dan rekomendasi wajib di-test. WebKit = mesin yang sama dengan Safari. |
| Font | **Nunito** (self-hosted) | Bulat dan ramah, cocok dengan kesan lucu. Di-bundle supaya jalan offline. |
| Hosting | **GitHub Pages** (gratis) | PWA wajib HTTPS. Karena repo **public**, GitHub Pages gratis. Deploy otomatis lewat GitHub Actions setiap push ke `main`. Alamatnya nanti seperti `https://<username>.github.io/gym-buddy/`. |

**💡 Saran:** Tidak pakai Next.js atau backend apa pun. App ini sepenuhnya statis (HTML/JS/CSS), jadi lebih cepat, lebih murah (gratis), dan offline penuh.

**Catatan repo public:** kode dan dokumen rencana bisa dilihat siapa saja, tapi **data latihanmu tidak pernah masuk repo**; data hanya ada di HP (dan file backup yang kamu simpan sendiri). Base path Vite diatur ke `/gym-buddy/` supaya jalan di GitHub Pages.

### Struktur folder (rencana)

```
gym-buddy/
├── PLAN.md                  ← dokumen ini
├── README.md
├── public/
│   ├── icons/               ← ikon app (180x180 untuk iOS, 192, 512, maskable)
│   ├── splash/              ← splash screen iOS
│   └── sounds/              ← bunyi beep, ding selesai
├── src/
│   ├── app/                 ← routing, layout, provider
│   ├── screens/             ← Home, ChooseDay, SessionPreview, ExerciseIntro,
│   │                          ActiveSet, Rest, Summary, History, Settings, Onboarding
│   ├── components/          ← Button, Card, Stepper, TimerRing, BottomSheet, dll
│   ├── demos/               ← gerakan latihan 3D (13.4)
│   ├── mascot/              ← komponen maskot + state animasi
│   ├── data/
│   │   ├── exercises.ts     ← katalog latihan (hardcoded)
│   │   └── routines.ts      ← resep Push/Pull/Leg (hardcoded)
│   ├── db/                  ← skema Dexie, migrasi, export/import
│   ├── coach/
│   │   ├── recommendDay.ts  ← rumus rekomendasi hari
│   │   ├── progression.ts   ← rumus rekomendasi beban
│   │   └── messages.ts      ← kalimat-kalimat coach
│   ├── session/             ← state machine sesi + timer berbasis timestamp
│   ├── platform/            ← wake lock, audio, install detection, storage persist
│   └── styles/
└── tests/
```

---

## 4. PWA di iPhone: batasan dan cara mengatasinya

Ini bagian paling penting untuk dipahami sebelum build, karena Safari di iPhone punya beberapa batasan.

### 4.1 Cara install

- Buka link app di **Safari** → tombol **Share** → **Add to Home Screen**.
- App akan mendeteksi kalau dibuka di browser biasa (bukan dari Home Screen) dan menampilkan panduan install bergambar, karena iOS tidak punya tombol "Install" otomatis.
- **Penting:** data di Safari dan data di app yang sudah di-install itu **terpisah**. Jadi pakai app hanya dari ikon Home Screen.

### 4.2 Timer saat app di background atau layar mati

| Masalah | Penyebab | Solusi |
|---|---|---|
| Timer berhenti kalau pindah app atau layar terkunci | iOS membekukan JavaScript di background | Timer dihitung dari **timestamp** (`endsAt`), bukan hitungan detik. Begitu app dibuka lagi, sisa waktu langsung benar. Kalau istirahat sudah lewat, app langsung bilang "Istirahat selesai 20 detik lalu, ayo set berikutnya!" |
| Layar mati sendiri saat istirahat | Auto-lock iPhone | Pakai **Screen Wake Lock API** selama sesi aktif, supaya layar tetap menyala. Ada toggle di Pengaturan. Didukung iOS 16.4+, dan di mode Home Screen app sudah stabil sejak iOS 18.4. Kalau tidak didukung, app menampilkan saran "set Auto-Lock ke Never selama latihan". |

### 4.3 Notifikasi

- iOS **tidak mendukung notifikasi lokal terjadwal** dari web app. Notifikasi web di iOS (16.4+) hanya bisa lewat **Web Push dari server**, yang berarti butuh server dan internet. Ini bertentangan dengan tujuan offline dan gratis.
- **Solusi versi 1:** "notifikasi" dilakukan **di dalam app**, dengan app tetap terbuka dan layar menyala (wake lock):
  - Bunyi beep 3 detik sebelum istirahat habis, lalu bunyi "ding" saat habis.
  - Banner besar + maskot melompat "Ayo, set ke-3!".
  - Layar berkedip lembut (animasi), karena getaran tidak tersedia (lihat di bawah).
- **Keputusan:** notifikasi saat layar terkunci (lewat server push) **tidak dipakai**. Cukup notifikasi di dalam app seperti di atas.

### 4.4 Suara dan getaran

- **Getaran (Vibration API) tidak didukung** di Safari iPhone sama sekali. Jadi tidak ada haptic.
- **Suara:** iOS hanya mengizinkan suara setelah ada sentuhan pengguna. App akan "membuka" audio saat kamu menekan **Mulai Latihan** pertama kali, lalu bisa bunyi selama sesi.
- **Silent mode:** saklar silent iPhone bisa membisukan suara web. Safari 17+ punya `navigator.audioSession.type = "playback"` yang membuat bunyi tetap keluar walau silent; akan dipakai kalau tersedia, dengan toggle di Pengaturan.
- Musik dari Spotify/Apple Music tetap jalan; bunyi timer hanya "nimpa" sebentar.

### 4.5 Data bisa hilang?

- Safari punya aturan "hapus data website yang tidak dibuka 7 hari", **tapi aturan ini tidak berlaku untuk app yang di-install ke Home Screen.**
- App tetap akan meminta **penyimpanan persisten** (`navigator.storage.persist()`).
- **Risiko nyata:** kalau ikon app **dihapus dari Home Screen**, datanya ikut terhapus. iOS juga bisa membersihkan data kalau storage HP hampir penuh.
- **Pengaman:**
  - Pengingat backup otomatis: kalau belum export lebih dari 7 hari (atau setelah 5 sesi), coach mengingatkan di Home.
  - Tombol export satu ketuk.
  - Tampil "Backup terakhir: 3 hari lalu" di Pengaturan.

### 4.6 Hal lain

- Ukuran storage: data latihan bertahun-tahun hanya beberapa MB, jauh di bawah batas.
- Update app: saat ada versi baru, app menampilkan "Versi baru tersedia, ketuk untuk update". Update **tidak** dilakukan saat sesi sedang berjalan.
- Safe area (notch/Dynamic Island) dan tombol bawah ditangani dengan `env(safe-area-inset-*)`.

---

## 5. Penyimpanan lokal, export, dan import

### 5.1 Penyimpanan

- Semua data di **IndexedDB** (lewat Dexie).
- **Setiap set disimpan saat itu juga** begitu kamu tekan Selesai. Kalau app tertutup atau HP mati di tengah sesi, tidak ada yang hilang.
- Sesi yang belum selesai bisa **dilanjutkan**: di Home muncul banner "Kamu punya sesi Push yang belum selesai. Lanjutkan?"

### 5.2 Export

- Lokasi: **Pengaturan → Data → Export**.
- Hasil: satu file JSON, nama misalnya `gym-buddy-backup-2026-12-21.json`.
- Di iPhone, export memakai **Share Sheet** (`navigator.share` dengan file), jadi kamu bisa simpan ke **Files / iCloud Drive**, kirim via **AirDrop**, atau WhatsApp ke diri sendiri. Kalau Share Sheet tidak tersedia, fallback ke download biasa.
- Isi file:

```json
{
  "app": "gym-buddy",
  "schemaVersion": 1,
  "exportedAt": "2026-12-21T10:00:00.000Z",
  "appVersion": "1.0.0",
  "data": {
    "settings": { "...": "..." },
    "sessions": [ "..." ],
    "setLogs": [ "..." ],
    "exerciseStates": [ "..." ],
    "bodyCheckins": [ "..." ]
  }
}
```

Resep dan katalog latihan **tidak** ikut di-export karena sudah ada di kode app.

### 5.3 Import

- Lokasi: **Pengaturan → Data → Import**, pilih file dari Files.
- Langkah:
  1. File divalidasi (format, versi skema, isi). Kalau rusak, muncul pesan jelas dan **tidak ada data yang berubah**.
  2. Pratinjau: "File ini berisi 48 sesi, 1.240 set, dari 3 Jan 2026 sampai 20 Des 2026."
  3. Pilihan:
     - **Ganti semua data** (default, untuk pindah HP).
     - **Gabungkan** (data dicocokkan per ID; sesi yang sama tidak digandakan).
  4. Sebelum mengganti, app otomatis menyimpan **data lama** di dalam app (tanpa popup Share). Bisa ditukar kembali lewat **Kembalikan data sebelum import** di Pengaturan.
- File dari versi skema lama otomatis dimigrasi ke versi baru.

---

## 6. Model data

Semua ID memakai UUID supaya aman saat import gabungan. Waktu disimpan sebagai ISO string (UTC) dan ditampilkan di zona waktu HP.

### 6.1 Data statis (di kode, bukan database)

```ts
type DayType = "push" | "pull" | "legs";

type Equipment = "barbell" | "dumbbell" | "machine" | "cable" | "bodyweight" | "ezbar";

interface Exercise {
  id: string;                 // "barbell-bench-press"
  name: string;               // "Barbell Bench Press"
  descriptionId: string;      // penjelasan singkat (Bahasa Indonesia)
  cues: string[];             // 2–4 tips teknik singkat
  commonMistakes: string[];   // 2–3 kesalahan umum (mis. "pantat terangkat dari bangku")
  safetyNotes?: string[];     // khusus bench & squat: tips aman latihan sendirian
  minRir?: number;            // bench & squat = 1: app tidak menyarankan sampai gagal total
  primaryMuscles: string[];   // ["chest"]
  secondaryMuscles: string[]; // ["triceps", "front delts"] (dihitung 0,5 set untuk volume)
  equipment: Equipment;
  category: "compound" | "isolation";
  weightIncrementKg: number;  // kenaikan beban terkecil, mis. 2.5
  weightMode: "total" | "perHand"; // barbell = total, dumbbell = per tangan
  barWeightKg?: number;       // 20 untuk barbell standar
  placeholderKg?: number;     // hanya contoh teks di kolom kosong (mis. "bar kosong 20 kg"),
                              // TIDAK pernah disimpan atau dipakai untuk hitungan
  // gerakannya ada di src/demos, dicari lewat id latihan (13.4)
}

interface RoutineItem {
  exerciseId: string;
  sets: number;
  repMin: number;
  repMax: number;
  restSec: number;
  warmupSets?: number;        // set pemanasan otomatis (tidak dihitung progres)
  supersetGroup?: string;     // untuk superset (tidak dipakai di v1, tapi didukung)
  alternativeExerciseIds?: string[]; // pengganti (alat tidak ada atau nyeri), lihat 7.6
}

interface Routine {
  dayType: DayType;
  version: number;            // naik kalau resep diubah di kode
  title: string;              // "Push Day"
  items: RoutineItem[];
}
```

### 6.2 Tabel database (IndexedDB)

**`settings`** (satu baris)

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | `"singleton"` | |
| `workTimerMode` | `"countUp" \| "countdown"` | default `"countUp"` (stopwatch), lihat bagian 10 |
| `workTimerSec` | number | default 60 (hanya untuk mode countdown) |
| `dayPriority` | DayType[] | default `["pull", "push", "legs"]` (upper back duluan), lihat bagian 8 |
| `weekStartsOn` | `"monday"` | minggu dihitung Senin–Minggu |
| `resetGapDays` | number | default 7: absen selama ini → rotasi mulai lagi dari awal |
| `exerciseSwaps` | Record<string, string> | pengganti alat yang dijadikan default, lihat 7.6 |
| `profile` | object | profil awal opsional: pengalaman, berat badan, perkiraan hari latihan, waktu per sesi, riwayat cedera (bagian 11.1) |
| `lastDeloadAt` | string \| null | bagian 9.6 |
| `deloadUntil` | string \| null | akhir minggu deload yang berjalan atau terakhir |
| `deloadSnoozedUntil` | string \| null | "Nanti dulu": jangan tawarkan deload sebelum ini |
| `restMultiplier` | number | 1.0 = sesuai resep; bisa dibuat lebih pendek/panjang |
| `soundOn` | boolean | |
| `playThroughSilent` | boolean | |
| `keepScreenOn` | boolean | wake lock |
| `mascotName` | string | |
| `lastBackupAt` | string \| null | |
| `onboardingDone` | boolean | |
| `schemaVersion` | number | |

**`sessions`**

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | uuid | |
| `dayType` | DayType | yang kamu pilih |
| `recommendedDayType` | DayType | yang direkomendasikan coach saat itu |
| `routineVersion` | number | versi resep saat sesi |
| `status` | `"in_progress" \| "completed" \| "abandoned"` | |
| `mode` | `"normal" \| "short"` | mode waktu mepet (7.8) |
| `deload` | boolean, opsional | sesi di minggu ringan (9.6) |
| `startedAt` / `endedAt` | string | |
| `currentStep` | object | posisi terakhir (latihan ke berapa, set ke berapa, fase) untuk lanjut sesi |
| `notes` | string | catatan opsional di akhir |
| `summary` | object | cache: durasi, total volume, jumlah set, PR, beban naik |

**`setLogs`** (satu baris per set yang dikerjakan)

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | uuid | |
| `sessionId` | uuid | index |
| `exerciseId` | string | index |
| `setIndex` | number | 1, 2, 3 |
| `isWarmup` | boolean | |
| `recommendedWeightKg` | number \| null | saran coach; `null` kalau latihan ini baru pertama kali |
| `weightKg` | number | yang benar-benar dipakai |
| `targetRepMin` / `targetRepMax` | number | |
| `reps` | number | repetisi yang berhasil |
| `rir` | `"0" \| "1-2" \| "3+"` | sisa rep ("Masih kuat berapa rep lagi?"), wajib dipilih |
| `pain` | boolean | ditandai lewat tombol Sakit/nyeri (bagian 10.4) |
| `isBonus` | boolean | set bonus dari volume adaptif (bagian 8.5) |
| `workStartedAt` / `workEndedAt` | string | |
| `restPlannedSec` / `restActualSec` | number | |
| `skipped` | boolean | |

**`bodyCheckins`** (check-in mingguan di luar gym, bagian 11.13; semua kolom opsional)

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | uuid | |
| `date` | string | |
| `bodyweightKg` | number \| null | |
| `waistCm`, `chestCm`, `armCm` | number \| null | lingkar tubuh, disarankan sebulan sekali |
| `sleep` | `"<6" \| "6-7" \| "7-8" \| "8+"` \| null | rata-rata jam tidur seminggu |
| `protein` | `"most" \| "some" \| "rarely"` \| null | seberapa sering target protein tercapai |

**`exerciseStates`** (status progres per latihan, dihitung ulang setelah tiap sesi)

| Field | Tipe | Keterangan |
|---|---|---|
| `exerciseId` | string | primary key |
| `workingWeightKg` | number | beban kerja saat ini |
| `nextWeightKg` | number | rekomendasi untuk sesi berikutnya |
| `reason` | string | "Naik 2,5 kg karena semua set mencapai 10 repetisi" |
| `failStreak` | number | berapa sesi berturut-turut gagal capai repMin |
| `lastPerformedAt` | string | |
| `bestE1rmKg` | number | perkiraan 1RM terbaik (untuk deteksi PR) |

`exerciseStates` sebenarnya bisa dihitung ulang dari `setLogs`, jadi kalau datanya aneh, app bisa membangun ulang dari riwayat.

**Latihan yang belum pernah dikerjakan tidak punya baris di `exerciseStates` sama sekali** (bukan baris berisi 0). Itu yang memberi tahu app "minta input beban dulu", dan menjamin tidak ada angka palsu yang ikut dihitung. Di `setLogs`, set pertama seperti ini disimpan dengan `recommendedWeightKg = null`.

---

## 7. Resep latihan Push / Pull / Leg

### 7.1 Tetap atau berganti-ganti?

Resep **tetap** (sesuai keinginanmu). Progres beban paling mudah diukur kalau latihannya sama, dan kamu tidak perlu mikir di gym. Resep dievaluasi tiap 8–12 minggu; kalau diubah, `routineVersion` naik dan riwayat lama tetap aman.

### 7.2 Resep v0.4 (tujuan: badan lebih besar, prioritas upper back)

**Perubahan v0.4 dari review:** volume dinaikkan untuk otot yang tadinya cuma 3 set (lats, bisep, bahu samping), dada dapat cable fly, hamstring dapat 1 set tambahan, latihan kecil (lateral raise, rear delt, face pull) memakai rentang sampai 20 rep. Setiap latihan sekarang punya **pengganti** (untuk alat penuh/tidak ada, atau kalau terasa nyeri).

Durasi normal sekitar **60–70 menit** termasuk pemanasan. Ada **mode waktu mepet ~35 menit** (bagian 7.8).

#### Push Day (dada, bahu, trisep) — 21 set

| # | Latihan | Set × Rep | Istirahat | Pengganti |
|---|---|---|---|---|
| 1 | Dumbbell Bench Press | 3 × 6–10 | 150 dtk | Barbell Bench Press |
| 2 | Incline Dumbbell Press | 3 × 8–12 | 90 dtk | Incline Machine Press |
| 3 | Seated Dumbbell Shoulder Press | 2 × 8–12 | 90 dtk | Machine Shoulder Press |
| 4 | Dumbbell Lateral Raise | 4 × 12–20 | 60 dtk | Cable Lateral Raise |
| 5 | Cable Fly | 2 × 12–15 | 60 dtk | Pec Deck |
| 6 | Triceps Rope Pushdown | 3 × 10–15 | 60 dtk | Straight-Bar Pushdown |
| 7 | Overhead Cable Triceps Extension | 2 × 10–15 | 60 dtk | Dumbbell Overhead Extension |
| 8 | Face Pull | 2 × 12–20 | 60 dtk | Band Pull-Apart |

#### Pull Day (punggung, bahu belakang, bisep) — fokus upper back — 21 set

| # | Latihan | Set × Rep | Istirahat | Pengganti |
|---|---|---|---|---|
| 1 | Chest-Supported Row | 3 × 8–12 | 120 dtk | One-Arm Dumbbell Row |
| 2 | Lat Pulldown (mesin) | 4 × 8–12 | 90 dtk | Assisted Pull-up |
| 3 | Wide-Grip Seated Cable Row | 3 × 10–12 | 90 dtk | Machine Row |
| 4 | Reverse Pec Deck | 3 × 12–20 | 60 dtk | Bent-Over Dumbbell Rear Delt Fly |
| 5 | Face Pull | 3 × 12–20 | 60 dtk | Band Pull-Apart |
| 6 | EZ-Bar Curl | 3 × 8–12 | 60 dtk | Dumbbell Curl |
| 7 | Hammer Curl | 2 × 10–15 | 60 dtk | Cable Rope Curl |

#### Leg Day (kaki, bokong, betis) — 18 set

| # | Latihan | Set × Rep | Istirahat | Pengganti |
|---|---|---|---|---|
| 1 | Barbell Back Squat | 3 × 6–10 | 150 dtk | Hack Squat / Smith Machine Squat |
| 2 | Romanian Deadlift | 3 × 8–10 | 120 dtk | Dumbbell Romanian Deadlift |
| 3 | Leg Press | 3 × 10–12 | 90 dtk | Goblet Squat |
| 4 | Seated / Lying Leg Curl | 4 × 10–15 | 60 dtk | (jenis leg curl yang lain) |
| 5 | Leg Extension | 2 × 12–15 | 60 dtk | Bulgarian Split Squat |
| 6 | Standing Calf Raise | 3 × 10–15 | 60 dtk | Seated Calf Raise |

Pengganti dipilih yang alatnya umum. Yang belum kamu cek: alat Chest-Supported Row dan mesin Reverse Pec Deck; kalau tidak ada, app langsung pakai penggantinya.

### 7.3 Volume per minggu (jawaban untuk poin "volume kurang")

Patokan umum hipertrofi: **sekitar 10 set atau lebih per otot per minggu**. Hitungan set langsung per putaran (Push + Pull + Legs masing-masing sekali):

| Otot | Set per putaran (v0.3 → v0.4) | 3 sesi/minggu (1 putaran) | 6 sesi/minggu (2 putaran) |
|---|---|---|---|
| Upper back | 14 → 14 | 14 ✅ | 28 ✅ |
| Dada | 6 → **8** | 8 (+ bantuan dari shoulder press) | 16 ✅ |
| Quads | 8 → 8 | 8 | 16 ✅ |
| Hamstring | 6 → **7** | 7 | 14 ✅ |
| Lats | 3 → **4** (+ bantuan dari 6 set row) | ±7 | ±14 ✅ |
| Bisep | 3 → **5** (+ bantuan dari row dan pulldown) | ±8 | ±16 ✅ |
| Trisep | 5 → 5 (+ bantuan dari bench dan incline) | ±8 | ±16 ✅ |
| Bahu samping | 3 → **4** | 4 | 8 |

Tabel ini hanya menghitung otot utama. App juga menghitung otot pembantu setengah set (8.5), jadi angka di layar Kondisi otot bisa sedikit lebih tinggi.

Kesimpulan jujur: **PPL paling pas kalau kamu latihan 4–6x seminggu.** Kalau cuma 3x seminggu, upper back tetap aman, tapi beberapa otot berada di sekitar 7–9 set. Karena kamu tidak mau menetapkan frekuensi di depan, app menyelesaikannya secara **adaptif** (bagian 8.5): app membaca frekuensimu yang sebenarnya, menambah **set bonus** untuk otot yang kurang, dan review mingguan memberi tahu kalau satu sesi tambahan akan membantu.

### 7.4 Waktu istirahat

60 detik untuk latihan isolasi, **90–150 detik untuk latihan berat** (bench, squat, row), karena istirahat lebih panjang di latihan compound menghasilkan repetisi lebih banyak. Di Pengaturan ada pengali istirahat global.

### 7.5 Pemanasan

- **Pemanasan umum 5 menit** di awal setiap sesi (sepeda statis, rowing, atau jalan cepat di treadmill), muncul sebagai satu layar dengan timer yang bisa di-skip.
- **Set pemanasan otomatis** untuk latihan berat pertama dan RDL:
  - Bench Press, Squat: 2 set (50% × 8, 75% × 4)
  - Chest-Supported Row, Romanian Deadlift: 1 set (60% × 6)
- Set pemanasan ditandai beda, tidak dihitung untuk progres, dan bisa di-skip. Kalau latihan baru pertama kali (belum ada beban kerja), app tidak menghitung pemanasan; coach cuma mengingatkan "pemanasan ringan dulu ya".

### 7.6 Pengganti latihan (versi 1)

- Semua latihan punya pengganti (`alternativeExerciseIds`), terlihat sebagai tombol **"Ganti"** di layar Intro Latihan.
- Dipakai untuk dua hal: **alat tidak ada / penuh**, dan **nyeri** (bagian 10.4).
- Pengganti berlaku **untuk sesi itu saja**. Kalau dipilih 2 sesi berturut-turut, app bertanya sekali apakah mau dijadikan default (disimpan di `settings.exerciseSwaps`, bisa dikembalikan di Pengaturan).
- Beban dan progres pengganti dihitung **terpisah**. Pertama kali dikerjakan, beban diminta diisi seperti latihan baru (bagian 9.5).

### 7.7 Keamanan saat latihan sendirian (bench dan squat)

Ditampilkan di layar Intro Latihan untuk Bench Press dan Squat:
- **Squat:** lakukan di dalam squat rack dengan **safety bar/pin** dipasang sedikit di bawah posisi terendahmu.
- **Bench:** pakai rack dengan safety arm, atau minta spotter untuk set berat. Kalau benar-benar sendiri tanpa safety, jangan pasang klip supaya pelat bisa dimiringkan dan dilepas kalau terjebak, atau pakai Dumbbell Bench Press.
- **Target "sisa rep" untuk bench dan squat minimal 1–2** (jangan sampai gagal total), app tidak menyarankan 0 sisa rep untuk dua latihan ini.

### 7.8 Mode waktu mepet (~35 menit)

- Pilihan di layar Pratinjau Sesi: **"Waktu mepet"**.
- Isinya: **4 latihan pertama** (yang memang paling penting di tiap hari), maksimal 2–3 set kerja, istirahat × 0,75, tanpa set bonus.
  - Push: Bench, Incline DB, Shoulder Press, Lateral Raise
  - Pull: Chest-Supported Row, Lat Pulldown, Wide-Grip Row, Reverse Pec Deck (semua untuk punggung)
  - Legs: Squat, RDL, Leg Press, Leg Curl
- Latihan yang dilewati tidak dihitung gagal; progresnya tidak berubah.

### 7.9 Tujuan: badan lebih besar

Semua resep memakai rentang repetisi hipertrofi (6–20 rep), dikerjakan sampai tersisa sekitar 1–2 repetisi sebelum gagal (bagian 9). Di luar gym, otot juga butuh makan, protein, dan tidur yang cukup, jadi app punya check-in mingguan sederhana (bagian 11.13).

---

## 8. Logika coach: rekomendasi hari latihan

### 8.1 Ide dasar

- **Tidak ada target frekuensi.** Kamu latihan sesering yang kamu bisa; coach yang menyesuaikan dari data minggu ini.
- **Fokus utama: upper back.** Karena itu urutan rotasinya **Pull → Push → Legs**, dan Pull selalu jadi hari pertama setiap kali rotasi mulai dari awal.
- **Absen lama = mulai dari awal.** Kalau kamu tidak latihan 7 hari atau lebih, rotasi diulang dari Pull (upper back), sesuai yang kamu mau.
- **Tidak boleh ada hari yang terlewat terus.** Makin lama satu jenis hari tidak dilatih, makin tinggi skornya, supaya kaki tidak ketinggalan kalau kamu sering pilih manual.
- **Yang dilihat otot, bukan nama hari.** Set yang benar-benar dikerjakan dihitung per otot. Latihan yang dilewati, sesi setengah jalan, dan face pull di Push semuanya dihitung apa adanya.
- **Otot harus pulih dulu.** Lama pulih tergantung jumlah set, sisa rep, dan besar otot, bukan 48 jam rata.
- **Istirahat juga saran.** Kalau semua otot utama belum pulih, atau sudah 6 hari latihan berturut-turut, coach menyarankan istirahat.

### 8.2 Algoritma

Kode: `src/coach/recommendDay.ts` (keputusan) dan `src/coach/volume.ts` (hitungan otot).

```
set(otot)    = set kerja yang selesai: 1 untuk otot utama, 0,5 untuk otot pembantu
               (pemanasan dan set yang dihentikan karena nyeri tidak dihitung)
cakupan(sesi) = bagian dari resep hari itu yang benar-benar dikerjakan, per otot
jam pulih    = maks × (1 − e^(−beban / 7,5))
               maks 72 jam otot besar, 60 jam otot kecil
               beban = set × 1,25 (sisa 0 rep) · × 1 (sisa 1–2) · × 0,75 (sisa 3+)
               contoh otot besar: 2 set = 17 jam, 8 set = 47 jam, 14 set = 61 jam
               dilatih lagi sebelum pulih: setengah sisa jamnya ditambahkan

Langkah 1 — Hari mana yang paling dibutuhkan?
  belum ada sesi valid            → Pull
  sesi valid terakhir ≥ 7 hari lalu → Pull lagi dari awal
    (kecuali jeda sebelumnya juga ≥ 7 hari dan sekarang < 14 hari: itu ritmemu,
     bukan absen; tanpa ini orang yang latihan seminggu sekali dapat Pull terus)
  selain itu, skor tertinggi:
    skor = hari sejak terakhir dilatih / 7     (sesi dihitung kalau cakupan ≥ 35%;
                                                belum pernah = 28 hari)
         + bagian set hari itu yang masih kurang dari target minggu ini (0–1)
         + prioritas (Pull 0,25 · Push 0,15 · Legs 0)

Langkah 2 — Sudah pulih?
  siap = otot utama hari itu sisa ≤ 8 jam, dan rata-rata otot lainnya cukup segar
  kalau pilihan belum siap → hari siap dengan skor tertinggi
  kalau tidak ada yang siap → istirahat, sambil menyebut hari yang paling siap

Langkah 3 — Sudah 6 hari berturut-turut?  → istirahat
```

Kalau volume tiap hari sama, skor ini menghasilkan rotasi Pull → Push → Legs biasa. Jadi rotasi tetap jadi default waktu data masih sedikit.

### 8.3 Contoh skenario

| Skenario | Riwayat | Rekomendasi | Alasan yang ditampilkan |
|---|---|---|---|
| Pertama kali pakai | belum ada | **Pull** | "Kita mulai dari upper back" |
| **Baru sekali, dan itu Push** | Push kemarin | **Pull** (dulu: Legs) | "Upper back prioritasmu, dan belum dilatih minggu ini" |
| Minggu normal | Pull Senin, Push Rabu, hari ini Jumat | **Legs** | "Giliran kaki" |
| Lanjut ke putaran 2 | Pull Senin, Push Selasa, Legs Kamis, hari ini Sabtu | **Pull** | "Putaran baru, upper back lagi" |
| Absen seminggu | sesi terakhir Legs 12 hari lalu | **Pull** | "Udah 12 hari nih, kita mulai lagi dari upper back" |
| Kamu pilih manual | Pull Senin, Push Rabu, Pull lagi Jumat (pilihanmu), hari ini Sabtu | **Legs** | "Kaki belum dilatih minggu ini" |
| Sesi setengah jalan | Push Senin, Pull Selasa berhenti setelah 3 set, hari ini Rabu | **Pull** | "Pull terakhir belum tuntas, kita lanjutkan" |
| Semua belum pulih | Push Minggu 18:00, Legs Senin 07:00, Pull Senin 19:00; buka app Selasa 07:00 | **Istirahat** (paling siap: Push) | "Semua otot masih pemulihan. Kalau mau latihan, Push paling siap, atau istirahat dulu juga oke." |
| Latihan 2x sehari | Pull pagi, buka app sore | **Push** | "Pull tadi, sekarang giliran Push" |
| 6 hari berturut-turut | latihan tiap hari Senin–Sabtu, hari ini Minggu | **Istirahat** | "Kamu sudah latihan 6 hari berturut-turut..." |

Dengan aturan ini, kalau kamu latihan 4–6x seminggu, **Pull otomatis kebagian 2x**, jadi upper back dapat volume paling banyak.

### 8.4 Cara ditampilkan

- Kartu rekomendasi diberi badge "Rekomendasi Coach" dan alasan singkat dalam bahasa manusia (contoh di tabel atas).
- Di Home ada strip **"Minggu ini"**: Pull ✓ · Push ✓ · Legs – supaya kamu lihat sendiri posisinya.
- Dua pilihan lain tetap bisa dipilih bebas, dengan info "terakhir: 2 hari lalu".
- Kalau kamu pilih yang bukan rekomendasi, tidak ada omelan; coach cuma bilang "Oke, gas!".
- Tombol **"Lihat kondisi otot"** di kartu Minggu ini: tiap otot siap atau pulih berapa lama lagi, dan set 7 hari terakhir dibanding target.

### 8.5 Volume adaptif dan set bonus (jawaban untuk "frekuensi tidak ditetapkan")

App tidak bertanya "berapa hari seminggu" sebagai syarat. Semuanya dibaca dari data (`bonusSets` di `src/coach/volume.ts`):

```
frekuensi    = jumlah sesi valid 14 hari terakhir / 2
rata2(otot)  = set 14 hari terakhir / 2          (set asli, bukan perkiraan resep)
target(otot) = 10 set per minggu, upper back 14
               (bahu depan, lengan bawah, punggung bawah tanpa target: sudah ikut
                kerja di press, curl, dan squat)
```

**Set bonus:**
- Untuk otot yang rata-ratanya kurang minimal 1 set dari target, latihan isolasinya dapat **+1 set** (contoh: Lateral Raise 4 → 5). Yang paling kurang didahulukan.
- Batas: maksimal +1 set per latihan dan **+4 set per sesi**.
- Tidak ada bonus kalau: data belum 2 minggu, frekuensi ≥ 5 sesi per minggu, baru kembali setelah absen 7+ hari, ototnya belum pulih, atau mode waktu mepet.
- **Berubah dari rencana awal:** 2 minggu pertama tidak lagi dianggap 4 sesi per minggu. Menambah set tanpa data cuma bikin pegal.
- Di layar Pratinjau Sesi terlihat kartu "Set bonus +N" dengan otot yang kurang, dan bisa dimatikan per sesi.

**Review mingguan** (bagian 11.13) memberi tahu otot mana yang di bawah target dan, kalau perlu, menyarankan "minggu ini coba tambah satu sesi Push".

**💡 Catatan:** kalau ternyata kamu konsisten cuma 3x seminggu selama berbulan-bulan, program **Full Body 3 hari** sebenarnya lebih efisien daripada PPL. Itu bisa jadi mode tambahan setelah versi 1, tanpa mengubah data. App baru menyebut ini (di layar Kondisi otot) setelah 6 minggu data yang rutin dengan rata-rata 3x seminggu atau kurang (`fullBodyFit`).

---

## 9. Logika coach: rekomendasi beban

### 9.1 Metode: Double Progression

Metode paling umum dan aman untuk latihan beban rentang repetisi:

1. Setiap latihan punya rentang rep, misalnya **6–10**.
2. Kamu pakai beban yang sama sampai **semua set mencapai batas atas (10 rep)**.
3. Begitu tercapai, sesi berikutnya beban **naik satu langkah** (misalnya +2,5 kg) dan repetisi turun lagi ke sekitar batas bawah. Lalu ulangi.

### 9.2 Aturan lengkap (setelah setiap sesi, per latihan)

Ambil semua set kerja (bukan pemanasan, bukan 0 rep) latihan itu di sesi terakhir. Setiap set punya **reps** dan **sisa rep (RIR)**: `0`, `1–2`, atau `3+`. Rasa "berat" bukan alasan menahan beban; yang dipakai RIR.

Dua angka bantu:

- **Kapasitas set** = reps + sisa rep (`0` → 0, `1–2` → 1,5, `3+` → 3).
- **Perkiraan rep di beban lain** (Epley dibalik) = `30 × (e1RM / bebanBaru − 1)`, memakai set terlemah. Untuk mesin bantu dan band tidak bisa dihitung, jadi memakai aturan rep biasa.

**Beban kerja sesi itu** = beban terberat yang mencapai repMin. Kalau tidak ada, beban paling ringan yang dipakai. Jadi kalau beban diturunkan di tengah sesi, set yang lebih ringan ikut dihitung.

Dicek dari atas, yang pertama cocok dipakai:

| Keadaan | Keputusan |
|---|---|
| Ada nyeri | Tahan. Nyeri 2 sesi berturut-turut → turun ±10% |
| Semua set repMax, semua RIR 3+ | Naik 2 langkah, kalau masih ≤ +10% dan perkiraan rep ≥ repMin. Kalau tidak, 1 langkah |
| Semua set ≥ repMin, semua RIR 3+ | Naik 1 langkah kalau perkiraan rep ≥ repMin |
| Semua set repMax | Naik 1 langkah kalau perkiraan rep ≥ repMin. Kalau belum, tahan dan kejar rep lebih tinggi dulu |
| **Set 1** di bawah repMin | Gagal ke-1: coba lagi. Gagal ke-2 berturut-turut: turun |
| 3 sesi di beban sama tanpa tambahan rep | Kalau langkahnya > 10% dan perkiraan rep ≥ repMin − 2: coba naik. Selain itu turun ±10%, lalu bangun lagi |
| Set 1 cukup, set akhir jatuh | Tahan. Itu capek, bukan gagal → istirahat lebih lama, sisakan 1–2 rep |
| Lainnya | Tahan, tambah rep |

**Lompatan besar:** batas atas rep dinaikkan **secukupnya** supaya setelah naik satu langkah perkiraannya masih ≥ repMin (maksimal 20 untuk isolasi, 15 untuk compound). Contoh: dumbbell 14 kg target 8–12 menjadi 8–15. Kalau batas maksimal itu sudah tercapai tapi lompatannya masih kejauhan, beban tetap naik dengan **target bawah yang realistis** (misal 9–20), dan itu tidak dihitung gagal. Rentang ini tetap selama satu sesi; mengetik beban tidak mengubahnya.

**Turun hanya kalau membantu:** dipilih langkah terkecil yang perkiraannya ≥ repMin + 1. Kalau satu langkah malah membuat beban terlalu ringan (misal dumbbell 9 → 6,5 kg), beban tetap. Beban barbell tidak pernah diturunkan di bawah bar kosong.

**Sesi pertama** dipercaya apa adanya: aturannya sama, karena perkiraan rep sudah menahan lompatan yang berlebihan.

**Kalau lama tidak latihan** (dihitung saat sesi dimulai):
- Lebih dari 14 hari → turun ±10%. Lebih dari 30 hari → ±20%.
- Dibulatkan ke langkah terdekat. Kalau 10% kurang dari setengah langkah, beban tidak diturunkan, tapi juga tidak naik.
- Hitungan gagal dan mentok mulai dari nol lagi.

**Pembulatan:** selalu dibulatkan ke kelipatan `weightIncrementKg` yang ada di alat:

| Jenis alat | Kenaikan default |
|---|---|
| Barbell latihan atas (bench, row) | 2,5 kg |
| Barbell kaki (squat, RDL) | 5 kg |
| Dumbbell | 2 kg per tangan (asumsi; tinggal diubah per latihan kalau dumbbell di gym-mu beda) |
| Mesin / cable | 5 kg (atau sesuai pelat mesin) |

### 9.3 Penyesuaian di tengah sesi

Coach melihat **semua set hari ini** untuk latihan itu dan istirahat yang sebenarnya, bukan cuma set terakhir:

| Keadaan | Saran di layar istirahat |
|---|---|
| RIR 3+ dan perkiraan rep di beban berikutnya ≥ repMin | **[Pakai X kg]** / **[Tetap]**, ditawarkan sekali per beban |
| Kapasitas < repMin, belum ada set kuat di beban ini | Kelebihan berat → **[Pakai X kg]** yang lebih ringan |
| Tadi ada set kuat, sekarang jatuh, istirahat < 3 menit | Capek → **[Tambah 1 menit]**, beban tetap, sisakan 1–2 rep |
| Jatuh dua set berturut-turut, atau istirahat sudah ≥ 3 menit | Turun kalau membantu; kalau tidak, tetap dan rep kurang tidak apa-apa |

Set sampai habis (RIR 0) yang masih di dalam rentang cuma mendapat pengingat untuk menyisakan 1–2 rep. Set 0 rep tidak dicatat: tombolnya menjadi "lewati set ini".

### 9.4 Kalau kamu ubah beban sendiri

- Beban yang benar-benar kamu pakai yang dicatat (`weightKg`), dan itu yang jadi dasar rekomendasi berikutnya.
- Beban berbeda dibandingkan pakai **perkiraan 1RM (rumus Epley)**:
  `e1RM = beban × (1 + reps / 30)`
  Dipakai untuk deteksi **rekor pribadi (PR)** dan grafik progres yang adil walau beban/reps berubah-ubah.
- **Isian rep otomatis** memakai set yang sama di sesi lalu. Kalau bebannya beda, repnya dikonversi. Layar Siap juga memberi target kecil: "Sesi lalu set ini 9 rep. Coba 10 ya."
- **Barbell diisi beban total** (bar + semua pelat), dan label menunjukkan hitungannya. Angka di bawah berat bar tidak pernah diubah atau ditebak: ada penjelasan di layar, tidak ada set pemanasan otomatis, dan tidak dihitung sebagai rekor.

### 9.5 Beban awal (latihan pertama kali) — keputusan v0.2

**Tidak ada beban awal yang diisi di depan, dan tidak ada angka 0 palsu.**

- Kalau sebuah latihan **belum pernah** kamu kerjakan di app, layar Intro Latihan tidak menampilkan rekomendasi. Kolom beban **kosong** dan kamu **wajib mengisi** beban yang akan dipakai sebelum bisa tekan Mulai. Tulisan contoh di kolom kosong (misalnya "bar kosong = 20 kg") hanya petunjuk, tidak disimpan.
- Coach bilang: "Latihan baru! Pakai beban yang terasa pas buat 8–12 rep, nanti aku yang hitung selanjutnya."
- Di set ke-2 dan ke-3, beban terisi otomatis dengan beban set sebelumnya (bisa diubah).
- Semua set pertama ini disimpan dengan `recommendedWeightKg = null`, jadi **tidak ikut dihitung sebagai "saran yang gagal/berhasil"**. Yang dipakai hanya data asli: beban dan repetisi yang benar-benar kamu kerjakan.
- **Mulai sesi berikutnya**, rekomendasi dihitung dengan aturan di 9.2 dari data asli itu. Kalau di sesi pertama bebanmu berbeda-beda antar set, yang jadi dasar adalah beban set **terberat yang mencapai minimal batas bawah repetisi** (berlaku juga untuk sesi berikutnya).
- Langkah onboarding "isi beban awal" **dihapus**.

### 9.6 Deload (minggu ringan)

> **Status: sudah dibuat** (`src/coach/deload.ts`).

Otot dan sendi butuh minggu ringan sesekali supaya progres tidak mandek.

**Kapan coach menawarkan deload** (salah satu):
- Sudah **6 minggu latihan** sejak deload terakhir atau sejak absen 7+ hari. Yang dihitung: minggu Senin–Minggu yang sudah lewat dengan minimal 2 sesi. Minggu dengan 1 sesi tidak dihitung, tapi juga tidak mengulang hitungan.
- Performa turun: **3 latihan atau lebih** gagal capai repMin di 2 sesi berturut-turut, dua-duanya dalam 14 hari terakhir. "Gagal" sama dengan 9.2: set 1 di bawah repMin. Sesi dengan nyeri tidak dihitung.

Tidak ditawarkan kalau kamu sedang absen 7+ hari: itu sudah istirahat.

Di Home: "Udah 6 minggu latihan rutin. Minggu ini kita ringan dulu ya?" **[Oke, deload]** atau **[Nanti dulu]** (ditanya lagi setelah 7 hari). Selama deload ada kartu "Minggu ringan" dengan tanggal terakhir dan tombol **Akhiri**. Kalau diakhiri sebelum ada sesi ringan, deload itu dianggap tidak pernah terjadi.

**Isi minggu deload** (7 hari, hari kamu menyetujui = hari 1):
- Set kerja kira-kira setengah (4 → 2, 3 → 2, 2 → 1). Dengan "Waktu mepet" tidak dibagi dua lagi.
- Beban 90% dari beban kerja, dibulatkan ke langkah alat, dan tidak pernah lebih berat dari saran biasa. Kalau satu langkah terlalu besar (dumbbell ringan), beban tetap dan hanya set yang berkurang.
- Target sisa rep 3+. Jadi tidak ada saran "kurang berat" di tengah sesi (9.3); saran turun beban tetap ada.
- Tidak ada set bonus, juga tidak dalam 14 hari setelah sesi ringan terakhir, karena volume yang rendah itu disengaja.
- Label "Minggu ringan" di Pratinjau Sesi.

**Progres tidak berubah:** sesi deload dilewati di hitungan beban, rekor, grafik, dan "mentok". Yang maju hanya tanggal terakhir latihan, supaya tidak dikira absen lama (9.2). Setelahnya kembali ke saran sebelum deload. Satu pengecualian demi aman: kalau ada **nyeri** di sesi deload, beban sesudahnya tidak naik.

**Review mingguan** ikut tahu: selama deload ditawarkan, berjalan, atau baru selesai, sarannya tidak menyuruh tambah sesi. Nyeri tetap didahulukan.

**Penyimpanan:** `lastDeloadAt`, `deloadUntil`, `deloadSnoozedUntil` di settings dan tanda `deload` di sesi. Semuanya opsional, jadi backup lama tetap bisa di-import.

### 9.7 Contoh

Bench Press 3 × 6–10, increment 2,5 kg.

| Sesi | Beban | Reps (set 1/2/3) | Keputusan sesi berikutnya |
|---|---|---|---|
| 1 | 50 kg | 10 / 9 / 8 | Tahan 50 kg (belum semua 10) |
| 2 | 50 kg | 10 / 10 / 10 | **Naik ke 52,5 kg** |
| 3 | 52,5 kg | 8 / 7 / 5 | Set 1 kuat, set 3 capek → tahan, istirahat lebih lama |
| 4 | 52,5 kg | 5 / 5 / 4 (habis) | Set 1 di bawah 6 → gagal ke-1, tahan |
| 5 | 52,5 kg | 5 / 4 / 4 (habis) | Gagal ke-2 → **turun ke 47,5 kg** |

Semua rumus ini akan punya unit test.

---

## 10. Alur sesi latihan (state machine)

### 10.1 Timer kerja — keputusan v0.2: stopwatch + isi repetisi

Kamu menjelaskan timer kerja sekitar 60 detik untuk mengerjakan satu set.

**💡 Saran:** untuk latihan beban, yang menentukan progres adalah **repetisi dan beban, bukan durasi**. Set 10 rep bench bisa selesai 25 detik; set 15 rep calf raise bisa 45 detik. Countdown 60 detik membuat kamu menunggu tanpa alasan, atau malah tergesa-gesa.

Usulanku:
- **Default: stopwatch hitung naik** selama set (biar tahu tempo), kamu tekan **Selesai** kapan pun set selesai.
- Setelah Selesai, muncul **input repetisi** dan **sisa rep** (bagian 11.7).
- **Opsi di Pengaturan: mode countdown 60 detik** persis seperti yang kamu jelaskan, kalau kamu lebih suka.

**Diputuskan (21 Des 2026):** default stopwatch hitung naik + isi repetisi. Mode countdown tetap ada sebagai opsi di Pengaturan.

### 10.2 Diagram alur

```
[Home] → [Pilih Hari] → [Pratinjau Sesi] → (Mulai Latihan: buka audio + wake lock)
   │
   ▼
┌─► [Intro Latihan]  nama, animasi gerakan, tips, beban rekomendasi (+/−)
│        │ "Siap"
│        ▼
│   ┌─► [Siap Set N]   "Set 2 dari 3 · 52,5 kg · target 6–10 rep"   [Mulai]
│   │      │
│   │      ▼
│   │   [Set Berjalan]  stopwatch / countdown, maskot menyemangati   [Selesai]
│   │      │
│   │      ▼
│   │   [Catat Set]  reps (+/−), rasa (opsional)  → disimpan ke DB
│   │      │
│   │      ├── masih ada set ──► [Istirahat]  countdown, ±15 dtk, skip,
│   │      │                     pratinjau set berikutnya, saran beban
│   │      │                        │ habis → bunyi + banner "Ayo set 3!"
│   └──────┼────────────────────────┘
│          │
│          ├── set terakhir, masih ada latihan ──► [Istirahat] → [Transisi]
│          │       "Bench Press beres! Selanjutnya: Incline Dumbbell Press"
└──────────┘
           │
           └── latihan terakhir selesai ──► [Ringkasan] → [Home]
```

### 10.3 Aturan tambahan

- **Skip set / skip latihan**: bisa, dicatat `skipped`.
- **Akhiri sesi lebih awal**: tombol di menu; sesi disimpan sebagai `completed` kalau ≥50% set dikerjakan, selain itu `abandoned` (tetap tersimpan di riwayat).
- **Lanjutkan sesi**: posisi terakhir disimpan setiap perubahan fase. Kalau app ditutup dan dibuka lagi, kembali ke posisi yang sama dan timer dihitung ulang dari timestamp.
- **Kembali / koreksi**: set yang sudah dicatat bisa diedit dari daftar set di layar latihan.
- **Superset**: model data mendukung (`supersetGroup`); kalau dua latihan satu grup, alurnya A1 → A2 → istirahat → A1 → A2. Resep v1 belum memakai superset kecuali kamu mau.

### 10.4 Tombol "Sakit / nyeri"

Terpisah dari sisa rep, karena **berat itu normal, nyeri tidak**.

- Ada di layar Set Berjalan dan Catat Set, selalu terlihat.
- Kalau ditekan:
  1. Set saat itu dicatat dengan `pain = true` (reps yang sempat dikerjakan tetap bisa diisi).
  2. Gerakan **dihentikan**; app tidak lanjut ke set berikutnya untuk latihan ini.
  3. Pilihan: **[Ganti dengan {pengganti}]** (mulai dengan beban ringan) atau **[Lewati latihan ini]**.
  4. Coach: "Oke, berhenti dulu. Kalau nyerinya tajam atau tidak hilang, cek ke dokter atau fisioterapis ya."
- Efek ke progres: beban latihan itu **tidak pernah dinaikkan** setelah ada nyeri (bagian 9.2).
- Kalau nyeri ditandai di latihan yang sama **2 sesi berturut-turut**, coach menyarankan memakai pengganti sebagai default dan mengingatkan untuk periksa.

### 10.5 Implementasi timer

```ts
interface TimerState {
  kind: "work" | "rest";
  startedAt: number;      // Date.now()
  endsAt?: number;        // hanya countdown
  pausedRemainingMs?: number;
}
// sisa = endsAt - Date.now(), dihitung ulang tiap frame (requestAnimationFrame)
// dan saat event "visibilitychange" ketika app dibuka lagi.
```

Tidak memakai `setInterval` sebagai sumber kebenaran, karena di iOS interval berhenti saat background.

---

## 11. Layar per layar

Navigasi utama (tab bar bawah, disembunyikan saat sesi berjalan): **Home · Riwayat · Pengaturan**.

### 11.1 Onboarding (hanya pertama kali)

1. Maskot menyapa: "Halo! Aku Buddy, coach kamu."
2. Kalau dibuka dari Safari (bukan Home Screen): panduan install bergambar, langkah 1–2–3.
3. **Profil singkat (semua opsional, bisa dilewati, sekitar 1 menit):**
   - Pengalaman latihan: pemula (< 6 bulan), menengah (6 bulan–2 tahun), lanjut (> 2 tahun)
   - Berat badan (untuk target protein dan grafik)
   - Perkiraan hari latihan per minggu (hanya dipakai 2 minggu pertama sebelum ada data, bagian 8.5)
   - Waktu per sesi: ~35 / ~60 / ~75 menit (kalau ~35, mode waktu mepet jadi default)
   - Riwayat cedera: bahu, siku, punggung bawah, lutut, atau tidak ada
   
   Efeknya: **pemula** dapat target sisa rep 2–3 (lebih santai, fokus teknik) dan tips teknik yang lebih banyak. **Riwayat cedera** membuat app menyarankan pengganti yang lebih ramah untuk bagian itu sejak awal (misalnya cedera bahu → Machine Shoulder Press dan Dumbbell Bench Press). Data ini hanya tersimpan di HP.
4. Minta izin storage persisten (otomatis, tanpa dialog di iOS).
5. Selesai → Home. (Tidak ada pengisian beban di onboarding; beban diisi saat pertama kali mengerjakan tiap latihan, lihat 9.5.)

### 11.2 Home

- **Atas:** maskot + sapaan sesuai waktu ("Selamat sore!") dan kalimat coach.
- **Kartu besar:** "Hari ini rekomendasinya **Leg Day**" + alasan singkat + tombol **Mulai Latihan**.
- **Banner** (kalau ada): sesi belum selesai → Lanjutkan; pengingat backup; tawaran deload; **review mingguan** baru (awal minggu); check-in mingguan.
- **Minggu ini:** strip Pull / Push / Legs dengan tanda ✓ untuk yang sudah dilatih minggu ini, 7 bulatan hari (abu tua = latihan, abu muda = istirahat), jumlah sesi minggu ini, streak minggu.
- **Sesi terakhir:** mini kartu (jenis, tanggal, durasi, total volume) → ketuk ke detail.

### 11.3 Pilih Hari

- Tiga kartu: **Push**, **Pull**, **Leg**.
- Kartu rekomendasi lebih besar/ditonjolkan, badge "Rekomendasi Coach", alasan.
- Tiap kartu: ikon, otot yang dilatih, "terakhir: 3 hari lalu", perkiraan durasi.
- Ketuk kartu → Pratinjau Sesi.

### 11.4 Pratinjau Sesi

- Daftar latihan berurutan: nama, set × rep, beban rekomendasi, ikon naik/tahan/turun dibanding sesi lalu.
- Perkiraan durasi total.
- Set bonus (kalau ada) dengan alasannya, bisa dimatikan untuk sesi ini.
- Pilihan **Waktu mepet (~35 menit)** (bagian 7.8).
- Kalau minggu deload: label "Minggu ringan" dan set/beban yang sudah dikurangi.
- Tombol besar **Mulai Latihan** → layar **pemanasan umum 5 menit** (timer, bisa di-skip) → latihan pertama. Ini juga momen membuka audio dan wake lock.

### 11.5 Intro Latihan

- Nomor latihan "2 dari 6" + progress bar sesi.
- **Animasi gerakan** (loop) + 2–4 tips teknik + **2–3 kesalahan umum** ("Jangan: pantat terangkat dari bangku").
- Bench dan Squat: kotak **keamanan latihan sendirian** (bagian 7.7).
- Tombol **Ganti** (alat penuh / tidak ada).
- Otot utama.
- **Beban rekomendasi** besar dengan stepper − / + (langkah sesuai alat) dan alasan coach ("Naik 2,5 kg karena minggu lalu semua set 10 rep").
- **Latihan pertama kali:** tidak ada rekomendasi; kolom beban kosong dan wajib diisi dulu (lihat 9.5).
- Untuk dumbbell: label "per tangan".
- Tombol **Siap**.

### 11.6 Siap Set → Set Berjalan

- "Set 2 dari 3", beban, target rep.
- Tombol **Mulai** besar (min. tinggi 64px, tangan berkeringat).
- Saat berjalan: cincin timer besar, maskot animasi "ayo ayo", tombol **Selesai** besar di bawah (jangkauan jempol).

### 11.7 Catat Set (bottom sheet)

- **"Berapa rep berhasil?"** stepper besar, **terisi rep set yang sama di sesi lalu** (bukan target atas). Kalau belum ada sesi lalu, terisi batas bawah target.
- **"Masih kuat berapa rep lagi?"** tiga tombol: **0** · **1–2** · **3+** (wajib dipilih).
- Tombol **Simpan & Istirahat**, **wajib ditekan**. Tidak ada simpan otomatis, supaya HP yang ditaruh tidak membuat data palsu dan menaikkan beban tanpa alasan. Timer istirahat mulai jalan saat Simpan ditekan.
- Tombol **Sakit / nyeri** (bagian 10.4).

### 11.8 Istirahat

- Countdown besar, tombol **−15 dtk**, **+15 dtk**, **Lewati**.
- "Berikutnya: Set 3 · 52,5 kg · 6–10 rep" (atau latihan berikutnya).
- Saran beban dari coach (lihat 9.3) kalau ada.
- Maskot santai (minum, peregangan).
- 3 detik terakhir: beep. Habis: "ding" + maskot melompat "Ayo set 3!" → layar Siap Set.

### 11.9 Transisi Latihan

- Animasi singkat: "Bench Press beres! 💪" + ringkasan kecil (3 set, top set 52,5 × 10).
- "Selanjutnya: Incline Dumbbell Press" → Intro Latihan.

### 11.10 Ringkasan

- Animasi perayaan (konfeti abu-abu/putih, maskot menari).
- "Selamat! Push Day selesai."
- Angka besar: **durasi**, **total volume** (kg), **set selesai**.
- **Rekor baru** (PR) kalau ada.
- **Untuk sesi berikutnya:** daftar latihan yang bebannya naik.
- Catatan opsional.
- Tombol **Selesai** → Home.

### 11.11 Riwayat

- Kalender bulan (hari latihan diarsir abu tua, label P/L/G).
- Daftar sesi terbaru: jenis, tanggal, durasi, volume.
- **Detail sesi:** tabel per latihan (set, beban, rep, rasa), bisa edit/hapus set atau sesi.
- **Progres per latihan:** grafik garis beban kerja dan e1RM dari waktu ke waktu, PR terbaik.

### 11.12 Pengaturan

- **Timer:** mode timer kerja (default hitung naik; opsi countdown + durasi), pengali istirahat.
- **Suara:** on/off, bunyi walau mode silent.
- **Layar:** tetap menyala selama sesi.
- **Coach:** nama maskot, urutan prioritas hari (default Pull → Push → Legs), batas absen untuk mulai ulang (default 7 hari), set bonus on/off, waktu per sesi default.
- **Profil:** pengalaman, berat badan, riwayat cedera (bisa diubah kapan saja).
- **Beban:** edit beban kerja per latihan manual.
- **Latihan:** daftar pengganti alat yang sedang dipakai, dengan tombol kembalikan ke latihan asli.
- **Data:** Export, Import, "Backup terakhir: ...", Hapus semua data (dengan konfirmasi ketik "HAPUS").
- **Tentang:** versi app, cara install ulang.

### 11.13 Review mingguan dan check-in di luar gym

**Review mingguan** (muncul di Home pada hari pertama kamu buka app di minggu baru, Senin–Minggu):
- Jumlah sesi minggu lalu dan total volume.
- **Volume per otot vs target** (bar abu-abu dengan garis target 10, upper back 14).
- Rekor baru dan latihan yang bebannya naik.
- Satu saran paling penting, misalnya: "Upper back naik terus. Dada cuma 8 set, minggu ini coba tambah satu sesi Push."
- Maskot dengan ekspresi sesuai hasil (bangga / menyemangati).

**Check-in mingguan** (satu kartu, semua opsional, 20 detik):
- Berat badan.
- Rata-rata tidur: < 6 · 6–7 · 7–8 · 8+ jam.
- Protein: "Hampir tiap hari capai target" · "Kadang" · "Jarang". Target ditampilkan dari berat badan: **sekitar 1,6 g protein per kg berat badan per hari** (misalnya 70 kg → ±112 g).
- Lingkar pinggang, dada, lengan: diminta **sebulan sekali** saja.
- Riwayat ada di grafik halaman Riwayat. Kalau berat badan tidak naik sama sekali 4 minggu berturut-turut sementara tujuanmu membesar, coach mengingatkan pelan soal makan cukup.

---

## 12. Desain visual: abu-abu, putih, lucu

### 12.1 Palet (hanya abu-abu dan putih)

| Token | Hex | Dipakai untuk |
|---|---|---|
| `white` | `#FFFFFF` | latar kartu |
| `gray-50` | `#F6F6F7` | latar app |
| `gray-100` | `#ECECEE` | kartu sekunder, track timer |
| `gray-200` | `#DCDCE0` | garis, border |
| `gray-400` | `#A0A0A8` | teks sekunder, ikon nonaktif |
| `gray-600` | `#62626B` | teks biasa |
| `gray-800` | `#33333A` | judul, tombol utama |
| `gray-900` | `#1E1E22` | teks paling tegas |

- Tidak ada warna lain. Status (naik/turun/PR) dibedakan dengan **ikon, bentuk, dan ketebalan**, bukan warna.
- Kontras teks memenuhi standar WCAG AA.
- **Dark mode:** tidak dibuat (keputusan v0.2). App selalu tema terang abu-abu/putih.

### 12.2 Gaya

- Sudut sangat bulat (radius 20–28px), bayangan lembut, banyak ruang kosong.
- Font **Nunito** (bulat, ramah), angka timer pakai varian angka tabular supaya tidak "goyang".
- Tombol besar, mudah dipencet saat tangan berkeringat atau pakai sarung tangan gym.
- Micro-interaction: tombol "membal" saat ditekan, angka beban bergulir saat diubah, progress bar mengisi halus.
- Ikon: set ikon garis bulat (misalnya Phosphor atau Lucide, style rounded).
- Ikon app dan splash screen: wajah maskot di latar abu muda.

---

## 13. Maskot coach dan animasi

### 13.1 Konsep karakter — disetujui v0.2

Karakter orisinal: **makhluk bulat seperti mochi abu-abu** dengan tekstur 3D kenyal, mata manik hitam kecil, dan **ikat kepala kuning**, kadang angkat barbel. Bentuk sederhana supaya:
- cocok dengan palet abu-abu/putih,
- gampang dianimasikan (memantul, gepeng, melar),
- tetap terbaca di ukuran kecil (ikon).

Konsep mochi abu-abu berikat kepala **sudah kamu setujui**. Namanya **Buddy** (bisa diganti kapan saja di Pengaturan).

### 13.2 Ekspresi / state animasi

Daftar mood, sentuhan, dan aturan gerak ada di `docs/DESIGN.md` bagian Buddy. Ringkasnya:

- 13 mood: idle, wave, soft, thinking, ready, cheer, rest, alert, proud, celebrate, sleepy, worried, tired.
- Buddy bereaksi pada data asli: set kuat dipuji, set berat disemangati, rekor dirayakan, nyeri ditanggapi dengan tenang. Logikanya di `src/mascot/sessionBuddy.ts`.
- Ketuk, ketuk berkali-kali, tahan, dan tarik punya reaksi sendiri. Mata mengikuti jari.
- Kalimat Buddy ada di `src/coach/messages.ts`, tidak berulang sebelum semuanya terpakai. Alasan dan saran beban tetap dari coach, bukan dari Buddy.

### 13.3 Cara membuatnya

Gambar 3D yang sudah dirender (WebP, sekitar 55 KB), muka SVG, dan CSS biasa ditambah Web Animations bawaan browser, tanpa library tambahan. Layar cukup memakai `<Buddy mood="cheer" />` atau `<BuddySays line="..." />`, jadi gambarnya bisa diganti nanti (misalnya ke Rive) tanpa mengubah layar.

### 13.4 Gambar / animasi gerakan latihan

**Keputusan (22 Des 2026):** digambar sendiri sebagai **figur 3D** di dalam app. Bukan foto, bukan video, tanpa link YouTube. Semua latihan di katalog (latihan utama dan penggantinya) sudah punya.

- **Tampilan:** figur berotot abu-abu dengan garis tepi. Otot utama berwarna kuning, otot bantu kuning muda. Alatnya ikut digambar.
- **Intro latihan:** kartu kecil dengan gerakan yang berulang. Ketuk untuk tampilan besar: posisi awal dan akhir, jeda, gerak lambat, putar sudut dengan geser, tips, dan kesalahan umum.
- **Saat set dan istirahat:** tombol "Lihat gerakan" membuka tampilan yang sama. Timer tetap jalan. Saat istirahat, yang tampil adalah gerakan berikutnya.
- **Offline:** tidak ada permintaan ke internet. Bentuk tubuh ada di satu file (`src/demos/body.bin`, sekitar 390 KB), dan tiap gerakan hanya beberapa baris kode. Semuanya ikut di-cache saat app dipasang.
- **Hemat baterai:** gambar berhenti kalau tidak terlihat. Kalau "Reduce Motion" di iPhone menyala, posisi awal dan akhir tampil berdampingan tanpa animasi.

**Menambah latihan baru:** tulis gerakannya di `src/demos/push.ts`, `pull.ts`, atau `legs.ts`. Tes `tests/demos.test.ts` gagal kalau ada latihan tanpa gerakan, tangan lepas dari alat, kaki bergeser, atau sendi menekuk di luar batas wajar. Untuk melihat hasilnya: `npm run dev`, lalu buka `/gym-buddy/dev/demos.html`. Kalau bentuk tubuhnya diubah (`scripts/demo-body/`), jalankan `npm run demo-body`.

Setiap latihan juga tetap punya **tips teknik** dan **2–3 kesalahan umum** dalam teks (bagian 11.5).

---

## 14. Tahapan build (milestone)

Setiap fase diakhiri dengan versi yang bisa kamu coba di iPhone.

**Perubahan v0.4 (dari review):** alur latihan dan progresi beban diselesaikan dulu, lalu **dipakai 2 minggu di gym**. Maskot beranimasi, konfeti, dan polish visual baru dikerjakan setelah itu. Kalau mencatat di gym terasa ribet, maskot selucu apa pun tidak menolong. Selama fase awal, Buddy tampil sebagai gambar diam sederhana.

| Fase | Isi | Hasil yang bisa kamu cek |
|---|---|---|
| **0. Rencana** | Dokumen ini disetujui | PLAN.md final |
| **1. Fondasi** | Setup Vite + React + TS + Tailwind, palet abu-abu, manifest + service worker, ikon, deploy otomatis ke GitHub Pages lewat GitHub Actions | Install ke Home Screen, buka dalam mode pesawat, app tetap terbuka |
| **2. Data** | Skema Dexie, katalog latihan (tips, kesalahan umum, pengganti), resep PPL, export/import + validasi | Export file, hapus app, install ulang, import, data kembali |
| **3. Alur sesi inti** | Pilih hari, pratinjau, pemanasan, intro, set, catat set (rep + sisa rep, wajib tap), istirahat, transisi, ringkasan, lanjut sesi, tombol nyeri, ganti latihan. Plus kebutuhan iPhone untuk dipakai di gym: timer berbasis timestamp, wake lock, bunyi, resume dari background | Satu sesi lengkap di gym dari awal sampai ringkasan |
| **4. Otak coach** | Rekomendasi hari, double progression dengan RIR, rentang 20 rep untuk latihan kecil, saran di tengah sesi, set bonus adaptif, mode waktu mepet, deload, PR; semua dengan unit test | Rekomendasi hari dan beban berubah sesuai riwayat |
| **5. Riwayat dan review** | Kalender, daftar, detail sesi, edit set, grafik progres sederhana, review mingguan, check-in, profil opsional | Lihat dan koreksi latihan lalu, lihat volume per otot |
| **🏋️ Uji lapangan** | **Dipakai 2 minggu nyata di gym.** Kamu catat yang ribet atau salah, aku perbaiki | Pencatatan cepat dan rekomendasi masuk akal |
| **6. Polish visual** | Maskot Buddy beranimasi + semua state, transisi, media latihan, bunyi, konfeti, onboarding cantik | App terasa lucu dan hidup |
| **7. Rilis v1.0** | Pengingat backup, update aman, perbaikan sisa dari uji lapangan | Siap dipakai harian (v1.0) |
| **8. Opsional** | Mode Full Body 3 hari, maskot Rive, ilustrasi latihan custom | Sesuai keinginan |

Kebiasaan kerja:
- Branch utama `main`. Tiap fase dikerjakan dan di-push ke `main` (sesuai permintaanmu), dengan tag versi (`v0.1`, `v0.2`, ...) supaya mudah kembali ke versi sebelumnya.
- Rumus coach dan import/export wajib lulus test sebelum push.

---

## 15. Pertanyaan terbuka

### Sudah dijawab (21 Des 2026)

| # | Pertanyaan | Keputusan |
|---|---|---|
| 1 | Timer kerja | Stopwatch hitung naik + isi repetisi (countdown jadi opsi) |
| 2 | Beban awal | Tidak diisi di depan; diminta saat pertama kali mengerjakan tiap latihan, tanpa angka 0 palsu (bagian 9.5) |
| 3 | Frekuensi | Tidak ada target; dihitung dari data minggu ini, prioritas upper back, reset ke Pull setelah absen 7+ hari (bagian 8) |
| 4 | Alat di gym | Semua alat resep v0.1 ada; lateral raise pakai dumbbell, lat pulldown pakai mesin. Asumsi: tanpa cedera, dumbbell naik 2 kg |
| 5 | Hosting | Repo public + GitHub Pages |
| 6 | Notifikasi | Cukup di dalam app |
| 7 | Maskot | Mochi abu-abu berikat kepala, namanya **Buddy** |
| 8 | Dark mode | Tidak perlu |
| — | Resep Pull | Versi fokus upper back, dengan pengganti untuk Chest-Supported Row dan Reverse Pec Deck |
| — | Face Pull di Push | Ditambahkan, 2 × 12–20 |

### Revisi dari review (21 Des 2026, v0.4)

| Poin review | Keputusan |
|---|---|
| Volume kurang kalau 3x seminggu | Volume resep dinaikkan (7.2–7.3) + **set bonus adaptif dari frekuensi asli** (8.5), tanpa wajib menyebut hari latihan; review mingguan menyarankan sesi tambahan; mode Full Body 3 hari jadi opsi setelah v1 |
| Beban mandek karena tanda "Berat" | Diganti **sisa rep (RIR)**: 0 / 1–2 / 3+ (9.2) |
| Data rep bisa palsu | Rep terisi dari sesi lalu, **wajib tap Simpan**, tidak ada simpan otomatis (11.7) |
| Penanganan nyeri | Tombol **Sakit / nyeri** yang menghentikan gerakan, menawarkan pengganti, dan tidak menaikkan beban (10.4); tips aman bench & squat sendirian (7.7) |
| Profil awal | Opsional, bisa dilewati (11.1) |
| Deload | Disarankan setelah 6 minggu latihan atau saat performa turun (9.6) |
| Pemanasan | Pemanasan umum 5 menit + set pemanasan RDL (7.5) |
| Di luar gym | Check-in mingguan: berat badan, tidur, protein ±1,6 g/kg, lingkar tubuh bulanan (11.13) |
| Review mingguan | Ada (11.13) |
| Mode waktu mepet | ~35 menit (7.8) |
| Teknik | Kesalahan umum per gerakan (11.5, 13.4) |
| Lateral raise | Rentang 12–20 rep sebelum naik beban (9.2) |
| Urutan pengerjaan | Alur latihan + progresi dulu, uji 2 minggu di gym, baru maskot/animasi (14) |

### Masih terbuka

Tidak ada. Rencana disetujui 21 Des 2026.

---

## 16. Lampiran

### 16.1 Daftar ID latihan (katalog v1)

```
push:  dumbbell-bench-press, incline-dumbbell-press, seated-dumbbell-shoulder-press,
       dumbbell-lateral-raise, cable-fly, triceps-rope-pushdown,
       overhead-cable-triceps-extension, face-pull
pull:  chest-supported-row, lat-pulldown, wide-grip-seated-cable-row, reverse-pec-deck,
       face-pull, ez-bar-curl, hammer-curl
legs:  barbell-back-squat, romanian-deadlift, leg-press, leg-curl, leg-extension,
       standing-calf-raise
alt:   barbell-bench-press, incline-machine-press, machine-shoulder-press,
       cable-lateral-raise, pec-deck, straight-bar-pushdown, dumbbell-overhead-extension,
       band-pull-apart, one-arm-dumbbell-row, assisted-pull-up, machine-row,
       bent-over-dumbbell-rear-delt-fly, dumbbell-curl, cable-rope-curl,
       hack-squat, smith-machine-squat, dumbbell-romanian-deadlift, goblet-squat,
       bulgarian-split-squat, seated-calf-raise
```

### 16.2 Contoh kalimat coach

- Home pagi: "Pagi! Badan udah segar? Hari ini enaknya Pull."
- Mulai set: "Fokus teknik, napas teratur. Gas!"
- Istirahat: "Minum dulu. 60 detik lagi kita lanjut."
- Istirahat habis: "Waktunya! Set 3, kamu pasti bisa."
- Beban naik: "Minggu lalu kamu kuat banget, sekarang naik 2,5 kg ya."
- Rekor: "REKOR BARU! 🏆 Bangga banget aku."
- Lama tidak latihan: "Udah 10 hari nih… beban aku turunin dikit biar enak lagi."

### 16.3 Definisi istilah

- **Set**: satu putaran repetisi tanpa istirahat.
- **Rep (repetisi)**: satu kali gerakan.
- **Volume**: beban × repetisi, dijumlah semua set.
- **e1RM**: perkiraan beban maksimal untuk 1 repetisi.
- **PR (personal record)**: rekor pribadi baru.
- **Deload**: menurunkan beban sementara supaya pulih dan teknik membaik.
- **Superset**: dua latihan dikerjakan bergantian tanpa istirahat di antaranya.
