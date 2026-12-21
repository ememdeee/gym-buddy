# Gym Buddy

Coach latihan gym pribadi dalam bentuk PWA: install ke Home Screen iPhone, jalan offline, semua data tersimpan di HP.

**Buka app:** https://ememdeee.github.io/gym-buddy/

## Cara install di iPhone

1. Buka link di atas di **Safari**.
2. Ketuk **Share**, lalu **Add to Home Screen**.
3. Buka Gym Buddy dari ikon di Home Screen (data di Safari dan di app terpasang itu terpisah).

## Update app

Kalau ada versi baru, app menampilkan "Versi baru Gym Buddy tersedia" (tidak saat sesi latihan berjalan). Ketuk **Update**, app dimuat ulang ke versi baru. Data latihan ada di IndexedDB di HP dan tidak ikut terhapus. Bisa juga cek manual di Pengaturan, tombol **Cek update**.

## Isi versi 0.1

- Pilih Push / Pull / Leg dengan rekomendasi coach (rotasi Pull → Push → Legs, penyeimbang 7 hari, cek pemulihan 48 jam, mulai lagi dari Pull setelah absen 7+ hari).
- Resep tetap per hari (PLAN.md bagian 7), mode waktu mepet, pemanasan umum dan set pemanasan.
- Alur sesi: intro latihan, stopwatch set, catat rep + sisa rep (wajib simpan), istirahat dengan −15 / +15 / lewati, bunyi, layar tetap menyala, lanjut sesi setelah app ditutup.
- Rekomendasi beban double progression dengan sisa rep, rentang 20 rep untuk latihan kecil, saran di tengah sesi, beban lebih ringan setelah absen lama.
- Tombol Sakit / nyeri, tombol Ganti latihan (bisa dijadikan default).
- Ringkasan sesi dengan rekor baru dan beban yang naik.
- Riwayat (kalender, daftar, detail, edit/hapus set), beban per latihan.
- Pengaturan: timer, istirahat, suara, layar, pengganti latihan, export / import backup, hapus data.

Belum ada (sesuai PLAN.md bagian 14): animasi Buddy lengkap dan konfeti, gambar gerakan, set bonus adaptif, deload, review mingguan, check-in, profil awal, grafik progres.

## Development

```bash
npm install
npm run dev      # http://localhost:5173/gym-buddy/
npm test         # logika coach, progresi beban, alur sesi, export/import
npm run build
```

Deploy otomatis ke GitHub Pages lewat GitHub Actions setiap push ke `main`.

Rencana lengkap: [PLAN.md](./PLAN.md). Desain: [docs/DESIGN.md](./docs/DESIGN.md).
