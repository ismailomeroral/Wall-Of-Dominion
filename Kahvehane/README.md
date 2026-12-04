# Kahvehane — Son Kart

İstanbul kahvehanesinde geçen, 2.5D masa görünümlü, UNO benzeri ama kendi kuralları olan bir kart oyunu.
Saf HTML + JavaScript, derleme adımı yok; GitHub Pages'te doğrudan çalışır.

## Kurulum (GitHub Pages)

1. Bu `Kahvehane/` klasörünü `Wall-Of-Dominion` reposunun köküne kopyala (`WallofDominion/` ve `Baronia/` ile yan yana).
2. Oyun Merkezi sayfasına `HUB_KARTI.html` içindeki kartı ekle.
3. Commit + push. Oyun şu adreste açılır: `https://ismailomeroral.github.io/Wall-Of-Dominion/Kahvehane/`

Yerelde denemek için klasörün bir üstünde `python3 -m http.server` çalıştırıp `http://localhost:8000/Kahvehane/` adresini aç.

## Oyunun farkı: 4 mekanik (lobide tek tek açılıp kapanabilir)

| Mekanik | Kural |
|---|---|
| **Seri** | Aynı sayıları (7-7-7, renk fark etmez) ya da aynı renkte ardışık sayıları (4-5-6) tek turda at. İlk kart yere uymalı. |
| **Hedefli atış** | +2 / +4 cezası sıradakine değil, seçtiğin oyuncuya gider. Hedef, elindeki +2 (sadece +2'ye) ya da +4 ile cezayı başka birine sektirir; ceza birikir. Cezayı yiyen, sırası gelirse pas geçer. |
| **Blöf** | Bir sayı kartını kapalı at. 4 saniye içinde biri "YALAN!" derse kart açılır: yalansa kart geri + 2 ceza; doğruysa itiraz eden 2 çeker. Kimse itiraz etmezse kart (uymasa bile) yerde kalır. |
| **Masaya vur** | 2 ya da 1 kartın kaldığında "Masaya vur!". Tek karta düşüp vurmazsan, sıradaki hamle yapılana kadar biri "Yakala!" derse 2 kart çekersin. |

Puan: El bitince kazanan, diğerlerinin elindeki kartların puanını alır (sayı = değeri, aksiyon = 20, joker = 50).

## Dosyalar

```
Kahvehane/
├── index.html        Tek sayfa: avatar stüdyosu, lobi, oyun
├── css/style.css
├── assets/icon.svg
├── js/engine.js      Saf kural motoru (DOM yok, Node'da test edilir)
├── js/bot.js         Yapay zeka (seri kurar, cezayı en az kartı olana atar, ara sıra blöf yapar)
├── js/host.js        Oyunu yöneten taraf: zamanlayıcılar, itiraz penceresi, bot/otopilot, AFK koruması
├── js/avatar.js      Parçalı vektör avatarlar (arka saç / gövde / kafa / kol / el) + ifadeler + 12 hazır karakter
├── js/cards.js       Kart yüzleri ve arkası (Canvas ile çizilir, çini motifli)
├── js/render.js      2.5D sahne: kendi perspektif projeksiyonu, kahvehane odası, masa, kol IK, kart uçuşları
├── js/net.js         PeerJS (oda sahibi otoriter) + test için sahte peer (?fakepeer=1)
├── js/sfx.js         WebAudio ile sentezlenmiş sesler (dosya yok)
├── js/main.js        Arayüz ve oyun akışı
└── tests/engine.test.js   `node tests/engine.test.js`
```

## Mimari notları

- **Gizli bilgi:** Oda sahibi desteyi tutar, her oyuncuya yalnızca kendi elini gönderir (`Engine.viewFor` + `Engine.eventsFor`). Diğerleri sadece "X bir kart çekti" gibi olayları görür. Oda sahibi teknik olarak herkesin elini görebilir; arkadaş oyunu için kabul edilebilir.
- **Kopan oyuncu:** Bağlantısı kopan oyuncunun yerine bot oynar; aynı tarayıcıdan aynı kodla tekrar katılınca koltuğuna geri oturur.
- **Avatarlar:** Çerçeve yok. Gövde masanın arkasında, kollar 2 kemikli IK ile desteye uzanır, kart atar, masaya vurur. Kafa sıradaki oyuncuya döner, göz kırpar, olaylara ifade verir.
- **Bağımlılık:** Yalnızca online mod için `peerjs@1.5.4` (unpkg) ve Google Fonts (Cinzel, Inter). Botlu mod tamamen çevrimdışı çalışır.
