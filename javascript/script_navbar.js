// Funzione per scrollare alla sezione target con offset
function scrollToTarget(targetId) {
  const targetElement = document.getElementById(targetId);

  if (targetElement) {
    // Calcola l'offset e scrolla alla sezione target
    const offsetPosition = targetElement.offsetTop - 90; // Adjust for navbar height
    window.scrollTo({
      top: offsetPosition,
      behavior: "smooth"
    });
  }
}
console.log("Current pagess pathname:", window.location.pathname);

// Controlla se l'URL attuale è home.html
if (window.location.pathname == '/doppionodo/index.html') {
  // Funzioni per gestire i click sui link
  console.log("entrato");

  document.getElementById('link-chi-siamo').addEventListener('click', function(event) {
    event.preventDefault();
    console.log("entrato");

    scrollToTarget('chi-siamo');
  });

  document.getElementById('link-chi-siamo-footer').addEventListener('click', function(event) {
    event.preventDefault();
    scrollToTarget('chi-siamo');
  });

  document.getElementById('link-servizi').addEventListener('click', function(event) {
    event.preventDefault();
    scrollToTarget('servizi');
  });

  document.getElementById('link-restauro').addEventListener('click', function(event) {
    event.preventDefault();
    scrollToTarget('restauro');
  });

  document.getElementById('link-lavaggio').addEventListener('click', function(event) {
    event.preventDefault();
    scrollToTarget('lavaggio');
  });

  
}

if (window.location.pathname == '/doppionodo/policy.html') {
  // Funzioni per gestire i click sui link
  document.getElementById('link-cookie').addEventListener('click', function(event) {
    event.preventDefault();
    scrollToTarget('cookie');
  });
}

// "Dove siamo" e "Contatti": se la sezione è in questa pagina scorre con l'offset
// della navbar, altrimenti (dalla policy) lascia aprire index.html#...
['dove_siamo', 'contatti'].forEach(function(targetId) {
  var link = document.getElementById(targetId === 'dove_siamo' ? 'link-dove-siamo' : 'link-contatti');
  link.addEventListener('click', function(event) {
    if (document.getElementById(targetId)) {
      event.preventDefault();
      scrollToTarget(targetId);
    }
  });
});

// Gestisce l'attivazione del link attuale nel menu
function activateCurrentLink() {
  var currentPage = window.location.href;
  console.log("Current page URL:", currentPage);

  var links = document.querySelectorAll("li a");
  for (var i = 0; i < links.length; i++) {
    if (currentPage.endsWith(links[i].getAttribute("href"))) {
      links[i].classList.add("active");
    }
  }
}

// Verifica l'hash al caricamento della pagina e scrolla con offset
window.addEventListener('load', function() {
  const hash = window.location.hash;
  if (hash) {
    const targetId = hash.substring(1); // Rimuovi il '#' per ottenere solo l'ID
    scrollToTarget(targetId);
  }

  // Rimuove la schermata di caricamento dopo il caricamento della pagina
  var loadingScreen = document.getElementById("loading-screen");
  if (loadingScreen) {
    loadingScreen.classList.add("fade-out");
    setTimeout(function() {
      loadingScreen.parentNode.removeChild(loadingScreen);
    }, 500);
  }

  // Attiva il link corrente nel menu
  activateCurrentLink();
});


