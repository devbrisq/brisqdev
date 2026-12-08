Logo untuk marquee "Runs the stack you already have" (opsional)

Format: SVG, ikon saja (tanpa tulisan), latar transparan, bentuk kotak.
Nama file harus persis seperti ini:

Baris 1: nodejs.svg  python.svg  go.svg  rust.svg  docker.svg  bun.svg  java.svg  ruby.svg
Baris 2: elixir.svg  php.svg  dotnet.svg  terraform.svg  playwright.svg  cypress.svg  pnpm.svg  gradle.svg
Baris 3: deno.svg  kotlin.svg  swift.svg  postgres.svg  redis.svg  bazel.svg  nx.svg  turborepo.svg

Setelah file ada, buka js/index.js, cari:
  const STACK_LOGOS=[];
lalu isi nama yang sudah siap (tanpa .svg), misalnya:
  const STACK_LOGOS=['nodejs','python','go','docker'];
Yang belum ada logonya tetap tampil dengan ikon bentuk sederhana.

Chip di bagian cache ("Warm caches, one rack away from your runner")
juga ngambil logo dari folder ini. Dua yang belum ada:
  - github-actions.svg  (logo GitHub Actions, buat chip "Actions cache")
  - debian.svg          (logo Debian, buat chip "apt")
Setelah filenya ada, buka js/index.js, cari CACHE_LOGOS, tambahin
'github-actions' dan 'debian' ke daftarnya.
