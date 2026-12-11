// Lo scorrimento verso le sezioni (#chi-siamo, #restauro, #dove_siamo...) è gestito dal CSS:
// html { scroll-padding-top } in style_navbar.css lascia lo spazio della navbar fissa,
// e Bootstrap rende lo scorrimento fluido (tranne per chi ha impostato "riduci animazioni").

// Evidenzia nel menu il link della pagina attuale
function activateCurrentLink() {
  var currentPage = window.location.href;
  var links = document.querySelectorAll("li a");
  for (var i = 0; i < links.length; i++) {
    if (currentPage.endsWith(links[i].getAttribute("href"))) {
      links[i].classList.add("active");
    }
  }
}

window.addEventListener('load', function() {
  // Arrivando da un'altra pagina con un'ancora (es. index.html#lavaggio) riallinea la
  // sezione a pagina caricata, nel caso font e immagini abbiano spostato il contenuto
  var target = window.location.hash && document.getElementById(window.location.hash.substring(1));
  if (target) {
    target.scrollIntoView();
  }

  activateCurrentLink();
});
