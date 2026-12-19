# Ops World: kullanılan kütüphaneler ve asset'ler

Servisleri 3D bir dünyada gezerek izleme ekranı. Bu dosya, ekranı **mevcut bir projeye eklemek** için gerekenleri anlatır. İki görünüm var:

- **Odalar** (`OpsWorld`): proje = oda, servis = server.
- **Galaksi** (`GalaxyWorld`): proje = güneş sistemi, servis = gezegen. Gezegenin içine girilir, method'lar içeride server olarak durur.

## Kütüphaneler

3D için üç paket yeterli:

```bash
npm install three@^0.187.0 @react-three/fiber@^9.8.2 @react-three/drei@^10.7.9
npm install -D @types/three@^0.187.0
```

| Paket | Sürüm | Ne için |
|---|---|---|
| `three` | 0.187.0 | WebGL motoru |
| `@react-three/fiber` | 9.8.2 | three.js'i React bileşenleriyle yazmak |
| `@react-three/drei` | 10.7.9 | Hazır yardımcılar. Sadece üçü kullanılıyor: `useGLTF` (model yükleme), `Html` (3D içinde HTML), `PerformanceMonitor` (FPS'e göre çözünürlük) |

Projenin altyapısı: Next.js 16.5.3 (App Router), React 19.3.1, TypeScript 5.9. Testler Vitest 5 ile.

Grafikler için kütüphane **yok**, SVG olarak elle çizildi. Stil CSS Modules; Tailwind veya UI kütüphanesi yok. Durum yönetimi React `useReducer`; Redux yok.

> **React 19 şart.** Yukarıdaki fiber ve drei sürümleri React 18 ile çalışmaz. Mevcut proje React 18 ise ya React yükseltilir ya da fiber 8 + drei 9 kullanılır; kod bu eski sürümlerle denenmedi.

## Asset'ler

### 3D modeller (`public/models/`)

Hepsi **Quaternius** yapımı, [poly.pizza](https://poly.pizza) üzerinden indirildi. Lisans **CC0**: ticari kullanım serbest, isim belirtmek zorunlu değil.

| Dosya | Ne | Boyut | Nerede | Kaynak |
|---|---|---|---|---|
| `developer.glb` | Yazılımcı (animasyonlu) | 729 KB | İkisi | https://poly.pizza/m/gKLBoRsyKe |
| `ship.glb` | Uzay gemisi | 265 KB | Galaksi | https://poly.pizza/m/u105mYHLHU |
| `desk.glb` | Masa | 21 KB | Odalar | https://poly.pizza/m/V86Go2rlnq |
| `plant.glb` | Bitki | 16 KB | Odalar | https://poly.pizza/m/bfLOqIV5uP |
| `chair.glb` | Sandalye | 9 KB | Odalar | https://poly.pizza/m/UfKvrZBK6C |

Dosyaları siteden yeniden indirme, buradakileri kopyala: yazılımcının kullanılmayan animasyonları silindi, masa ve sandalye sadeleştirildi.

### Dosyası olmayanlar

Server'lar, kulaklık, gezegenler, güneşler, yıldızlar, gezegenin içi, kristaller, zeminler ve tabelalar **kodla üretiliyor**. Hazır resim veya texture dosyası yok.

### Fontlar

Google Fonts, `next/font/google` ile yükleniyor: **Baloo 2** (yazılar) ve **JetBrains Mono** (method adları).

## Mevcut projeye ekleme

1. Yukarıdaki paketleri kur.
2. Şu klasörleri kopyala:
   - `src/components/`, `src/hooks/`, `src/lib/`, `src/types/`
   - `public/models/`
   - `src/app/api/` (örnek veri; gerçek API gelince gerekmez)
3. `tsconfig.json` içinde `@/*` adresi `./src/*` klasörünü göstermeli.
4. `src/app/layout.tsx` içindeki iki fontu ekle (`--font-display`, `--font-mono`).
5. `src/app/globals.css` içindeki renk değişkenlerini (`--ink`, `--card`, `--series` vb.) ve `button` kuralını ekle. `body` kuralını alma, kaydırmayı kapatır ve bütün siteyi etkiler.
6. Bir sayfada göster:

```tsx
import { GalaxyWorld } from "@/components/GalaxyWorld";
import { GALAXY_PROJECTS } from "@/lib/server/galaxyCatalog";

export default function Page() {
  return <GalaxyWorld projects={GALAXY_PROJECTS} />;
}
```

Dikkat edilecekler:

- Ekran bütün sayfayı kaplar (`position: fixed`). Menü içinde bir alana sığacaksa `GalaxyWorld.module.css` ve `OpsWorld.module.css` içindeki `.root` değişmeli.
- Sağ üstteki "Odalar | Galaksi" düğmesi `/` ve `/galaxy` adreslerine gider. Adresler farklıysa `src/components/hud/ViewSwitch.tsx` değişmeli.
- Next.js'e bağlı yerler az: `next/link` (`ViewSwitch.tsx`), `next/font` (layout) ve API route'ları. Next kullanmayan bir React projesinde sadece bunlar değişir.
- `galaxy/` klasörü `world/` içindeki parçaları da kullanır; yalnızca galaksi alınacaksa bile ikisi birlikte kopyalanmalı.

## Gerçek veriyi bağlama

Şu an veriler **örnek**. Proje listesi bileşene `projects` olarak verilir (`src/types/catalog.ts`), ölçümler şu üç adresten okunur (`src/lib/api.ts`):

| Adres | Döndürdüğü |
|---|---|
| `GET /api/health` | Bütün servislerin durumu |
| `GET /api/services/{serviceId}/methods` | Bir servisin method'larının durumu |
| `GET /api/services/{serviceId}/methods/{methodId}/metrics` | Bir method'un dakikalık istek, hata ve p95 verisi |

Yanıtlar `src/types/metrics.ts` içindeki tiplere uyarsa arayüzde değişiklik gerekmez.

## Bu projeyi tek başına çalıştırma

Node.js 24 ile: `npm ci`, sonra `npm run dev`. Odalar http://localhost:3000, galaksi http://localhost:3000/galaxy adresinde açılır.
