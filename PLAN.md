# Gym Buddy — Rencana Aplikasi (v0.3, siap disetujui)

> Status: **Semua pertanyaan sudah terjawab, tinggal persetujuan akhirmu.** Belum ada kode yang ditulis. Development baru mulai setelah kamu bilang rencana ini final.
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
│   ├── media/exercises/     ← gambar/animasi gerakan
│   └── sounds/              ← bunyi beep, ding selesai
├── src/
│   ├── app/                 ← routing, layout, provider
│   ├── screens/             ← Home, ChooseDay, SessionPreview, ExerciseIntro,
│   │                          ActiveSet, Rest, Summary, History, Settings, Onboarding
│   ├── components/          ← Button, Card, Stepper, TimerRing, BottomSheet, dll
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
    "exerciseStates": [ "..." ]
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
  4. Sebelum mengganti, app otomatis membuat **backup data lama** dulu (bisa di-download).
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
  primaryMuscles: string[];   // ["chest"]
  secondaryMuscles: string[]; // ["triceps", "front delts"]
  equipment: Equipment;
  category: "compound" | "isolation";
  weightIncrementKg: number;  // kenaikan beban terkecil, mis. 2.5
  weightMode: "total" | "perHand"; // barbell = total, dumbbell = per tangan
  barWeightKg?: number;       // 20 untuk barbell standar
  placeholderKg?: number;     // hanya contoh teks di kolom kosong (mis. "bar kosong 20 kg"),
                              // TIDAK pernah disimpan atau dipakai untuk hitungan
  media: { stills: string[]; animation?: string };
}

