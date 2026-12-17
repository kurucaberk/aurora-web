# Aurora web ve demo

[Tanıtım](https://kurucaberk.github.io/aurora-web/) · [Takvimi dene](https://kurucaberk.github.io/aurora-web/demo/#calendar) · [Windows ve macOS](https://github.com/kurucaberk/aurora/releases/latest)

[Ekran turunda](https://kurucaberk.github.io/aurora-web/#ekranlar) aylık takvim, [haftalık akış](https://kurucaberk.github.io/aurora-web/demo/?mode=week#calendar), ana sayfa, notlar, tatiller ve Aurora AI görsellerini büyütebilir, ilgili ekranı demoda açabilirsin.

![Aurora aylık takvim ekranı](site/calendar-dark.jpg)

## Yerel çalıştırma

Bu deponun kökünde Windows PowerShell ile `py -m http.server 8000 --bind 127.0.0.1`, macOS veya Linux terminalinde `python3 -m http.server 8000 --bind 127.0.0.1` çalıştırın. [Tanıtım sayfası](http://127.0.0.1:8000/) ve [demo](http://127.0.0.1:8000/demo/) ayrı adreslerde açılır. Sunucuyu Ctrl+C ile durdurun.

## Yapı ve gizlilik

- `index.html`, `landing.css` ve `landing.js` tanıtım sayfasını oluşturur. Son sürüm bilgisi GitHub'ın genel API'sinden gelir.
- `demo/index.html` ve `site/demo-*` tarayıcıdaki örnek verileri, yerel kayıtları ve simüle edilmiş AI yanıtlarını yönetir. Kişisel bilgi veya gerçek API anahtarı girmeyin. **Verileri Sıfırla** örnek durumu geri getirir.
- `ui/css/tokens.css` renk, tipografi, boşluk, köşe, gölge ve hareket değişkenlerini içerir. `ui/css/studio.css` ortak bileşenleri biçimlendirir. `ui/css/north.css` 3.1 paletini, üst menüyü ve haftalık görünümü tanımlar. Plus Jakarta Sans yazı tipinin lisansı [SIL OFL 1.1](ui/fonts/LICENSE) dosyasındadır.
- Masaüstü uygulamasında aynı [arayüz](https://github.com/kurucaberk/aurora/tree/main/ui) kullanılır. İki depoda `ui/css`, `ui/js` ve `ui/fonts` dizinlerini eşzamanlı güncelleyin. Tauri adaptörünü web sitesine eklemeyin.
- GitHub Pages için Settings → Pages bölümünde `main` dalının kök dizinini seçin. Statik dosyalar derleme gerektirmez. Alan adı veya depo adı değişirse canonical, Open Graph ve sitemap bağlantılarını da güncelleyin.

## Tarayıcı kontrolü

Yerel sunucu açıkken ikinci terminalde depo kökünde `npm install --no-save --package-lock=false playwright`, `npx playwright install chromium webkit` ve `node tests/demo.cjs` çalıştırın. Test masaüstü ve mobil boyutlarında temayı, yedi sütunlu kare takvimi, sekmeleri ve AI panelini denetler. Kaydırma karelerinin sürelerini ve Chromium'da uzun görevleri raporlar. Gerçek Windows ve macOS WebView testlerini ayrıca yapın.
