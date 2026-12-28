// Pagine dei servizi (restauro, lavaggio): stesso movimento leggero della home.
// Titoli, testi, riquadri, passaggi e foto compaiono salendo appena quando ci si arriva scorrendo.
// Con "riduci animazioni" (o senza IntersectionObserver) tutto resta fermo e visibile.
(function() {
  if (!("IntersectionObserver" in window)) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var parti = document.querySelectorAll(".servizio h2, .servizio-pulsanti, .prima-dopo > div, .servizio-foto, .servizio-riquadri > li, .servizio-colonna > p, .servizio-colonna > ul, .servizio-passi > li, .servizio-voci > li, .servizio-stima, .servizio-faq details, .servizio-altro, .fn-alto > div");
  var osservatore = new IntersectionObserver(function(voci) {
    voci.forEach(function(v) {
      if (v.isIntersecting) {
        v.target.classList.add("visibile");
        osservatore.unobserve(v.target);
      }
    });
  }, { rootMargin: "0px 0px 15% 0px" }); // parte poco prima che l'elemento entri nello schermo
  parti.forEach(function(p) {
    // gli elementi affiancati (riquadri, prima/dopo, colonne del footer) arrivano a pochi istanti l'uno dall'altro
    if (p.matches(".servizio-riquadri > li, .prima-dopo > div, .fn-alto > div")) {
      var posizione = Array.prototype.indexOf.call(p.parentElement.children, p);
      p.style.transitionDelay = (posizione % 3) * 90 + "ms";
    }
    p.classList.add("rivela");
    osservatore.observe(p);
  });
})();
