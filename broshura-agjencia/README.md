# Broshura e shërbimeve digjitale

Broshurë me 10 faqe A4 (shqip) për agjencinë: website, hostim, panele admin, reklama,
menaxhim rrjetesh sociale dhe strategji. HTML/CSS/JS e thjeshtë, pa varësi npm.

| Skedari | Çfarë është |
|---|---|
| `index.html` | Broshura (10 faqe, secila `<section class="page">`) |
| `styles.css` | Sistemi i dizajnit: ngjyrat, shkronjat, faqet, mockup-et |
| `brochure.config.js` | **Të dhënat e agjencisë: plotësojini këtu** |
| `scripts/app.js` | Vendos të dhënat, krijon kodin QR, përshtat faqet për ekran |
| `scripts/build-pdf.mjs` | Gjeneron PDF-në me Chrome/Edge |
| `img/` | Fotot dhe pamjet e ekranit |
| `Broshura-Sherbimet-Digjitale.pdf` | PDF-ja e gatshme (10 faqe) |

## 1. Plotësoni të dhënat (para dërgimit)

Hapni **`brochure.config.js`** dhe plotësoni:

| Fusha | Ku shfaqet | Placeholder aktual |
|---|---|---|
| `agencyName` | Kopertina, fundi i çdo faqeje, kontakti | `[EMRI I AGJENCISË]` |
| `phone` | Kontakti (tel/WhatsApp) | `[TELEFONI / WHATSAPP]` |
| `email` | Kontakti + butoni “Kërkoni një ofertë” | `[EMAIL-I]` |
| `website` | Kopertina, kontakti, **kodi QR** | `[FAQJA E INTERNETIT]`, `[KODI QR]` |
| `instagram` | Kontakti | `[INSTAGRAM]` |
| `facebook` | Kontakti | `[FACEBOOK]` |
| `city` | Kontakti | `[QYTETI]` |
| `freeConsultation` | Teksti i butonit: `true` → “Kërkoni një konsultë falas”, `false` → “Kërkoni një ofertë” | `false` |
| `showPortfolio7ven` | `false` heq projektin Pasticeri 7ven dhe vendos koncept restoranti | `true` |

Çdo fushë bosh shfaqet me sfond portokalli dhe vijë me pika, që të mos harrohet.
Kodi QR krijohet automatikisht vetëm kur `website` është URL e plotë (`https://...`).

## 2. Shikimi në shfletues

Hapni `index.html` me dy klikime (Chrome, Edge, Firefox). Lart ka navigim 01–10 dhe butonin
“Shkarko PDF”. Në celular faqet zvogëlohen që të hyjnë në ekran.

## 3. Rigjenerimi i PDF-së

```bash
npm run brochure:pdf
# ose
node broshura-agjencia/scripts/build-pdf.mjs
```

Skripti përdor Chrome ose Edge të instaluar (ose `CHROME_PATH`) dhe kontrollon që PDF-ja ka 10 faqe.

**Pa terminal:** hapni `index.html` → Ctrl+P → *Ruaj si PDF* → Letra **A4**, **Portrait**,
Margjinat **Asnjë**, **Grafikat e sfondit: aktive**, Kokat dhe fundet: **jo**.

## 4. Zëvendësimi i fotove

Vendosni foton e re në `img/` me të njëjtin emër (p.sh. `img/sallon-interier.jpg`), ose ndryshoni
`src` te `index.html`. Fotot e salloneve, restoranteve dhe ushqimit janë foto stok nga Unsplash
(licencë falas) dhe shërbejnë si ilustrime. Pamjet `web-7ven-*.jpg` janë nga projekti real Pasticeri 7ven.

## 5. Sistemi i dizajnit

- **Ngjyrat:** bojë e zezë `#111317`, letër `#F5F3EE`, e bardhë, theks vermilion `#E4572E`
  (një ngjyrë theksi; e gjelbër/e verdhë vetëm për statuset në panel)
- **Shkronjat:** Inter Tight (tituj), Inter (tekst), Instrument Serif italic (fjalë theksi), nga Google Fonts
- **Ikonat:** një set i vetëm me vija (stil Lucide), te `index.html` si `<symbol>`
- **Faqja:** A4 210×297 mm, margjina 16 mm

## 6. Versioni në anglisht

Tekstet janë direkt në `index.html`, faqe për faqe. Për versionin anglisht, kopjoni
`index.html` si `index.en.html`, përktheni tekstet dhe ndryshoni `lang="sq"` në `lang="en"`
(stilet dhe skriptet ripërdoren pa ndryshim).

## Rregulla të përmbajtjes që janë respektuar

- Asnjë çmim, statistikë, klient, dëshmi apo vit eksperience i shpikur
- Paneli në faqen 5 dhe reklamat në faqen 6 janë shënuar si **ilustrime**
- Tarifa e agjencisë ≠ buxheti i reklamave (faqet 6 dhe 9)
- Tarifat njëherëshe ≠ tarifat e përsëritura (faqet 4 dhe 9)
- Asnjë premtim për funksionim 100%, siguri absolute ose rezultate të garantuara
