# Gym Buddy — design spec (disetujui 21 Des 2026)


**Ini menggantikan PLAN.md bagian 12.1 (abu-abu dan putih saja).** Dipilih Versi B dengan palet abu + kuning.

## Palet
| Token | Hex | Dipakai untuk |
|---|---|---|
| bg | #F5F5F3 | latar app |
| card | #FFFFFF | kartu, sheet, tab bar |
| border | #E8E8E4 / #E2E2DE | garis, track timer, dot istirahat |
| text | #33333A | teks biasa |
| strong | #1E1E22 | judul |
| sec | #5E5E66 | teks sekunder (lolos AA di bg dan putih) |
| accent | #2B2B31 | tombol utama, kartu pilihan (teks putih) |
| accentShadow | #111114 | bayangan bawah tombol (0 6px 0) |
| yellow | #FFC233 | ikat kepala Buddy, badge "Saran Coach", progres timer, pilihan aktif |
| yellowDark | #E89F00 | gradasi ikat kepala |
| yellowLight | #FFF3C4 | kartu tips coach, pill streak |
| blush | #DE7F84 | lidah Buddy (pipi merah sengaja tidak dipakai) |

Teks di atas kuning selalu #1E1E22. Font Nunito (500–900), angka timer `font-variant-numeric: tabular-nums`. Radius 16–30px. Tombol utama tinggi 60–68px.

## Buddy
"Mochi Kenyal": mochi abu-abu muda netral, 3D, cahaya lembut dari depan dengan bayangan tipis supaya menyatu dengan kartu app, ikat kepala kain kuning berjahit, tangan dan kaki pendek bulat, mata manik hitam kecil. Tetap natural: tanpa bulu, tanpa pipi merah, tanpa mata berkilau berlebihan.

Badan, tangan, ekor ikat kepala, barbel, dan botol adalah gambar WebP di `src/mascot/art/` (satu kanvas 700x640, jadi selalu pas saat ditumpuk). Muka digambar dengan SVG (viewBox 0 0 124 110) supaya bisa berkedip, melirik, dan berganti ekspresi. Untuk mengubah gambar, ubah `scripts/buddy-art/render.html`, buka di Chrome, lalu tekan "Simpan WebP". Ikon app dibuat dari `scripts/buddy-art/icon.png` dan `scripts/icon.svg` dengan `npm run icons`. Kode: `src/components/Buddy.tsx` (gambar dan sentuhan), `src/mascot/` (mood, gerakan, reaksi latihan), `src/coach/messages.ts` (bank kalimat).

**Mood** (`<Buddy mood="..." />`, daftar lengkap di `src/mascot/moods.ts`):

| Mood | Dipakai untuk |
|---|---|
| wave | menyapa di Home, set bagus, latihan beres |
| idle, soft | menunggu; soft untuk set berat dan akhir sesi (tenang, tidak heboh) |
| thinking | menunggu sisa rep diisi, mengecek update, timer set lupa dihentikan |
| ready | pratinjau, pemanasan, sebelum set, 8 detik terakhir istirahat |
| cheer | set berjalan, beban naik |
| rest | istirahat, minum botol |
| alert | istirahat habis |
| proud | set kuat |
| tired | sisa rep 0 |
| celebrate | rekor baru dan ringkasan, dengan konfeti |
| sleepy | sudah 5 hari atau lebih tidak latihan |
| worried | nyeri. Tidak ada kalimat lucu, ketukan hanya dibalas anggukan |

**Main langsung:** ketuk (geli, lompat, atau miring menjauh dari jari), ketuk 3x (salto), 7x (pusing), tahan (gepeng dan hati), tarik ke samping (melar lalu memantul). Mata mengikuti jari di seluruh layar.

**Aturan gerak:** squash and stretch dengan tumpuan di kaki. Gerakan yang terus berulang hanya memakai transform/opacity pada layer utuh, berhenti saat layar tersembunyi, dan mati semua saat prefers-reduced-motion (ekspresi tetap berganti).

**Aturan kalimat:** paling panjang 58 huruf, harus benar menurut data, tidak memberi saran latihan (itu tugas coach), tidak bercanda soal nyeri. Satu kalimat baru muncul lagi setelah semua kalimat di situasi itu terpakai (diingat di localStorage `gym-buddy:lines`). Tinggi balon tetap, jadi tombol tidak bergeser.

