# Kahvehane — Son Kart · 101 Okey · Kule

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
- **Istaka:** taşlar sürüklenir; araya bırakınca komşular kayarak yer açar. Birden çok taş seçilip birlikte taşınır. Desteden ya da yandan alınan taş ıstakada istenen yuvaya sürüklenebilir. Grupların altında toplamları yazar (seri 30, per 24, çift).
- **Sıra adımları:** üstte ① Taş al → ② Diz / Aç / İşle → ③ Taş at çubuğu; masada “Desteden al”, “Yandan al”, “Buraya at” işaretleri.
- **Açılış:** “Aç” önce hangi grupların ineceğini toplamlarıyla gösterir (Enter ile onay). Biri açınca ekranın ortasında büyük duyuru çıkar; her oyuncunun perleri masada kendi bölgesinde “Ad · toplam” etiketiyle durur (tıklayınca büyür).
- **Hileler (kapatılabilir, hepsinin bekleme süresi var; PC kısayolları ve tıklanabilir yerler parantezde):**
  - 💨 **Nargile (N / nargileye tıkla):** içen dumanı masaya üfler, masanın üstü 8 sn sise gömülür (ekranın tamamı değil). İçen kişi taşını desteye ya da bir rakibe sürükleyip değiştirir; uzanan el dumanda silik bir gölge olarak fare hareketini izler, boşa sürükleyip şaşırtmaca yapılabilir.
  - 🛡 **Istakanı koru (Space / ıstakanın üst çıtası):** o sırada çalmaya gelen şaplağı yer (+101).
  - 🌬 **Dumanı dağıt (F / sise tıkla).**
  - 🦶 **Ayak altı (taş seç + A, eşli):** masa ve ıstaka biraz yukarı kayar, altta sadece dizlerin görünür; fareyle körlemesine eşine uzanırsın. Eşinin ıstakası sallanır, ayak ıstakasının ardından çıplak ayak olarak yükselir; eş taşı parmak arasından ıstakasına sürükleyip alır, sonra karşılık taşını ayağın üstüne koyar. Ses/uyarı yok: veren oyuncunun beden dili (aşağı kayma, aşağı bakış, kıpırdanma) ele verir. Eş alana kadar ayak bekler, Esc ile çekilir. Ayak bir rakibin yanına giderse o yakalar: +101 ceza, taş sahibinde kalır. **Taş asla yere düşmez.**
  - 👀 **Masaya eğil (E / masanın kenarı):** masa yukarı kayar (üstü görünür, üstündekiler görünmez), altta herkesin çıplak ayakları; taş taşıyan ayağa çarpıp geri it. Aynı anda iki taş dolaşırsa yanlış kişiye gidebilir, ayaklar dolanabilir; kedi ya da garson ayağı geri iter.
  - 🙃 **Ters okey (taş seç + R / sağ tık):** taşı okey diye kapalı koyarsın, açarken/işlerken okey sayılır. Masadaki bütün okeyler zaten ters durur. Kapalı taşta 20 sn'lik halka döner; tıklayıp itiraz eden haklıysa koyan +101 yer (itiraz eden −51), gerçek okeyse itiraz eden +101 yer. Okeyi işleyip alan sahte çıkarırsa da koyan yakalanır.
  - ☝️ **Suçla (Q / avatara tıkla):** son 5 sn içinde hile yapan +101 yer, suçlayan −51 kazanır; haksızsan +101 sen. Her suçlamada **VAR** tekrarı oyunun içinde oynar: dumansız masa, hileli kolun yolu ya da masa altındaki ayak yeniden gösterilir, ardından HİLE VAR / TEMİZ damgası.
  - **Şüphe barı:** hile yaptıkça dolar; ≥70 olanın cezası ×2. **Ocakçı** ara ara masaya bakar, hileyi o an görürse yakalar.
  - ☕ **Çay defteri (T / bardağa tıkla):** el sonunda en çok puanı alan bütün çayları öder.
  - Botlar artık seyrek hile yapar (birkaç dakikada bir).
  - **Yancı:** “Yancı olarak katıl” ile odaya giren gerçek oyuncu birinin yanına oturur, onun taşlarını görür, fısıldar, tost söyler, istediğini (patronu dahil) ispiyonlar; yanılırsa cezayı patronu yer. Botlu oyunda yancı yoktur.
