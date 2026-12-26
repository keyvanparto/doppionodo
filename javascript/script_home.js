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

  // Dicono di noi: una recensione alla volta, con frecce, puntini, tastiera e dito.
  // Niente scorrimento automatico. Senza questo script le recensioni restano una sotto l'altra.
  (function() {
    var giostra = document.querySelector(".giostra");
    if (!giostra) return;
    var schede = giostra.querySelectorAll(".scheda");
    var puntini = giostra.querySelectorAll(".giostra-puntini button");
    var attuale = 0;

    function mostra(i) {
      attuale = (i + schede.length) % schede.length;
      // le schede nascoste sono "inert": il loro link non si raggiunge con Tab (nemmeno durante la dissolvenza)
      schede.forEach(function(s, n) { s.classList.toggle("corrente", n === attuale); s.inert = n !== attuale; });
      puntini.forEach(function(p, n) {
        if (n === attuale) p.setAttribute("aria-current", "true");
        else p.removeAttribute("aria-current");
      });
    }

    giostra.classList.add("attiva");
    giostra.querySelectorAll("[hidden]").forEach(function(e) { e.hidden = false; });
    mostra(0);

    giostra.querySelector(".giostra-prec").addEventListener("click", function() { mostra(attuale - 1); });
    giostra.querySelector(".giostra-succ").addEventListener("click", function() { mostra(attuale + 1); });
    puntini.forEach(function(p, n) { p.addEventListener("click", function() { mostra(n); }); });

    // frecce della tastiera, solo quando il fuoco è dentro le recensioni
    giostra.addEventListener("keydown", function(e) {
      if (e.key === "ArrowLeft") { e.preventDefault(); mostra(attuale - 1); }
      if (e.key === "ArrowRight") { e.preventDefault(); mostra(attuale + 1); }
    });

    var inizioX = null, inizioY = null;
    var area = giostra.querySelector(".giostra-schede");
    area.addEventListener("touchstart", function(e) {
      inizioX = e.touches[0].clientX; inizioY = e.touches[0].clientY;
    }, { passive: true });
    area.addEventListener("touchend", function(e) {
      if (inizioX === null) return;
      var dx = e.changedTouches[0].clientX - inizioX;
      var dy = e.changedTouches[0].clientY - inizioY;
      inizioX = null;
      // solo un gesto orizzontale: chi scorre la pagina in verticale non cambia recensione
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) mostra(dx < 0 ? attuale + 1 : attuale - 1);
    });
  })();

  // Movimento leggero: titoli, testi, gruppi di tappeti, foto e colonne compaiono salendo
  // appena quando ci si arriva scorrendo. Ogni gruppo della galleria compare tutto insieme.
  // Con "riduci animazioni" (o senza IntersectionObserver) tutto resta fermo e visibile.
  (function() {
    if (!("IntersectionObserver" in window)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var parti = document.querySelectorAll(".main h2, .main h3, .paragraph, .riquadro, .chi-siamo-corpo, .giostra, .galleria-intro, .galleria-nota, .galleria-tappeti, .prima-dopo-home figure, .contatti-blocco, .foto-negozio, .fn-alto > div");
    var osservatore = new IntersectionObserver(function(voci) {
      voci.forEach(function(v) {
        if (v.isIntersecting) {
          v.target.classList.add("visibile");
          osservatore.unobserve(v.target);
        }
      });
    }, { rootMargin: "0px 0px 15% 0px" }); // parte poco prima che la sezione entri nello schermo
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