## Gerakan latihan
Figur 3D abu-abu terang dengan garis tepi #2B2B31, celana dan alat abu-abu gelap, otot utama kuning, otot bantu kuning muda. Latar kartu `--bg`, bayangan tipis di lantai. Sudut kamera dipilih per latihan supaya otot utama dan alatnya kelihatan. Saat prefers-reduced-motion: posisi awal dan akhir berdampingan, tanpa animasi.

## Suara
Semua efek dibuat dari kode (`src/platform/sounds.ts`), tanpa rekaman, jadi kecil dan jalan offline. Bawaannya "Campuran", dipilih dengan mendengarkan: dasar Lucu, tik dan istirahat habis dari Profesional. Di Pengaturan bisa diganti ke Lucu, Profesional, atau Realistik; ketuk untuk mendengar.

| Momen | Bunyi |
|---|---|
| Mulai Latihan | sekali |
| 5 detik terakhir istirahat | tik, makin dekat nol makin jelas |
| Istirahat habis, atau timer mundur habis | "ting", paling keras |
| Set tersimpan | pelan, karena sering |
| Set terakhir satu latihan | sedang, menggantikan bunyi set tersimpan |
| Rekor baru | menggantikan dua bunyi di atas |
| Sesi selesai | sekali, hanya kalau sesi selesai |
| Buddy diketuk | paling pelan |
| Set dimulai, istirahat dilewati | diam |

**Aturan suara:** satu kejadian satu bunyi. Setelah ada nyeri, tidak ada bunyi rekor, latihan selesai, atau sesi selesai. Tidak ada bunyi sebelum layar disentuh. Bunyi yang terlambat dibuang, tidak ditumpuk. Tombol suara di layar latihan (kiri atas) dan di Pengaturan memakai satu setelan yang sama, `soundOn`.

**Mode silent dan musik:** web app tidak bisa membaca tombol silent iPhone. App memakai `navigator.audioSession.type = "ambient"`: bercampur dengan musik dan ikut diam saat silent. "Bunyi walau mode silent" memakai `playback` dan mati secara bawaan; saat menyala, Buddy tidak bersuara supaya musik tidak berhenti cuma karena Buddy diketuk.

## Layar (screens/)
- Home.dc.html — Buddy besar + balon chat, 3 tombol Push/Pull/Leg (rekomendasi gelap + badge kuning), tombol Mulai, pemberitahuan (pasang app, review, backup) di bawah tombol Mulai supaya tombol tidak terdorong, strip Minggu ini, tab bar Home/Riwayat/Pengaturan. Pertama kali dibuka: sheet perkenalan 3 langkah.
- S1Pratinjau — ketuk hari di Home langsung ke sini (tidak ada layar Pilih Hari terpisah). Ringkasan set/durasi, toggle Waktu mepet, daftar latihan dengan tanda naik/tetap, Mulai Latihan.
- S2Intro — kartu pertama: nama, set × rep, beban dengan stepper, alasan, pemanasan. Lalu Nanti dulu / Ganti / Lewati, kartu gerakan 3D yang berulang (`src/demos`, ketuk untuk tampilan besar), keamanan latihan sendiri. Cara dan kesalahan umum dilipat, terbuka sendiri untuk latihan baru.
- S3SetBerjalan — cincin stopwatch, Buddy cheer, beban + target rep, tombol Lihat gerakan, Sakit/nyeri, Selesai.
- S4CatatSet — bottom sheet: stepper rep (terisi sesi lalu), sisa rep 0 / 1–2 / 3+, Simpan & Istirahat (wajib), Belum selesai (kembali ke set), Sakit/nyeri.
- S5Istirahat — countdown (mengecil kalau ada saran), saran coach, set tadi dengan tombol Ubah, set berikutnya + tombol Lihat gerakan dan hasil sesi lalu, −15/+15/Lewati tetap di bawah, Buddy minum.
- S6Ringkasan — konfeti, durasi/volume/set, rekor baru, rencana sesi depan untuk semua latihan (naik, turun, tetap) dengan alasannya, catatan opsional, Selesai tetap di bawah.
- Daftar latihan — ketuk "Latihan 1 dari 8" di atas. Ketuk latihan yang menunggu atau dilewati untuk mengerjakannya sekarang; latihan yang ditinggal menunggu sesudahnya dengan set yang sudah dicatat.

**Aturan ukuran:** target ketuk minimal 44px, tombol utama selalu terlihat tanpa scroll, teks minimal kontras AA.

Belum didesain (ikuti gaya yang sama saat coding): transisi antar latihan, pemanasan, riwayat, pengaturan, review mingguan.