interface RoutineItem {
  exerciseId: string;
  sets: number;
  repMin: number;
  repMax: number;
  restSec: number;
  warmupSets?: number;        // set pemanasan otomatis (tidak dihitung progres)
  supersetGroup?: string;     // untuk superset (tidak dipakai di v1, tapi didukung)
  alternativeExerciseIds?: string[]; // pengganti kalau alat tidak ada, lihat 7.5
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
| `exerciseSwaps` | Record<string, string> | pengganti alat yang dijadikan default, lihat 7.5 |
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
| `feel` | `"easy" \| "ok" \| "hard"` \| null | opsional, satu ketukan |
| `workStartedAt` / `workEndedAt` | string | |
| `restPlannedSec` / `restActualSec` | number | |
| `skipped` | boolean | |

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

**Pendapatku: setuju dengan kamu, resep tetap lebih baik.** Alasannya:

- Progres beban (progressive overload) paling mudah diukur kalau latihannya sama. Kamu bisa lihat jelas "minggu lalu 60 kg, sekarang 62,5 kg".
- Tidak perlu mikir di gym, tinggal ikuti.
- Variasi yang terlalu sering justru memperlambat progres untuk kebanyakan orang.

**💡 Saran tambahan (opsional, fase nanti):**

- **Tombol "Ganti alat"** untuk semua latihan kalau alatnya sedang dipakai orang (misalnya bench press penuh → Dumbbell Bench Press). Di versi 1 sudah ada untuk 2 latihan Pull (lihat 7.5); fase nanti diperluas ke semua latihan.
- Evaluasi resep tiap 8–12 minggu. Kalau mau ganti, versinya naik (`routineVersion`) dan riwayat lama tetap aman.

### 7.2 Resep usulan

Durasi target sekitar **55–70 menit** per sesi. Format: set × repetisi, istirahat.
Ini resep PPL untuk tingkat pemula–menengah, dengan Pull difokuskan ke upper back. **Alat sudah kamu cek (21 Des 2026): semua latihan di resep v0.1 bisa dikerjakan di gym-mu.** Lateral raise pakai dumbbell, lat pulldown pakai mesin. Asumsi: tidak ada cedera yang perlu dihindari.

#### Push Day (dada, bahu, trisep)

| # | Latihan | Set × Rep | Istirahat | Catatan |
|---|---|---|---|---|
| 1 | Barbell Bench Press | 3 × 6–10 | 120 dtk | + 2 set pemanasan otomatis |
| 2 | Incline Dumbbell Press | 3 × 8–12 | 90 dtk | |
| 3 | Seated Dumbbell Shoulder Press | 3 × 8–12 | 90 dtk | |
| 4 | Dumbbell Lateral Raise | 3 × 12–15 | 60 dtk | |
| 5 | Triceps Rope Pushdown | 3 × 10–15 | 60 dtk | |
| 6 | Overhead Cable Triceps Extension | 2 × 10–15 | 60 dtk | |
| 7 | Face Pull | 2 × 15 | 60 dtk | tambahan upper back + menyeimbangkan bahu setelah gerakan dorong |

#### Pull Day (punggung, bahu belakang, bisep) — fokus upper back

**Keputusan v0.3:** targetmu badan lebih besar dengan upper back sebagai prioritas, jadi Pull memakai versi fokus upper back. Latihan punggung atas (rhomboid, trapezius tengah, bahu belakang) dikerjakan **paling awal saat tenaga masih penuh**, dan volumenya ditambah. Dua latihan yang alatnya belum kamu cek punya **pengganti otomatis** (lihat 7.5).

| # | Latihan | Set × Rep | Istirahat | Catatan | Pengganti kalau alat tidak ada |
|---|---|---|---|---|---|
| 1 | Chest-Supported Row (mesin, T-bar, atau dumbbell di bangku miring) | 3 × 8–12 | 120 dtk | + 1 set pemanasan. Dada ditopang, jadi punggung bawah tidak capek dan upper back yang kerja | One-Arm Dumbbell Row (3 × 8–12 per sisi) |
| 2 | Lat Pulldown (mesin) | 3 × 8–12 | 90 dtk | lebar punggung (lats) | |
| 3 | Wide-Grip Seated Cable Row | 3 × 10–12 | 90 dtk | siku melebar ke samping, tarik ke dada atas | |
| 4 | Reverse Pec Deck (Rear Delt Fly) | 3 × 12–15 | 60 dtk | bahu belakang | Bent-Over Dumbbell Rear Delt Fly |
| 5 | Face Pull | 3 × 12–15 | 60 dtk | bahu belakang + kesehatan bahu | |
| 6 | EZ-Bar Curl | 3 × 8–12 | 60 dtk | bisep | |

Hasilnya: **12 set langsung untuk upper back per sesi Pull** (sebelumnya 9), plus 3 set lats.

<details>
<summary>Resep Pull v0.1 (pembanding)</summary>

| # | Latihan | Set × Rep | Istirahat |
|---|---|---|---|
| 1 | Lat Pulldown (atau Pull-up) | 3 × 8–12 | 90 dtk |
| 2 | Barbell Row | 3 × 6–10 | 120 dtk |
| 3 | Seated Cable Row | 3 × 10–12 | 90 dtk |
| 4 | Face Pull | 3 × 12–15 | 60 dtk |
| 5 | EZ-Bar Curl | 3 × 8–12 | 60 dtk |
| 6 | Hammer Curl | 2 × 10–12 | 60 dtk |

</details>

**Keputusan v0.3:** **Face Pull 2 × 15** ditambahkan di akhir Push Day (sekitar 4 menit). Total upper back langsung per putaran Push–Pull–Legs jadi **14 set**, dan kalau Pull kebagian 2x seminggu bisa lebih dari 25 set.

#### Leg Day (kaki, bokong, betis)

| # | Latihan | Set × Rep | Istirahat | Catatan |
|---|---|---|---|---|
| 1 | Barbell Back Squat | 3 × 6–10 | 150 dtk | + 2 set pemanasan |
| 2 | Romanian Deadlift | 3 × 8–10 | 120 dtk | |
| 3 | Leg Press | 3 × 10–12 | 90 dtk | |
| 4 | Seated / Lying Leg Curl | 3 × 10–15 | 60 dtk | |
| 5 | Leg Extension | 2 × 12–15 | 60 dtk | |
| 6 | Standing Calf Raise | 3 × 10–15 | 60 dtk | |

### 7.3 Soal waktu istirahat

Kamu menyebut 60 detik. **💡 Saran:** pakai 60 detik untuk latihan isolasi (lateral raise, curl, pushdown), tapi **90–150 detik untuk latihan berat** (bench, squat, row). Penelitian menunjukkan istirahat lebih panjang di latihan compound menghasilkan repetisi lebih banyak dan progres lebih baik. Waktu istirahat ada di resep per latihan, dan di Pengaturan bisa dibuat lebih pendek/panjang secara global.

### 7.4 Set pemanasan

Untuk latihan pertama yang berat, app otomatis menambahkan set pemanasan, misalnya:
- Pemanasan 1: 50% beban kerja × 8 rep
- Pemanasan 2: 75% beban kerja × 4 rep

Set pemanasan ditandai beda, tidak dihitung untuk progres, dan bisa di-skip. Kalau latihannya baru pertama kali (belum ada beban kerja), app tidak menghitung pemanasan; coach cuma mengingatkan "pemanasan ringan dulu ya".

### 7.5 Pengganti alat (versi 1)

- Latihan yang punya `alternativeExerciseIds` menampilkan tombol kecil **"Alat tidak ada / penuh? Ganti"** di layar Intro Latihan.
- Kalau ditekan, latihan diganti dengan penggantinya **untuk sesi itu saja**. Coach bilang: "Oke, kita pakai One-Arm Dumbbell Row hari ini."
- Kalau kamu pilih pengganti **2 sesi berturut-turut**, app bertanya sekali: "Mau pakai One-Arm Dumbbell Row terus?" Kalau ya, pengganti itu jadi default (disimpan di `settings.exerciseSwaps`), dan bisa dikembalikan di Pengaturan.
- Beban dan progres pengganti dihitung **terpisah** (latihan beda, beban beda). Pertama kali dikerjakan, beban diminta diisi seperti latihan baru (bagian 9.5).

### 7.6 Tujuan latihan: badan lebih besar

Semua resep memakai rentang repetisi hipertrofi (6–15 rep), 2–3 set kerja per latihan, dan set dikerjakan sampai tersisa sekitar 1–2 repetisi lagi sebelum gagal. Double progression di bagian 9 memastikan beban terus naik pelan-pelan, yang jadi pendorong utama otot membesar.

---

## 8. Logika coach: rekomendasi hari latihan

### 8.1 Ide dasar

- **Tidak ada target frekuensi.** Kamu latihan sesering yang kamu bisa; coach yang menyesuaikan dari data minggu ini.
- **Fokus utama: upper back.** Karena itu urutan rotasinya **Pull → Push → Legs**, dan Pull selalu jadi hari pertama setiap kali rotasi mulai dari awal.
- **Absen lama = mulai dari awal.** Kalau kamu tidak latihan 7 hari atau lebih, rotasi diulang dari Pull (upper back), sesuai yang kamu mau.
- **Tidak boleh ada hari yang terlewat terus.** Kalau satu jenis hari belum dilatih dalam 7 hari terakhir, coach mendahulukannya, supaya kaki tidak ketinggalan kalau kamu sering pilih manual.
- **Otot harus pulih dulu.** Jenis hari yang baru dilatih kurang dari 48 jam lalu tidak direkomendasikan.

### 8.2 Algoritma

```
URUTAN        = ["pull", "push", "legs"]     // settings.dayPriority
RESET_HARI    = 7                            // settings.resetGapDays
MIN_PULIH_JAM = 48

sesiValid = sesi "completed", atau "abandoned" dengan ≥ 50% set dikerjakan

Langkah 1 — Mulai dari awal?
  kalau belum ada sesiValid, atau sesiValid terakhir ≥ RESET_HARI hari lalu:
      rekomendasi = "pull"
      alasan      = "Kita mulai lagi dari upper back"
      selesai (langkah 3 tetap dicek)

Langkah 2 — Lanjut rotasi
  kandidat = jenis berikutnya di URUTAN setelah sesiValid terakhir
             (pull → push → legs → pull → ...)

  Penyeimbang 7 hari:
  kalau ada jenis X yang tidak ada di sesiValid 7 hari terakhir,
  dan kandidat SUDAH ada di 7 hari terakhir:
      kandidat = X   (kalau lebih dari satu, ambil yang paling awal di URUTAN)

Langkah 3 — Cek pemulihan
  kalau kandidat dilatih < MIN_PULIH_JAM jam lalu:
      ambil jenis berikutnya di URUTAN yang sudah ≥ MIN_PULIH_JAM jam
      kalau tidak ada sama sekali: ambil yang istirahatnya paling lama
```

Semua angka (7 hari, 48 jam, urutan) disimpan sebagai pengaturan, jadi gampang disetel ulang nanti tanpa mengubah kode lain. Rumus ini wajib punya unit test untuk semua skenario di bawah.

### 8.3 Contoh skenario

| Skenario | Riwayat | Rekomendasi | Alasan yang ditampilkan |
|---|---|---|---|
| Pertama kali pakai | belum ada | **Pull** | "Kita mulai dari upper back" |
| Minggu normal | Pull Senin, Push Rabu, hari ini Jumat | **Legs** | "Giliran kaki" |
| Lanjut ke putaran 2 | Pull Senin, Push Selasa, Legs Kamis, hari ini Sabtu | **Pull** | "Putaran baru, upper back lagi" |
| Absen seminggu | sesi terakhir Legs 12 hari lalu | **Pull** | "Udah 12 hari nih, kita mulai lagi dari upper back" |
| Kamu pilih manual | Pull Senin, Push Rabu, Pull lagi Jumat (pilihanmu), hari ini Sabtu | **Legs** | "Kaki belum dilatih minggu ini" (penyeimbang) |
| Semua belum pulih | Push Minggu 18:00, Legs Senin 07:00, Pull Senin 19:00; buka app Selasa 07:00 | **Push** | "Semua otot masih pemulihan. Kalau mau latihan, Push paling siap, atau istirahat dulu juga oke." |
| Latihan 2x sehari | Pull pagi, buka app sore | **Push** | "Pull tadi pagi, sekarang giliran Push" |

Dengan aturan ini, kalau kamu latihan 4–6x seminggu, **Pull otomatis kebagian 2x**, jadi upper back dapat volume paling banyak.

### 8.4 Cara ditampilkan

- Kartu rekomendasi diberi badge "Rekomendasi Coach" dan alasan singkat dalam bahasa manusia (contoh di tabel atas).
- Di Home ada strip **"Minggu ini"**: Pull ✓ · Push ✓ · Legs – supaya kamu lihat sendiri posisinya.
- Dua pilihan lain tetap bisa dipilih bebas, dengan info "terakhir: 2 hari lalu".
- Kalau kamu pilih yang bukan rekomendasi, tidak ada omelan; coach cuma bilang "Oke, gas!".

---

## 9. Logika coach: rekomendasi beban

### 9.1 Metode: Double Progression

Metode paling umum dan aman untuk latihan beban rentang repetisi:

1. Setiap latihan punya rentang rep, misalnya **6–10**.
2. Kamu pakai beban yang sama sampai **semua set mencapai batas atas (10 rep)**.
3. Begitu tercapai, sesi berikutnya beban **naik satu langkah** (misalnya +2,5 kg) dan repetisi turun lagi ke sekitar batas bawah. Lalu ulangi.

### 9.2 Aturan lengkap (setelah setiap sesi, per latihan)

Ambil semua set kerja (bukan pemanasan) latihan itu di sesi terakhir:

```
semuaMaks   = setiap set reps >= repMax
adaGagal    = ada set reps < repMin
semuaBerat  = semua set ditandai "hard"

kalau semuaMaks dan tidak semuaBerat:
    next = beban + increment                → "Naik! Semua set capai {repMax} rep"
kalau semuaMaks dan semuaBerat:
    next = beban                            → "Tahan dulu, tadi terasa berat"
kalau adaGagal:
    failStreak += 1
    kalau failStreak >= 2:
        next = bulatkan(beban × 0.9)        → "Turun 10% dulu biar teknik mantap"
        failStreak = 0
    selain itu:
        next = beban                        → "Coba lagi beban yang sama"
selain itu (di tengah rentang):
    next = beban, failStreak = 0            → "Tambah repetisi dulu"
```

**Kalau lama tidak latihan** (dihitung saat sesi dimulai):
- Lebih dari 14 hari sejak latihan itu terakhir dikerjakan → rekomendasi × 0.9
- Lebih dari 30 hari → × 0.8

**Pembulatan:** selalu dibulatkan ke kelipatan `weightIncrementKg` yang ada di alat:

| Jenis alat | Kenaikan default |
|---|---|
| Barbell latihan atas (bench, row) | 2,5 kg |
| Barbell kaki (squat, RDL) | 5 kg |
| Dumbbell | 2 kg per tangan (asumsi; tinggal diubah per latihan kalau dumbbell di gym-mu beda) |
| Mesin / cable | 5 kg (atau sesuai pelat mesin) |

### 9.3 Penyesuaian di tengah sesi

Coach juga bereaksi setelah tiap set, bukan cuma antar sesi:

- Set pertama reps **lebih dari repMax + 2** → saran "Kayaknya kurang berat, naik {increment} kg untuk set berikutnya?"
- Set mana pun reps **kurang dari repMin** → saran "Turunkan 5–10% untuk set berikutnya?"
- Saran ini muncul sebagai tombol di layar istirahat: **[Pakai saran]** atau **[Tetap]**.

### 9.4 Kalau kamu ubah beban sendiri

- Beban yang benar-benar kamu pakai yang dicatat (`weightKg`), dan itu yang jadi dasar rekomendasi berikutnya.
- Beban berbeda dibandingkan pakai **perkiraan 1RM (rumus Epley)**:
  `e1RM = beban × (1 + reps / 30)`
  Dipakai untuk deteksi **rekor pribadi (PR)** dan grafik progres yang adil walau beban/reps berubah-ubah.

### 9.5 Beban awal (latihan pertama kali) — keputusan v0.2

**Tidak ada beban awal yang diisi di depan, dan tidak ada angka 0 palsu.**

- Kalau sebuah latihan **belum pernah** kamu kerjakan di app, layar Intro Latihan tidak menampilkan rekomendasi. Kolom beban **kosong** dan kamu **wajib mengisi** beban yang akan dipakai sebelum bisa tekan Mulai. Tulisan contoh di kolom kosong (misalnya "bar kosong = 20 kg") hanya petunjuk, tidak disimpan.
- Coach bilang: "Latihan baru! Pakai beban yang terasa pas buat 8–12 rep, nanti aku yang hitung selanjutnya."
- Di set ke-2 dan ke-3, beban terisi otomatis dengan beban set sebelumnya (bisa diubah).
- Semua set pertama ini disimpan dengan `recommendedWeightKg = null`, jadi **tidak ikut dihitung sebagai "saran yang gagal/berhasil"**. Yang dipakai hanya data asli: beban dan repetisi yang benar-benar kamu kerjakan.
- **Mulai sesi berikutnya**, rekomendasi dihitung dengan aturan di 9.2 dari data asli itu. Kalau di sesi pertama bebanmu berbeda-beda antar set, yang jadi dasar adalah beban set **terberat yang mencapai minimal batas bawah repetisi**.
- Langkah onboarding "isi beban awal" **dihapus**.

### 9.6 Contoh

Bench Press 3 × 6–10, increment 2,5 kg.

| Sesi | Beban | Reps (set 1/2/3) | Keputusan sesi berikutnya |
|---|---|---|---|
| 1 | 50 kg | 10 / 9 / 8 | Tahan 50 kg (belum semua 10) |
| 2 | 50 kg | 10 / 10 / 10 | **Naik ke 52,5 kg** |
| 3 | 52,5 kg | 8 / 7 / 5 | Set 3 di bawah 6 → gagal ke-1, tahan |
| 4 | 52,5 kg | 8 / 6 / 5 | Gagal ke-2 → **turun ke 47,5 kg** |
| 5 | 47,5 kg | 10 / 10 / 9 | Tahan |

Semua rumus ini akan punya unit test.

---

## 10. Alur sesi latihan (state machine)

### 10.1 Timer kerja — keputusan v0.2: stopwatch + isi repetisi

Kamu menjelaskan timer kerja sekitar 60 detik untuk mengerjakan satu set.

**💡 Saran:** untuk latihan beban, yang menentukan progres adalah **repetisi dan beban, bukan durasi**. Set 10 rep bench bisa selesai 25 detik; set 15 rep calf raise bisa 45 detik. Countdown 60 detik membuat kamu menunggu tanpa alasan, atau malah tergesa-gesa.

Usulanku:
- **Default: stopwatch hitung naik** selama set (biar tahu tempo), kamu tekan **Selesai** kapan pun set selesai.
- Setelah Selesai, muncul **input repetisi** (sudah terisi target, tinggal +/− kalau beda) dan opsional rasa (Ringan / Pas / Berat).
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

### 10.4 Implementasi timer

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
3. Minta izin storage persisten (otomatis, tanpa dialog di iOS).
4. Selesai → Home. (Tidak ada pengisian beban di onboarding; beban diisi saat pertama kali mengerjakan tiap latihan, lihat 9.5.)

### 11.2 Home

- **Atas:** maskot + sapaan sesuai waktu ("Selamat sore!") dan kalimat coach.
- **Kartu besar:** "Hari ini rekomendasinya **Leg Day**" + alasan singkat + tombol **Mulai Latihan**.
- **Banner** (kalau ada): sesi belum selesai → Lanjutkan; pengingat backup.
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
- Tombol besar **Mulai Latihan** (ini juga momen membuka audio dan wake lock).

### 11.5 Intro Latihan

- Nomor latihan "2 dari 6" + progress bar sesi.
- **Animasi gerakan** (loop) + 2–4 tips teknik.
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

- "Berapa rep berhasil?" stepper besar, terisi target atas.
- Rasa: 😌 Ringan · 🙂 Pas · 😤 Berat (opsional, satu ketukan; ikon digambar ulang dalam gaya abu-abu).
- Tombol **Simpan & Istirahat** (atau otomatis lanjut setelah 3 detik kalau tidak disentuh).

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
- **Coach:** nama maskot, urutan prioritas hari (default Pull → Push → Legs), batas absen untuk mulai ulang (default 7 hari).
- **Beban:** edit beban kerja per latihan manual.
- **Latihan:** daftar pengganti alat yang sedang dipakai, dengan tombol kembalikan ke latihan asli.
- **Data:** Export, Import, "Backup terakhir: ...", Hapus semua data (dengan konfirmasi ketik "HAPUS").
- **Tentang:** versi app, cara install ulang.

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

Karakter orisinal: **makhluk bulat seperti mochi abu-abu** dengan pipi lembut, mata bulat, dan **ikat kepala putih**, kadang pegang dumbbell mini. Bentuk sederhana supaya:
- cocok dengan palet abu-abu/putih,
- gampang dianimasikan (memantul, gepeng, melar),
- tetap terbaca di ukuran kecil (ikon).

Konsep mochi abu-abu berikat kepala **sudah kamu setujui**. Namanya **Buddy** (bisa diganti kapan saja di Pengaturan).

### 13.2 Ekspresi / state animasi

| State | Kapan | Animasi |
|---|---|---|
| `idle` | Home, menunggu | napas naik turun, kedip |
| `wave` | buka app | melambai |
| `thinking` | menghitung rekomendasi | mata ke atas, "hmm" |
| `ready` | Intro Latihan | pasang ikat kepala, mengepal |
| `cheering` | Set Berjalan | lompat kecil berirama, "ayo!" |
| `resting` | Istirahat | minum botol, duduk |
| `alert` | istirahat habis | melompat, tanda seru |
| `proud` | rekor baru | dada membusung, bintang |
| `celebrate` | Ringkasan | menari + konfeti |
| `sleepy` | lama tidak latihan | menguap, "kangen nih" |

**Interaktif:**
- Ketuk maskot → reaksi acak (tertawa, salto, kalimat motivasi).
- Mata maskot mengikuti jari saat kamu menyentuh layar di Home.
- Kalimat coach bervariasi (bank kalimat Bahasa Indonesia santai, tidak itu-itu saja).

### 13.3 Cara membuatnya (jujur soal pilihan)

| Opsi | Kelebihan | Kekurangan |
|---|---|---|
| **A. SVG + Motion (kode)** | Bisa langsung aku buat sendiri, ringan, offline, ekspresi bisa diatur lewat kode | Animasi tidak semulus buatan animator profesional |
| **B. Rive** (state machine animasi) | Paling halus dan interaktif, satu file berisi semua state | Butuh desainer yang membuat file di editor Rive (aku tidak bisa membuat file Rive yang bagus) |
| **C. Lottie** | Banyak animator familiar | Kurang interaktif dibanding Rive, file lebih besar |

**💡 Saran:** versi 1 pakai **Opsi A** (aku buat lengkap dengan semua state di atas). Komponen maskot dibuat dengan antarmuka `<Mascot state="cheering" />` supaya nanti bisa diganti ke Rive tanpa mengubah layar lain, kalau kamu mau menyewa desainer.

### 13.4 Gambar / animasi gerakan latihan

| Opsi | Keterangan |
|---|---|
| **A. Dataset gratis open-source** (misalnya *free-exercise-db*, berisi foto posisi awal dan akhir per latihan) | Gratis, lengkap. Dua foto diganti-ganti bergantian jadi animasi sederhana, diberi filter abu-abu supaya cocok palet. **Lisensi akan dicek dulu sebelum dipakai.** |
| **B. Ilustrasi buatan sendiri** (figur sederhana gaya maskot, animasi SVG) | Paling konsisten dan lucu, tapi butuh waktu untuk 18 latihan |
| **C. Layanan berbayar** (GIF animasi profesional) | Bagus, tapi berbayar dan lisensi distribusi ketat |

**💡 Saran:** versi 1 pakai **A** supaya cepat jalan, lalu ganti bertahap ke **B** di fase polish untuk latihan yang paling sering. Semua media di-cache untuk offline (sekitar 18 latihan, total target < 5 MB).

---

## 14. Tahapan build (milestone)

Setiap fase diakhiri dengan versi yang bisa kamu coba di iPhone.

| Fase | Isi | Hasil yang bisa kamu cek |
|---|---|---|
| **0. Rencana** | Dokumen ini disetujui | PLAN.md final |
| **1. Fondasi** | Setup Vite + React + TS + Tailwind, palet abu-abu, manifest + service worker, ikon, deploy otomatis ke GitHub Pages lewat GitHub Actions | Install ke Home Screen, buka dalam mode pesawat, app tetap terbuka |
| **2. Data** | Skema Dexie, katalog latihan, resep PPL, export/import + validasi | Export file, hapus app, install ulang, import, data kembali |
| **3. Alur sesi inti** | Pilih hari, pratinjau, intro, set, catat, istirahat, transisi, ringkasan, lanjut sesi; tampilan sederhana | Satu sesi lengkap di gym dari awal sampai ringkasan |
| **4. Otak coach** | Rumus rekomendasi hari, double progression, saran di tengah sesi, PR; unit test | Rekomendasi hari dan beban berubah sesuai riwayat |
| **5. Riwayat** | Kalender, daftar, detail sesi, edit set, grafik progres | Lihat dan koreksi latihan lalu |
| **6. Polish visual** | Maskot SVG + semua state, animasi, media latihan, bunyi, konfeti, onboarding | App terasa lucu dan hidup |
| **7. Pengerasan iPhone** | Wake lock, audio silent mode, resume dari background, pengingat backup, update aman, uji 2–3 sesi nyata di gym | Siap dipakai harian (v1.0) |
| **8. Opsional** | Ganti alat untuk semua latihan, maskot Rive, ilustrasi latihan custom | Sesuai keinginan |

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
| — | Face Pull di Push | Ditambahkan, 2 × 15 |

### Masih terbuka

Tidak ada. **Tinggal persetujuan akhirmu** supaya development (fase 1) bisa dimulai.

---

## 16. Lampiran

### 16.1 Daftar ID latihan (katalog v1)

```
push:  barbell-bench-press, incline-dumbbell-press, seated-dumbbell-shoulder-press,
       dumbbell-lateral-raise, triceps-rope-pushdown, overhead-cable-triceps-extension
pull:  chest-supported-row, lat-pulldown, wide-grip-seated-cable-row, reverse-pec-deck,
       face-pull, ez-bar-curl
       (push juga memakai face-pull)
alt:   one-arm-dumbbell-row (ganti chest-supported-row),
       bent-over-dumbbell-rear-delt-fly (ganti reverse-pec-deck)
legs:  barbell-back-squat, romanian-deadlift, leg-press, leg-curl, leg-extension,
       standing-calf-raise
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
