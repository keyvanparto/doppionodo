// Lo scorrimento verso le sezioni (#galleria, #restauro, #dove_siamo...) è gestito dal CSS:
// html { scroll-padding-top } in style_navbar.css lascia lo spazio della navbar fissa,
// e Bootstrap rende lo scorrimento fluido (tranne per chi ha impostato "riduci animazioni").

// Voce evidenziata nel menu.
// - Nelle altre pagine (Chi siamo, Restauro, Lavaggio) è la voce della pagina.
// - Nella home segue la sezione che si sta guardando mentre si scorre: Tappeti da "Articoli e
//   tappeti pregiati" a fine galleria, poi Restauro, Lavaggio, Chi siamo, Dove siamo. Contatti si
//   accende al posto di Dove siamo solo se si è arrivati lì con la voce Contatti.
(function() {
  var link = Array.prototype.slice.call(document.querySelectorAll("nav li a"));
  var percorso = function(url) { return url.pathname.replace(/index\.html$/, "").replace(/\.html$/, ""); };
  var qui = percorso(window.location);
  var home = qui === "/";

  function accendi(attiva) {
    link.forEach(function(a) { a.classList.toggle("active", a === attiva); });
  }

  if (!home) {
    accendi(link.filter(function(a) { return !a.hash && percorso(a) === qui; })[0] || null);
    return;
  }

  var voce = function(hash) { return link.filter(function(a) { return a.hash === hash && percorso(a) === "/"; })[0]; };
  // Restauro, Lavaggio e Chi siamo portano alla loro pagina, ma nella home la sezione le accende lo stesso
  var pagina = function(p) { return link.filter(function(a) { return !a.hash && percorso(a) === p; })[0]; };
  var sezioni = [
    ["tappeti", "#galleria"],
    ["restauro", "/restauro"],
    ["lavaggio", "/lavaggio"],
    ["chi-siamo", "/chi-siamo"],
    ["dove_siamo", "#dove_siamo"]
  ].map(function(s) { return { el: document.getElementById(s[0]), link: (s[1][0] === "#" ? voce(s[1]) : pagina(s[1])) || null }; })
   .filter(function(s) { return s.el; });
  var contatti = voce("#contatti");
  var daContatti = window.location.hash === "#contatti";

  function aggiorna() {
    // la sezione attuale è l'ultima il cui inizio è salito sopra un terzo dello schermo;
    // in fondo alla pagina vale l'ultima, anche se il suo inizio non arriva così in alto
    var soglia = window.innerHeight / 3;
    var attuale = null;
    sezioni.forEach(function(s) { if (s.el.getBoundingClientRect().top <= soglia) attuale = s; });
    var inFondo = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    if (inFondo && sezioni.length) attuale = sezioni[sezioni.length - 1];
    var attiva = attuale ? attuale.link : null;
    if (attuale && attuale.el.id === "dove_siamo" && daContatti && contatti) attiva = contatti;
    accendi(attiva);
  }

  link.forEach(function(a) {
    a.addEventListener("click", function() { daContatti = a === contatti; });
  });

  var inAttesa = false;
  window.addEventListener("scroll", function() {
    if (inAttesa) return;
    inAttesa = true;
    window.requestAnimationFrame(function() { inAttesa = false; aggiorna(); });
  }, { passive: true });
  window.addEventListener("resize", aggiorna);
  window.addEventListener("hashchange", function() { daContatti = window.location.hash === "#contatti"; aggiorna(); });
  aggiorna();
})();

window.addEventListener('load', function() {
  // Arrivando da un'altra pagina con un'ancora (es. /#lavaggio) riallinea la
  // sezione a pagina caricata, nel caso font e immagini abbiano spostato il contenuto
  var target = window.location.hash && document.getElementById(window.location.hash.substring(1));
  if (target) {
    target.scrollIntoView();
  }
});
