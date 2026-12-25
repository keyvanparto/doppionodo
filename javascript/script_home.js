  // Carosello: le foto scorrono da sole ogni 5 secondi, senza frecce. Il pulsantino in alto a destra
  // lo ferma e lo riavvia. Chi ha chiesto al sistema di ridurre le animazioni lo trova già fermo:
  // Bootstrap avvia lo scorrimento all'evento load leggendo data-bs-ride, quindi basta toglierlo prima.
  (function() {
    var carosello = document.getElementById("carouselExampleFade");
    var pausa = carosello.querySelector(".carosello-pausa");
    function segna(fermo) {
      pausa.setAttribute("aria-pressed", fermo ? "true" : "false");
      pausa.setAttribute("aria-label", fermo ? "Fai scorrere le foto" : "Ferma lo scorrimento delle foto");
    }
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      carosello.removeAttribute("data-bs-ride");
      segna(true);
    }
    pausa.addEventListener("click", function() {
      var c = bootstrap.Carousel.getOrCreateInstance(carosello);
      var fermo = pausa.getAttribute("aria-pressed") === "true";
      if (fermo) { c.cycle(); c.next(); } else { c.pause(); }
      segna(!fermo);
    });
  })();

  // Le foto della seconda e terza slide partono con loading="lazy" (non competono con la prima):
  // appena la pagina è caricata le scarichiamo, molto prima che il carosello ci arrivi.
  window.addEventListener("load", function() {
    document.querySelectorAll('#carouselExampleFade img[loading="lazy"]').forEach(function(img) {
      img.loading = "eager";
    });
  });

  // Sezione foto: un tocco sul tappeto lo ingrandisce. Da lì si passa al tappeto accanto con le
  // frecce sullo schermo, con le frecce della tastiera o facendo scorrere il dito; si chiude con
  // la X, Esc o toccando fuori dalla foto. Senza JavaScript il link apre comunque la foto grande.
  (function() {
    var zoom = document.getElementById("galleria-zoom");
    if (!zoom || !zoom.showModal) return;
    var link = Array.prototype.slice.call(document.querySelectorAll(".galleria-tappeti a"));
    var conta = zoom.querySelector(".galleria-conta");
    var foto = document.createElement("img");
    var attuale = 0;

    function mostra(i) {
      // la foto entra nella pagina solo alla prima apertura (prima sarebbe un'immagine vuota)
      if (!foto.parentNode) zoom.insertBefore(foto, conta);
      attuale = (i + link.length) % link.length;
      foto.src = link[attuale].href;
      foto.alt = link[attuale].querySelector("img").alt;
      conta.textContent = (attuale + 1) + " / " + link.length;
    }

    link.forEach(function(a, i) {
      a.addEventListener("click", function(e) {
        e.preventDefault();
        mostra(i);
        zoom.showModal();
      });
    });

    zoom.querySelector(".galleria-prec").addEventListener("click", function() { mostra(attuale - 1); });
    zoom.querySelector(".galleria-succ").addEventListener("click", function() { mostra(attuale + 1); });
    zoom.querySelector(".galleria-chiudi").addEventListener("click", function() { zoom.close(); });
    // un tocco fuori dalla foto (sullo sfondo scuro) chiude
    zoom.addEventListener("click", function(e) { if (e.target === zoom) zoom.close(); });

    zoom.addEventListener("keydown", function(e) {
      if (e.key === "ArrowLeft") { e.preventDefault(); mostra(attuale - 1); }
      if (e.key === "ArrowRight") { e.preventDefault(); mostra(attuale + 1); }
    });

    var inizioX = null;
    zoom.addEventListener("touchstart", function(e) { inizioX = e.touches[0].clientX; }, { passive: true });
    zoom.addEventListener("touchend", function(e) {
      if (inizioX === null) return;
      var dx = e.changedTouches[0].clientX - inizioX;
      inizioX = null;
      if (Math.abs(dx) > 50) mostra(dx < 0 ? attuale + 1 : attuale - 1);
    });
  })();

  // Movimento leggero: titoli, testi, gruppi di tappeti, foto e colonne compaiono salendo
  // appena quando ci si arriva scorrendo. Ogni gruppo della galleria compare tutto insieme.
  // Con "riduci animazioni" (o senza IntersectionObserver) tutto resta fermo e visibile.
  (function() {
    if (!("IntersectionObserver" in window)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var parti = document.querySelectorAll(".main h2, .main h3, .paragraph, .riquadro, .chi-siamo-corpo, .galleria-intro, .galleria-nota, .galleria-tappeti, .prima-dopo-home figure, .contatti-blocco, .foto-negozio, .fn-alto > div");
    var osservatore = new IntersectionObserver(function(voci) {
      voci.forEach(function(v) {
        if (v.isIntersecting) {
          v.target.classList.add("visibile");
          osservatore.unobserve(v.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    parti.forEach(function(p) {
      // le colonne affiancate (riquadri, prima/dopo, Dove siamo, footer) arrivano a pochi istanti l'una dall'altra
      if (p.matches(".riquadro, .prima-dopo-home figure, .contatti-blocco, .fn-alto > div")) {
        var posizione = Array.prototype.indexOf.call(p.parentElement.children, p);
        p.style.transitionDelay = (posizione % 5) * 90 + "ms";
      }
      p.classList.add("rivela");
      osservatore.observe(p);
    });
  })();
