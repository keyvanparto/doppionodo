// Lo scorrimento verso le sezioni (#chi-siamo, #restauro, #dove_siamo...) è gestito dal CSS:
// html { scroll-padding-top } in style_navbar.css lascia lo spazio della navbar fissa,
// e Bootstrap rende lo scorrimento fluido (tranne per chi ha impostato "riduci animazioni").

// Evidenzia nel menu la voce attuale (pagina + sezione). "/index.html" e "/" sono la stessa pagina.
function activateCurrentLink() {
  var pagina = function(url) { return url.pathname.replace(/index\.html$/, "") + url.hash; };
  document.querySelectorAll("nav li a").forEach(function(link) {
    link.classList.toggle("active", pagina(link) === pagina(window.location));
  });
}

// I link alle sezioni non ricaricano la pagina: l'evidenziazione va aggiornata a ogni cambio
window.addEventListener('hashchange', activateCurrentLink);

window.addEventListener('load', function() {
  // Arrivando da un'altra pagina con un'ancora (es. /#lavaggio) riallinea la
  // sezione a pagina caricata, nel caso font e immagini abbiano spostato il contenuto
  var target = window.location.hash && document.getElementById(window.location.hash.substring(1));
  if (target) {
    target.scrollIntoView();
  }

  activateCurrentLink();
});
