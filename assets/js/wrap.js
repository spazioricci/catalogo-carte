/* Wrap dell'anno in home: una slide alla volta con avanzamento automatico, poi la
   sfilata delle carte nuove. Parte quando il riquadro entra nello schermo, si ferma
   quando esce o la scheda del browser è nascosta. Con "riduci movimento" parte in pausa.
   Nessuna richiesta di rete oltre alle miniature, caricate una alla volta, e alla musica,
   scaricata solo se l'utente la attiva. */
(function () {
  var root = document.querySelector(".w26");
  if (!root) return;

  var slides = [].slice.call(root.querySelectorAll(".w26-slide"));
  var bars = [].slice.call(root.querySelectorAll(".w26-progress span"));
  var cards = [].slice.call(root.querySelectorAll(".w26-card"));
  var pauseBtn = root.querySelector(".w26-pause");
  var capTitle = root.querySelector(".w26-cap-title");
  var capMeta = root.querySelector(".w26-cap-meta");
  var soundBtn = root.querySelector(".w26-sound");

  var SLIDE_MS = 5500; // durata di ogni slide
  var DEAL_MS = 2000;  // una carta ogni 2 secondi nella sfilata
  var PILE = 5;        // carte visibili sul mucchio
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var idx = 0, elapsed = 0, last = 0, raf = 0, dealt = -1;
  var userPaused = reduced, visible = false, started = false;
  var audio = null, soundOn = false; // la musica parte muta: niente download finché non si attiva

  root.classList.add("is-live");
  slides[0].classList.remove("is-active"); // l'ingresso parte quando il riquadro si vede

  function running() { return !userPaused && visible && !document.hidden; }
  function isParade() { return idx === slides.length - 1; }

  function go(n) {
    idx = (n + slides.length) % slides.length;
    elapsed = 0;
    slides.forEach(function (s, i) { s.classList.toggle("is-active", i === idx); });
    bars.forEach(function (b, i) { b.style.setProperty("--p", i < idx ? 1 : 0); });
    countUp(slides[idx]);
    if (isParade()) { resetPile(); deal(); }
  }

  // --- sfilata ---
  function loadImg(card) {
    if (!card || card.firstChild) return;
    var img = new Image();
    img.alt = "";
    img.decoding = "async";
    img.src = card.getAttribute("data-src");
    card.appendChild(img);
  }

  function resetPile() {
    dealt = -1;
    cards.forEach(function (c) { c.classList.remove("is-dealt", "is-gone"); });
  }

  function deal() {
    if (!cards.length) return;
    if (dealt + 1 >= cards.length) resetPile(); // finito il giro, si ricomincia
    dealt++;
    var c = cards[dealt];
    loadImg(c);
    loadImg(cards[dealt + 1]); // la prossima è già pronta quando arriva
    // inclinazione e scarto "a mano", diversi per ogni carta ma sempre uguali
    c.style.setProperty("--r", ((dealt * 37) % 17) - 8 + "deg");
    c.style.setProperty("--x", ((dealt * 53) % 21) - 10 + "px");
    c.style.setProperty("--y", ((dealt * 29) % 13) - 6 + "px");
    c.style.zIndex = dealt + 1;
    c.classList.remove("is-gone");
    c.classList.add("is-dealt");
    if (cards[dealt - PILE]) cards[dealt - PILE].classList.add("is-gone");
    capTitle.textContent = c.getAttribute("data-title");
    capMeta.textContent = c.getAttribute("data-meta");
  }

  // --- numeri che contano da zero ---
  function countUp(slide) {
    [].forEach.call(slide.querySelectorAll("[data-count]"), function (el) {
      var to = Number(el.getAttribute("data-count"));
      if (reduced) { el.textContent = to; return; }
      var t0 = performance.now();
      el.textContent = "0";
      (function step(now) {
        var k = Math.min(Math.max((now - t0 - 300) / 1100, 0), 1);
        el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(step);
      })(t0);
    });
  }

  // --- orologio ---
  function tick(now) {
    raf = 0;
    if (!running()) return;
    elapsed += last ? now - last : 0;
    last = now;
    if (isParade()) {
      if (elapsed >= DEAL_MS) { elapsed = 0; deal(); }
      bars[idx].style.setProperty("--p", (dealt + 1) / cards.length);
    } else {
      bars[idx].style.setProperty("--p", Math.min(elapsed / SLIDE_MS, 1));
      if (elapsed >= SLIDE_MS) go(idx + 1);
    }
    raf = requestAnimationFrame(tick);
  }

  function resume() {
    if (raf || !running()) return;
    last = 0;
    raf = requestAnimationFrame(tick);
  }

  function setPaused(p) {
    userPaused = p;
    pauseBtn.setAttribute("aria-pressed", String(p));
    pauseBtn.setAttribute("aria-label", root.getAttribute(p ? "data-l-play" : "data-l-pause"));
    resume();
  }

  // --- musica ---
  // Suona solo se attivata E il riquadro è visibile con la scheda in primo piano.
  function syncAudio() {
    if (!audio) return;
    if (soundOn && visible && !document.hidden) {
      var p = audio.play();
      if (p && p.catch) p.catch(function () { setSound(false); }); // il browser ha rifiutato
    } else {
      audio.pause();
    }
  }

  function setSound(on) {
    soundOn = on;
    if (on && !audio) {
      audio = new Audio(root.getAttribute("data-audio"));
      audio.loop = true;
      audio.volume = 0.5;
    }
    soundBtn.setAttribute("aria-pressed", String(on));
    soundBtn.setAttribute("aria-label", root.getAttribute(on ? "data-l-sound-off" : "data-l-sound-on"));
    syncAudio();
  }

  function onVisible(v) {
    visible = v;
    if (v && !started) { started = true; go(0); }
    resume();
    syncAudio();
  }

  // --- comandi ---
  root.querySelector(".w26-prev").addEventListener("click", function () { go(idx - 1); });
  root.querySelector(".w26-next").addEventListener("click", function () { go(idx + 1); });
  root.querySelector(".w26-restart").addEventListener("click", function () { go(0); });
  pauseBtn.addEventListener("click", function () { setPaused(!userPaused); });
  soundBtn.addEventListener("click", function () { setSound(!soundOn); });
  root.addEventListener("keydown", function (e) {
    if (e.target !== root) return;
    if (e.key === "ArrowRight") go(idx + 1);
    else if (e.key === "ArrowLeft") go(idx - 1);
    else if (e.key === " ") setPaused(!userPaused);
    else return;
    e.preventDefault();
  });
  document.addEventListener("visibilitychange", function () { resume(); syncAudio(); });

  if (reduced) setPaused(true);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      onVisible(entries[0].isIntersecting);
    }, { threshold: 0.35 }).observe(root);
  } else {
    onVisible(true);
  }
})();