- **Kaş-göz (tüm modlarda):** bir avatara tıkla ya da G: göz kırp, kaş kaldır/çat, göz devir, gözle işaret, şşş, evet/hayır, burun kaşı. Hedefe bildirim gider, masadaki herkes görebilir. Bot eş göz kırpma/burun kaşımayı "taş uzat" işareti sayar.
- Seriler 13'te biter (12-13-1 yok).
- Telefonda hile düğmeleri sağda simge olarak durur; asıl deneyim PC için tasarlandı.

## 🧱 Kule (Jenga benzeri)
- Masanın ortasında döner tabla üstünde ahşap kule; fizik gerçek zamanlı (kendi küçük kutu fizik motoru, `js/phys.js`).
- Sıra sana gelince kule **tam ekran 3D pencerede** açılır: boşlukta sürükleyerek kulenin etrafında dönersin, sağ tık / Shift / iki parmakla kaydırır, tekerlek ya da sıkıştırmayla yakınlaşırsın (Esc: masaya dön, 🔍: geri aç). Sıra başkasındayken de 🔍 Yakından izle ile açılır.
- Bloğu ucundan iter; ucu öbür taraftan taşınca tutup çekebilir. Direnç göstergesi gevşek/sıkı olduğunu gösterir. Yalnızca koyduğun blok düşerse tekrar koyarsın.
- Fizik: kare başına çarpışma + 8 alt adım, aşağıdan yukarı çözüm, oynanan katın altındaki bloklar dondurulur (sağlam ve hızlı). Kartlar yalnızca oynayana yarar ya da rakibi zorlar; gevşek bloklar kayar, sıkı olanlar kuleyi sürükler. Çıkan blok en üstteki parlayan yuvaya konur; kule ayakta kalırsa kart kazanılır.
- Türler: **Klasik** (deviren kaybeder), **Eleme** (deviren elenir, kule yeniden kurulur), **Puanlı** (alt katlar daha çok puan, deviren −10, birkaç el).
- Kule kartları Son Kart kartlarıyla aynı tasarımda (kâğıt zemin, renkli eğik oval, köşe işaretleri).
- Kartlar: ☕ Çay Molası (pas), 🔄 Ters Köşe, 🫨 Parkinsonlu Eller, ➕ Bi' Tane Daha!, 👊 Masaya Yumruk (kule dayanırsa o el çekmezsin), 💨 Fokur Fokur (nargile dumanı görüşü kısar), 🫳 Bir Elin Cebinde (sadece itebilir), ↩️ Aynen İade.
- Online'da sırası gelen oyuncunun tarayıcısı fiziği çalıştırır, diğerleri canlı izler; botları oda sahibi yönetir.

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
├── js/okeyscene.js  Okey 2.5D sahnesi (ıstakalar, perler, yan taşlar, nargile, sis, el gölgeleri, yancılar, VAR)
├── js/phys.js       Kutu fizik motoru (SAT temas, ardışık impuls, uyku)
├── js/kule.js       Kule kural motoru (türler, kartlar, İade)
├── js/kulehost.js   Kule yöneticisi (sıra, bot kartları)
├── js/kulesim.js    Kule fiziği + mini oyun + bot eli
├── js/kulescene.js  Kule sahnesi (döner tabla, bloklar, kartlar)
├── js/kulegl.js     Kule blokları için WebGL çizici (derinlik tamponu, ahşap doku, ışınla seçim)
├── js/kule3d.js     Kule yakın plan: serbest 3D kamera, blok çekme/koyma
├── js/undertable.js Masa altı görünümleri (eğilince ayaklar, dizler, ıstakaya uzanan ayak)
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
