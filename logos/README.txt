Logo agent resmi (opsional)

Siapkan 2 versi tiap logo, format SVG, latar transparan, bentuk kotak (ikon saja, tanpa tulisan):

  logos/claude.svg            logos/on-dark/claude.svg
  logos/codex.svg             logos/on-dark/codex.svg
  logos/pi.svg                logos/on-dark/pi.svg
  logos/opencode.svg          logos/on-dark/opencode.svg

- logos/            = versi untuk latar TERANG (dipakai di Docs)
- logos/on-dark/    = versi untuk latar GELAP (dipakai di tombol hitam homepage)
Kalau logonya berwarna dan kelihatan di dua latar (misalnya Claude oranye), pakai file yang sama di dua folder.

Setelah filenya ada, buka js/index.js dan js/docs.js, cari:
  const AGENT_LOGOS=[];
lalu isi nama yang sudah siap, misalnya:
  const AGENT_LOGOS=['claude','codex','pi','opencode'];
