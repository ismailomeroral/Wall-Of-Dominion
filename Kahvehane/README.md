# Kahvehane — Son Kart

İstanbul kahvehanesinde geçen, 2.5D masa görünümlü iki oyun: UNO benzeri **Son Kart** ve **101 Okey** (katlamalı, eşli, hileli). Çay iç, ocakçıyı çağır, kediyi sev, radyoyu aç.
Saf HTML + JavaScript, derleme adımı yok; GitHub Pages'te doğrudan çalışır.

## Kurulum (GitHub Pages)

1. Bu `Kahvehane/` klasörünü `Wall-Of-Dominion` reposunun köküne kopyala (`WallofDominion/` ve `Baronia/` ile yan yana).
2. Oyun Merkezi sayfasına `HUB_KARTI.html` içindeki kartı ekle.
3. Commit + push. Oyun şu adreste açılır: `https://ismailomeroral.github.io/Wall-Of-Dominion/Kahvehane/`

Yerelde denemek için klasörün bir üstünde `python3 -m http.server` çalıştırıp `http://localhost:8000/Kahvehane/` adresini aç.

## Son Kart: 4 mekanik (lobide tek tek açılıp kapanabilir)

| Mekanik | Kural |
|---|---|
| **Seri** | Aynı sayıları (7-7-7, renk fark etmez) ya da aynı renkte ardışık sayıları (4-5-6) tek turda at. İlk kart yere uymalı. |
| **Hedefli atış** | +2 / +4 cezası sıradakine değil, seçtiğin oyuncuya gider. Hedef, elindeki +2 (sadece +2'ye) ya da +4 ile cezayı başka birine sektirir; ceza birikir. Cezayı yiyen, sırası gelirse pas geçer. |
| **Blöf** | Bir sayı kartını kapalı at. 4 saniye içinde biri "YALAN!" derse kart açılır: yalansa kart geri + 2 ceza; doğruysa itiraz eden 2 çeker. Kimse itiraz etmezse kart (uymasa bile) yerde kalır. |
| **Masaya vur** | 2 ya da 1 kartın kaldığında "Masaya vur!". Tek karta düşüp vurmazsan, sıradaki hamle yapılana kadar biri "Yakala!" derse 2 kart çekersin. |

Puan: El bitince kazanan, diğerlerinin elindeki kartların puanını alır (sayı = değeri, aksiyon = 20, joker = 50).

## 101 Okey modu

Ana ekrandaki **🀄 101 Okey** sekmesiyle seçilir (botlu ya da online, 2–4 kişi; online'da boş yerler botla dolar).

- **Taşlar:** 4 renk × 1–13 × 2 + 2 sahte okey. Göstergenin bir üstü okey; sahte okey okeyin değerini alır.
- **Açma:** per/seri toplamı ≥ 101 ya da ≥ 5 çift. Istakada taşları boşlukla grupla; “Aç” grupları okur. **Seri diz / Çift diz / Sırala** otomatik dizer.
- **Açtıktan sonra:** yeni per indir, taşı masadaki pere sürükleyerek işle; masadaki okeyin yerine gerçek taşı koyarsan okeyi alırsın.
- **Cezalar (+101):** işlek taş atmak, okey atmak, yandan alıp o tur açamamak. **Gösterge** (ilk taşı atmadan): −101.
- **Puan (düşük iyi):** biten −101, açamayan +202, açan elde kalan toplamı (okey 101), çiftten açanınki ×2.
- **Katlamalı:** çiftten açmak, okey atarak bitirmek, elden bitirmek çarpanı ×2 yapar.
- **Eşli:** karşılıklı oturanlar takım; sonuçta takım toplamı gösterilir.
- **Hileler (kapatılabilir):**
  - 💨 **Nargile:** fırt çek → 4,5 sn duman. Bu sürede bir taşını desteye ya da bir rakibin avatarına sürükle: gizlice değiştirirsin. (15 sn köz bekleme)
  - 🦶 **Ayak altı (eşli):** taşı eşinin avatarına sürükle ya da düğmeye bas; eşin karşılığında bir taş döndürür (6 sn).
  - ☝️ **Suçla:** son 5 sn içinde hile yapanı suçlarsan o +101 yer, sen −50 kazanırsın; haksızsan +101 sen yersin. Duman ve masa altı hışırtısı herkese görünür, botlar da şüphelenip suçlar (eşlerini ele vermezler).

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
├── js/okey.js       101 Okey kural motoru (açma, işleme, cezalar, katlama, hileler, suçlama)
├── js/okeybot.js    Okey botu + otomatik dizme (per arayan DFS)
├── js/okeyhost.js   Okey yöneticisi (zamanlayıcı, bot hileleri, ayak altı zaman aşımı)
├── js/okeyscene.js  Okey 2.5D sahnesi (ıstakalar, perler, yan taşlar, nargile, duman)
├── js/tiles.js      Okey taşı görselleri
├── js/net.js         PeerJS (oda sahibi otoriter) + test için sahte peer (?fakepeer=1)
├── js/sfx.js         WebAudio ile sentezlenmiş sesler (dosya yok)
├── js/main.js        Arayüz ve oyun akışı
├── tests/engine.test.js   `node tests/engine.test.js`
└── tests/okey.test.js     `node tests/okey.test.js`
```

## Mimari notları

- **Gizli bilgi:** Oda sahibi desteyi tutar, her oyuncuya yalnızca kendi elini gönderir (`Engine.viewFor` + `Engine.eventsFor`). Diğerleri sadece "X bir kart çekti" gibi olayları görür. Oda sahibi teknik olarak herkesin elini görebilir; arkadaş oyunu için kabul edilebilir.
- **Kopan oyuncu:** Bağlantısı kopan oyuncunun yerine bot oynar; aynı tarayıcıdan aynı kodla tekrar katılınca koltuğuna geri oturur.
- **Avatarlar:** Çerçeve yok. Gövde masanın arkasında, kollar 2 kemikli IK ile desteye uzanır, kart atar, masaya vurur. Kafa sıradaki oyuncuya döner, göz kırpar, olaylara ifade verir.
- **Bağımlılık:** Yalnızca online mod için `peerjs@1.5.4` (unpkg) ve Google Fonts (Cinzel, Inter). Botlu mod tamamen çevrimdışı çalışır.
