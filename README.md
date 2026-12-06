# Laku · Kasir UMKM offline

Laku adalah aplikasi kasir (point of sale) gratis untuk usaha kecil seperti kedai kopi, warung, dan toko kelontong. Aplikasi ini bisa dipasang di HP atau laptop seperti aplikasi biasa dan **tetap berjalan tanpa internet**. Semua data tersimpan di perangkat pengguna.

![Tampilan kasir](docs/kasir.png)

## Fitur

- **Kasir cepat:** cari produk, filter kategori, atur jumlah, dan beri diskon (Rp atau %).
- **Pembayaran:** tunai dengan tombol nominal cepat dan hitung kembalian otomatis, QRIS, atau transfer.
- **Struk:** bisa dicetak ke printer thermal 58 mm atau dibagikan sebagai teks (misalnya ke WhatsApp).
- **Stok otomatis:** stok berkurang setiap ada penjualan, dengan peringatan stok menipis dan stok habis.
- **Riwayat transaksi:** lihat per tanggal, cetak ulang struk, atau batalkan transaksi (stok dikembalikan).
- **Laporan:** omzet, jumlah transaksi, rata-rata per transaksi, dan laba kotor untuk hari ini, 7 hari, atau 30 hari, dibandingkan dengan periode sebelumnya. Ada juga grafik penjualan dan daftar produk terlaris.
- **Cadangan data:** ekspor dan impor data dalam format JSON untuk berpindah perangkat.
- **PWA:** bisa dipasang ke layar utama, bekerja offline, dan mendukung mode gelap.

| Laporan | Produk | HP (mode gelap) |
|---|---|---|
| ![Laporan](docs/laporan.png) | ![Produk](docs/produk.png) | ![HP](docs/mobile.png) |

## Teknologi

Dibuat tanpa framework, supaya ringan dan cepat dibuka di HP murah.

- **HTML, CSS, dan JavaScript murni**
- **IndexedDB** untuk menyimpan produk, transaksi, dan setelan di perangkat
- **Service Worker** untuk cache aplikasi sehingga bisa dibuka tanpa internet
- **Web App Manifest** supaya bisa dipasang seperti aplikasi
- Grafik laporan digambar sendiri dengan **SVG**
- Tata letak responsif: sidebar di desktop, navigasi bawah dan keranjang geser di HP

## Struktur

```
index.html            tampilan aplikasi
style.css             gaya, termasuk mode gelap dan gaya cetak struk
app.js                logika kasir, penyimpanan, laporan
sw.js                 service worker (offline)
manifest.webmanifest  konfigurasi PWA
icons/                ikon aplikasi
```

## Menjalankan secara lokal

Service worker butuh server, jadi jangan buka `index.html` langsung dari file.

```bash
python3 -m http.server 8000
# buka http://localhost:8000
```

Saat pertama dibuka, pengguna mengisi nama toko lalu langsung menambahkan produk sendiri. Ada juga pilihan "Lihat dulu dengan data contoh" (16 produk dan transaksi 30 hari) untuk mencoba laporan; data contoh bisa dihapus di menu **Setelan**.

## Pintasan keyboard

| Tombol | Fungsi |
|---|---|
| `/` | Cari produk |
| `F2` | Bayar |
| `Esc` | Hapus pencarian atau tutup jendela |

---

Dibuat oleh [Sandy Teuku Pranata](https://sandyytp-portofolio.my.id).
