# Modul 5 — Akses perangkat CampusCare

Integrasi ini menambah koordinat GPS dan pemberitahuan lokal ke aplikasi mahasiswa. Mobile dan CampusCare Web tetap memakai project Supabase yang sama.

## GPS laporan

- Lokasi hanya diminta setelah mahasiswa menekan **Ambil Lokasi**.
- Izin foreground ditolak, layanan lokasi mati, atau lokasi gagal diperoleh tidak menghalangi pengiriman laporan.
- Koordinat opsional disimpan sebagai `latitude` dan `longitude` pada baris `reports`, lalu ditampilkan pada halaman detail.
- Kebijakan RLS laporan tetap membatasi mahasiswa ke laporan miliknya.

## Pemberitahuan status

- Setelah laporan tersimpan, aplikasi meminta izin notifikasi dan menampilkan pemberitahuan lokal jika izin diberikan.
- Saat aplikasi terbuka dan terhubung, Supabase Realtime mengirim perubahan status laporan milik mahasiswa. Aplikasi menampilkan notifikasi lokal untuk status **Diproses** atau **Selesai**.
- Menekan notifikasi membuka halaman detail laporan terkait.
- Pemberitahuan lokal tidak dikirim ketika aplikasi tertutup atau kehilangan koneksi. Ini bukan push notification.
- Tidak ada token push yang disimpan, dan tidak ada secret Supabase di aplikasi.

## Perubahan akses admin

Database yang diaudit memiliki RLS untuk laporan milik pengguna, tetapi mahasiswa juga dapat mengubah status sendiri dan admin belum dapat membaca semua laporan. Migration Modul 5 mengubahnya:

- Mahasiswa tetap dapat membaca, membuat, dan menghapus laporan miliknya.
- Admin dengan klaim tepercaya `app_metadata.role = 'admin'` dapat membaca semua laporan dan mengubah status.
- Mahasiswa tidak dapat mengubah status melalui API. `user_metadata.role` tidak dipakai untuk otorisasi.

Pastikan CampusCare Web menerbitkan role admin melalui Supabase `app_metadata`, bukan metadata yang dapat diubah pengguna. Migration ini belum diterapkan ke project Supabase. Tinjau dahulu lalu jalankan berkas `supabase/migrations/20261205045445_mod5_device_access.sql` pada project yang sama. Perubahan hanya menambah dua kolom nullable, batas rentang koordinat, kebijakan RLS, dan publikasi Realtime; kolom serta baris lama tidak dihapus.

### Menjadikan akun pada screenshot sebagai admin

Setelah migration diterapkan, jalankan skrip khusus akun tersebut dari PowerShell. Skrip meminta key di prompt tersembunyi, memeriksa project tujuan, mempertahankan metadata lain, lalu meminta konfirmasi `PROMOTE`.

```powershell
$env:SUPABASE_URL = "https://hdwfrpfsiwjzqanpjchv.supabase.co"
$secureKey = Read-Host "Supabase secret/service_role key" -AsSecureString
$env:SUPABASE_SECRET_KEY = [System.Net.NetworkCredential]::new("", $secureKey).Password
npm run admin:promote
Remove-Item Env:SUPABASE_SECRET_KEY, Env:SUPABASE_URL
Remove-Variable secureKey
```

Skrip hanya menargetkan UID `b43f23c5-4f95-4d0a-acb4-49216ab69298`. Setelah berhasil, keluar dan masuk lagi dengan akun tersebut supaya sesi memuat role baru. Key admin tidak disimpan di source code maupun `.env` aplikasi.

## Push notification tahap berikutnya

Untuk pemberitahuan saat aplikasi tertutup, backend harus mengirim push setelah status benar-benar berubah. Pola yang disarankan:

1. Simpan Expo Push Token bersama `user_id` di tabel token dengan RLS yang membatasi pengguna ke tokennya sendiri.
2. Saat `status` berubah, kirim event dari database ke Supabase Edge Function atau backend tepercaya.
3. Backend memeriksa perubahan status dan pemilik laporan, lalu mengirim Expo Push Notification.
4. Simpan kredensial Expo hanya di secret backend; jangan taruh service-role key atau secret di aplikasi mobile.
5. Hapus atau tandai token yang tidak valid dari receipt Expo.

Arsitektur push ini belum dibuat atau diuji. Implementasi sekarang hanya memakai notifikasi lokal.

## Menjalankan dan mencoba di Android

1. Terapkan migration pada project Supabase yang dipakai CampusCare Web.
2. Jalankan `npm install` jika dependensi baru belum terpasang.
3. Buat development build Android yang memuat plugin native:

   ```bash
   npx expo run:android
   ```

4. Buka form laporan, tekan **Ambil Lokasi**, lalu izinkan akses lokasi. Ulangi dengan menolak izin dan pastikan laporan tetap dapat dikirim tanpa koordinat.
5. Pastikan koordinat tampil di detail. Periksa kolom `latitude` dan `longitude` di Supabase.
6. Izinkan notifikasi ketika laporan pertama berhasil dibuat. Pastikan notifikasi lokal muncul dan membukanya menuju detail laporan.
7. Biarkan aplikasi terbuka, ubah status laporan yang sama lewat CampusCare Web, dan pastikan notifikasi lokal diterima.
8. Uji akses dengan akun mahasiswa dan admin untuk memastikan RLS membatasi laporan sesuai role.

Pengujian fisik tetap diperlukan untuk izin GPS, notifikasi Android, dan perubahan status Realtime dari CampusCare Web.
