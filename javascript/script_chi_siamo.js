// Chi siamo: stesso movimento leggero della home e delle pagine dei servizi.
// Paragrafi, illustrazioni, pulsanti e footer compaiono salendo appena quando ci si arriva scorrendo.
// Titolo, prima frase e prima illustrazione compaiono all'apertura con un'animazione in style_chi_siamo.css.
// Con "riduci animazioni" (o senza IntersectionObserver) tutto resta fermo e visibile.
(function() {
  if (!("IntersectionObserver" in window)) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // Si anima l'immagine e non la <figure> che la contiene: durante la dissolvenza di un contenitore
  // mix-blend-mode non raggiunge più lo sfondo, e intorno al disegno si vedrebbe un rettangolo bianco.
  var parti = document.querySelectorAll(".storia > p:not(.apertura), .ill ~ .ill .illustrazione, .storia-link, .fn-alto > div");
  var osservatore = new IntersectionObserver(function(voci) {
    voci.forEach(function(v) {
      if (v.isIntersecting) {
        v.target.classList.add("visibile");
        osservatore.unobserve(v.target);
      }
    });
  }, { rootMargin: "0px 0px 15% 0px" }); // parte poco prima che l'elemento entri nello schermo
  parti.forEach(function(p) {
    // sul telefono il primo paragrafo fa parte della prima schermata: ci pensa già il CSS
    if (getComputedStyle(p).animationName !== "none") return;
    // le colonne del footer arrivano a pochi istanti l'una dall'altra
    if (p.matches(".fn-alto > div")) {
      var posizione = Array.prototype.indexOf.call(p.parentElement.children, p);
      p.style.transitionDelay = posizione * 90 + "ms";
    }
    p.classList.add("rivela");
    osservatore.observe(p);
  });
})();
