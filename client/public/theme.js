// Applique le thème (clair / sombre) AVANT l'affichage de la page : pas de flash blanc au chargement.
// Fichier séparé (et non script en ligne) pour respecter la politique de sécurité du contenu (CSP).
;(function () {
  var pref = 'system'
  try {
    pref = localStorage.getItem('theme') || 'system'
  } catch (e) {
    /* stockage indisponible (navigation privée) */
  }
  var dark = pref === 'dark' || (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
})()
