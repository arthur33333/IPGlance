/* ===================================================
   CONFIGURATION — À MODIFIER AVANT LA MISE EN LIGNE
   Adresse e-mail qui reçoit les messages du formulaire /contact/.
   Tant qu'elle n'est pas remplacée, le formulaire affiche une erreur.
=================================================== */
const CONTACT_EMAIL = "YOUR_EMAIL@example.com";

/* ===================================================
   COMMUN À TOUTES LES PAGES : en-tête, menu mobile, progression
=================================================== */
(function () {
  var header = document.getElementById('site-header');
  var bar = document.getElementById('progress-bar');
  var burger = document.getElementById('hamburger-btn');
  var mobileNav = document.getElementById('mobile-nav');

  function onScroll() {
    if (header) header.classList.toggle('scrolled', window.scrollY > 20);
    if (bar) {
      var h = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.width = (h > 0 ? (window.scrollY / h) * 100 : 0) + '%';
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if (burger && mobileNav) {
    burger.addEventListener('click', function () {
      var open = mobileNav.classList.toggle('open');
      burger.classList.toggle('open', open);
      burger.setAttribute('aria-expanded', String(open));
    });
    mobileNav.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () {
        mobileNav.classList.remove('open');
        burger.classList.remove('open');
        burger.setAttribute('aria-expanded', 'false');
      });
    });
  }

  /* ---- Formulaire de contact (mailto) ---- */
  var form = document.getElementById('contact-form');
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var status = document.getElementById('form-status');
      function show(msg, cls) {
        status.textContent = msg;
        status.className = 'form-status visible ' + cls;
      }
      if (/YOUR_EMAIL|example\.com$/i.test(CONTACT_EMAIL)) {
        show('The contact form is not configured yet. Please try again later.', 'error');
        return;
      }
      var name = form.elements['name'].value.trim();
      var email = form.elements['email'].value.trim();
      var subject = form.elements['subject'].value;
      var message = form.elements['message'].value.trim();
      var body = 'Name: ' + name + '\nEmail: ' + email + '\nSubject: ' + subject + '\n\nMessage:\n' + message;
      window.location.href = 'mailto:' + CONTACT_EMAIL +
        '?subject=' + encodeURIComponent('[IPGlance Contact] ' + subject) +
        '&body=' + encodeURIComponent(body);
      show('Your email app should open with a pre-filled message. If nothing happens, write to us directly at ' + CONTACT_EMAIL + '.', 'ok');
    });
  }
})();
