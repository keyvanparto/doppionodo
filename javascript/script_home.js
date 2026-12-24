  // Frecce della tastiera: le gestisce Bootstrap (opzione keyboard, attiva di default) solo quando
  // il carosello o uno dei suoi pulsanti ha il focus. Prima le frecce erano intercettate su tutta la pagina.

  // Chi ha chiesto al sistema di ridurre le animazioni non vede le foto scorrere da sole:
  // può comunque cambiarle con i pulsanti o le frecce. Bootstrap avvia lo scorrimento
  // all'evento load leggendo data-bs-ride, quindi basta toglierlo prima.
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    document.getElementById("carouselExampleFade").removeAttribute("data-bs-ride");
  }

  // Le foto della seconda e terza slide partono con loading="lazy" (non competono con la prima):
  // appena la pagina è caricata le scarichiamo, molto prima che il carosello ci arrivi.
  window.addEventListener("load", function() {
    document.querySelectorAll('#carouselExampleFade img[loading="lazy"]').forEach(function(img) {
      img.loading = "eager";
    });
  });

  // Sezione foto: un tocco sul tappeto lo ingrandisce; si chiude con la X, Esc o toccando fuori.
  // Senza JavaScript il link apre comunque la foto grande.
  (function() {
    var zoom = document.getElementById("galleria-zoom");
    if (!zoom || !zoom.showModal) return;
    var foto = document.createElement("img");
    document.querySelectorAll(".galleria-tappeti a").forEach(function(link) {
      link.addEventListener("click", function(e) {
        e.preventDefault();
        foto.src = link.href;
        foto.alt = link.querySelector("img").alt;
        zoom.appendChild(foto);
        zoom.showModal();
      });
    });
    zoom.addEventListener("click", function() { zoom.close(); });
  })();
