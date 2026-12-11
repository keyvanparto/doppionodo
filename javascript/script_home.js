  // Frecce della tastiera: le gestisce Bootstrap (opzione keyboard, attiva di default) solo quando
  // il carosello o uno dei suoi pulsanti ha il focus. Prima le frecce erano intercettate su tutta la pagina.

  // Chi ha chiesto al sistema di ridurre le animazioni non vede le foto scorrere da sole:
  // può comunque cambiarle con i pulsanti o le frecce. Bootstrap avvia lo scorrimento
  // all'evento load leggendo data-bs-ride, quindi basta toglierlo prima.
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    document.getElementById("carouselExampleFade").removeAttribute("data-bs-ride");
  }

  // Il testo della prima slide compare mezzo secondo dopo che la prima foto è pronta
  // (prima si aspettava l'evento load, cioè tutte le immagini della pagina).
  function quandoPrimaFotoPronta(callback) {
    var img = document.querySelector("#carouselExampleFade .carousel-item.first img");
    if (!img || img.complete) return callback();
    img.addEventListener("load", callback);
    img.addEventListener("error", callback);
  }

  // Le foto della seconda e terza slide partono con loading="lazy" (non competono con la prima):
  // appena la pagina è caricata le scarichiamo, molto prima che il carosello ci arrivi.
  window.addEventListener("load", function() {
    document.querySelectorAll('#carouselExampleFade img[loading="lazy"]').forEach(function(img) {
      img.loading = "eager";
    });
  });

  quandoPrimaFotoPronta(function() {
    setTimeout(function () {
  
      var text1 = document.getElementById("text1");
      var text2 = document.getElementById("text2");
      var text3 = document.getElementById("text3");
      var text4 = document.getElementById("text4");
      var carousel = document.getElementById("carouselExampleFade");
  
      function fadeText1() {
        text1.style.opacity = 0;
        text2.style.opacity = 0;
        text3.style.opacity = 0;    
        text4.style.opacity = 0;
  
        text1.style.transition = "opacity 1.5s";
        text1.style.opacity = 1;
      }
  
      function fadeText2() {
        text1.style.opacity = 0;
        text2.style.opacity = 0;
        text3.style.opacity = 0;    
        text4.style.opacity = 0;
  
        text2.style.transition = "opacity 1.5s";
        text2.style.opacity = 1;
      }
  
      function fadeText3And4() {
        text1.style.opacity = 0;
        text2.style.opacity = 0;
        text3.style.opacity = 0;    
        text4.style.opacity = 0;
  
        text3.style.transition = "opacity 1.5s";
        text3.style.opacity = 1;
  
        setTimeout(function () {
          text4.style.transition = "opacity 1.5s";
          text4.style.opacity = 1;
        }, 1500);
      }
  
      carousel.addEventListener("slid.bs.carousel", function () {
        if (carousel.querySelector(".active").classList.contains("first")) {
          fadeText1();
        }
        else if (carousel.querySelector(".active").classList.contains("second")) {
          fadeText2();
        }
        else if (carousel.querySelector(".active").classList.contains("third")) {
          fadeText3And4();
        }
      });
      fadeText1();
  
    }, 500);
  });