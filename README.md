# Kartu Rusuh — UNO-style multiplayer

Game kartu web real-time untuk 2–6 pemain. Dibuat dengan HTML/CSS/JavaScript, Node.js, Express, dan Socket.IO.

## Fitur
- Buat room dan gabung menggunakan kode 6 karakter.
- Sinkronisasi giliran dan kartu secara real-time.
- Kartu angka, Skip, Reverse, +2, Wild, dan +4.
- UI responsif, tanpa framework berat atau aset besar.
- Efek suara opsional; menghormati `prefers-reduced-motion`.

## Jalankan di komputer
1. Install Node.js 18 atau lebih baru.
2. Ekstrak ZIP ini, buka terminal di folder proyek.
3. Jalankan `npm install`.
4. Jalankan `npm start`.
5. Buka `http://localhost:3000`.

Untuk bermain dengan teman melalui internet, deploy proyek ini ke layanan hosting yang mendukung aplikasi Node.js dan WebSocket (misalnya Render, Railway, atau VPS). Setelah deploy, bagikan URL website kepada teman.

## Catatan
- Server menyimpan room dan permainan di memori. Restart server akan menghapus semua room.
- Ini prototipe game kasual, bukan implementasi resmi UNO. Aturan dapat dikembangkan (misalnya tantangan +4, aturan menumpuk, atau sistem akun).
- Untuk produksi publik, tambahkan validasi rate-limit, moderasi nama, reconnect/resume, dan penyimpanan persisten.
