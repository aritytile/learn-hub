/* Learnly – shared script. Link it at the end of <body> on every page.
   Each feature runs only if the elements it needs exist on that page. */
document.addEventListener("DOMContentLoaded", function () {
  /* 1. Footer year: <span data-year></span> */
  document.querySelectorAll("[data-year]").forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });

  /* 2. Navbar: shadow after scrolling + close mobile menu after a link click */
  var nav = document.querySelector(".site-nav");
  function onScroll() {
    if (nav) nav.classList.toggle("scrolled", window.scrollY > 10);
    if (backTop) backTop.classList.toggle("show", window.scrollY > 500);
  }

  var menu = document.getElementById("mainNav");
  if (menu && window.bootstrap) {
    menu.querySelectorAll(".nav-link").forEach(function (link) {
      link.addEventListener("click", function () {
        if (menu.classList.contains("show")) {
          bootstrap.Collapse.getOrCreateInstance(menu).hide();
        }
      });
    });
  }

  /* 3. Active nav link: by page name (multi-page) or by section (one page) */
  var links = document.querySelectorAll(".site-nav .nav-link");
  var page = location.pathname.split("/").pop() || "index.html";
  links.forEach(function (link) {
    var href = link.getAttribute("href") || "";
    if (href && !href.startsWith("#") && href.split("#")[0] === page) {
      link.classList.add("active");
    }
  });

  var sectionLinks = Array.from(links).filter(function (l) {
    return (l.getAttribute("href") || "").startsWith("#");
  });
  if (sectionLinks.length && "IntersectionObserver" in window) {
    var spy = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            sectionLinks.forEach(function (l) {
              l.classList.toggle(
                "active",
                l.getAttribute("href") === "#" + entry.target.id,
              );
            });
          }
        });
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    sectionLinks.forEach(function (l) {
      var target = document.querySelector(l.getAttribute("href"));
      if (target) spy.observe(target);
    });
  }

  /* 4. Back-to-top button (added automatically) */
  var backTop = document.createElement("button");
  backTop.className = "back-top";
  backTop.type = "button";
  backTop.setAttribute("aria-label", "Back to top");
  backTop.innerHTML = '<i class="bi bi-chevron-up"></i>';
  backTop.addEventListener("click", function () {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  document.body.appendChild(backTop);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* 5. Toast messages (container added automatically) */
  var toastBox = document.createElement("div");
  toastBox.className = "toast-container position-fixed bottom-0 start-0 p-3";
  document.body.appendChild(toastBox);

  function showToast(message) {
    if (!window.bootstrap) return;
    var el = document.createElement("div");
    el.className = "toast align-items-center toast-brand border-0";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    el.innerHTML =
      '<div class="d-flex"><div class="toast-body"></div>' +
      '<button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button></div>';
    el.querySelector(".toast-body").textContent = message;
    toastBox.appendChild(el);
    var toast = new bootstrap.Toast(el, { delay: 3500 });
    el.addEventListener("hidden.bs.toast", function () {
      el.remove();
    });
    toast.show();
  }
  window.showToast = showToast; // used by app.js

  /* 7. Course search + topic filter (home / courses pages) */
  var cards = Array.from(document.querySelectorAll(".course-card"));
  var grid = cards.length ? cards[0].parentElement.parentElement : null;
  var searchForm = document.querySelector(".search-box");
  var searchInput = searchForm ? searchForm.querySelector("input") : null;
  var currentTopic = "";

  var empty = document.createElement("p");
  empty.className = "text-navy-soft text-center py-4 d-none";
  empty.textContent =
    "No courses match your search. Try a different word or topic.";
  if (grid) grid.parentElement.appendChild(empty);

  function filterCourses() {
    var q = searchInput ? searchInput.value.trim().toLowerCase() : "";
    var shown = 0;
    cards.forEach(function (card) {
      var text = card.textContent.toLowerCase();
      var topic = card.querySelector(".badge").textContent.toLowerCase();
      var match =
        (!q || text.indexOf(q) !== -1) &&
        (!currentTopic || topic === currentTopic);
      card.parentElement.classList.toggle("d-none", !match);
      if (match) shown++;
    });
    empty.classList.toggle("d-none", shown !== 0);
  }

  if (searchForm && cards.length) {
    searchForm.addEventListener("submit", function (e) {
      e.preventDefault();
      currentTopic = "";
      filterCourses();
      document.getElementById("courses").scrollIntoView({ behavior: "smooth" });
    });
    searchInput.addEventListener("input", filterCourses);
  }

  document.querySelectorAll(".topic").forEach(function (t) {
    t.addEventListener("click", function (e) {
      if (!cards.length) return;
      e.preventDefault();
      var name = t.textContent.trim().toLowerCase();
      currentTopic = currentTopic === name ? "" : name; // click again to clear
      if (searchInput) searchInput.value = "";
      filterCourses();
      document.getElementById("courses").scrollIntoView({ behavior: "smooth" });
    });
  });

  /* Search word or topic sent from the home page: courses.html?q=... or ?topic=... */
  var params = new URLSearchParams(location.search);
  if (cards.length && (params.get("q") || params.get("topic"))) {
    currentTopic = (params.get("topic") || "").toLowerCase();
    if (searchInput) searchInput.value = params.get("q") || "";
    filterCourses();
  }

  /* 8. Newsletter / email forms: validate and confirm */
  document.querySelectorAll(".cta form").forEach(function (form) {
    form.noValidate = true;
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var input = form.querySelector('input[type="email"]');
      var ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value.trim());
      input.classList.toggle("is-invalid", !ok);
      if (!ok) {
        input.focus();
        showToast("Enter a valid email address, for example you@example.com.");
        return;
      }
      showToast("Subscribed. Your first lesson arrives this week.");
      form.reset();
    });
    form.querySelector("input").addEventListener("input", function (e) {
      e.target.classList.remove("is-invalid");
    });
  });

  /* 9. Play button on the hero player */
  var play = document.querySelector(".play-btn");
  if (play) {
    play.addEventListener("click", function () {
      showToast("Video previews are coming soon.");
    });
  }

  /* 10. Pricing and login buttons that use href="#": avoid jumping to the top */
  document.querySelectorAll('a[href="#"]').forEach(function (a) {
    a.addEventListener("click", function (e) {
      e.preventDefault();
    });
  });
});
