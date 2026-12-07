/**
 * ─────────────────────────────────────────────────────────────
 *  TË DHËNAT E AGJENCISË — plotësojini këtu, një herë.
 *  Çdo fushë bosh ("") shfaqet në broshurë si placeholder i dukshëm,
 *  p.sh. [EMRI I AGJENCISË], që të mos harrohet para dërgimit.
 *  Pas ndryshimit: rifreskoni faqen dhe rigjeneroni PDF-në (shih README.md).
 * ─────────────────────────────────────────────────────────────
 */
window.BROCHURE_CONFIG = {
  agencyName: "",        // p.sh. "Studio Nord"
  tagline: "",           // opsionale, p.sh. "Agjenci digjitale"
  phone: "",             // p.sh. "+355 6X XXX XXXX" (përdoret edhe për WhatsApp)
  email: "",             // p.sh. "info@agjencia.al"
  website: "",           // URL e plotë, p.sh. "https://agjencia.al" — gjeneron kodin QR
  instagram: "",         // p.sh. "@agjencia"
  facebook: "",          // p.sh. "facebook.com/agjencia"
  city: "",              // p.sh. "Durrës, Shqipëri"

  /**
   * true  → butoni thotë "Kërkoni një konsultë falas"
   * false → butoni thotë "Kërkoni një ofertë"
   * Vendoseni true VETËM nëse konsulta është vërtet falas.
   */
  freeConsultation: false,

  /** Pasticeri 7ven shfaqet si projekt real te faqja 3. Vendoseni false nëse s'keni leje. */
  showPortfolio7ven: true,
};
