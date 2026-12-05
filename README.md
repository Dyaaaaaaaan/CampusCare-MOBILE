# CampusCare Mobile

CampusCare membantu mahasiswa melaporkan kerusakan fasilitas kampus dan memantau status tindak lanjutnya. Aplikasi dibuat dengan Expo, React Native, TypeScript, dan Supabase.

## Fitur

- Daftar akun, masuk, dan keluar dengan Supabase Auth.
- Buat, lihat, ubah status, dan hapus laporan fasilitas.
- Simpan data laporan di Supabase dengan Row Level Security (RLS).
- Lihat informasi cuaca area kampus.
- Contoh penyimpanan token dengan SecureStore di perangkat dan `localStorage` di web.

## Persiapan

1. Pasang dependensi:

   ```bash
   npm install
   ```

2. Salin `.env.example` menjadi `.env`, lalu isi URL project dan anon key Supabase.

   ```powershell
   Copy-Item .env.example .env
   ```

3. Jalankan `supabase/schema.sql` melalui SQL Editor pada project Supabase.
4. Pastikan penyedia Email aktif di Supabase Authentication.
5. Jalankan aplikasi:

   ```bash
   npx expo start
   ```

   Gunakan perintah `npm run android`, `npm run ios`, atau `npm run web` untuk membuka target tertentu.

Variabel yang diperlukan di `.env`:

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

Jangan commit `.env`. File tersebut berisi konfigurasi lokal; gunakan `.env.example` sebagai templat.

## Struktur proyek

```text
assets/                 Gambar dan ikon aplikasi
docs/                   Panduan demo dan catatan proyek
scripts/                Skrip bantu Expo
src/
  app/                  Layar dan navigasi Expo Router
    (auth)/              Layar autentikasi
    (app)/               Layar utama setelah masuk
  components/           Komponen antarmuka yang digunakan ulang
  constants/            Konstanta tema
  hooks/                React hooks
  lib/                  Klien Supabase
  services/             Integrasi layanan eksternal, termasuk cuaca
  store/                Konteks autentikasi dan data laporan
  types/                Tipe data TypeScript
supabase/               Skema database dan kebijakan RLS
```

Folder pada tingkat teratas adalah satu-satunya root proyek. Jalankan perintah `npm` dan Expo dari folder ini.

## Panduan tambahan

- [Panduan setup dan demo Modul 4](docs/DEMO-MODUL-4.md)
- [Integrasi akses perangkat Modul 5](docs/MODUL-5-DEVICE-ACCESS.md)
- [Skema Supabase](supabase/schema.sql)
