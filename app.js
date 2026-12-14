/* Learnly – accounts, enrollment, payments and student dashboard.
   DEMO ONLY: everything is saved in this browser (localStorage) and payments are simulated.
   Load after script.js on every page. */
document.addEventListener("DOMContentLoaded", function () {
  if (!window.bootstrap) return;

  /* ---------- helpers ---------- */
  var USERS = "learnly_users",
    SESSION = "learnly_session";
  var COUPONS = { LEARN10: 0.1, STUDENT15: 0.15 };
  var pending = null,
    checkout = null,
    dashTab = "courses";

  function $(id) {
    return document.getElementById(id);
  }
  function read(k, f) {
    try {
      var v = localStorage.getItem(k);
      return v ? JSON.parse(v) : f;
    } catch (e) {
      return f;
    }
  }
  function write(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch (e) {}
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      }[c];
    });
  }
  function money(n) {
    return "Birr " + n.toFixed(2);
  }
  function slug(s) {
    return s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  }
  function toast(m) {
    if (window.showToast) window.showToast(m);
  }
  function today() {
    return new Date().toLocaleDateString();
  }
  function first(name) {
    return name.split(" ")[0];
  }
  function initials(name) {
    return name
      .split(" ")
      .map(function (w) {
        return w[0];
      })
      .slice(0, 2)
      .join("")
      .toUpperCase();
  }

  function hash(pw, salt) {
    var s = salt + ":" + pw;
    if (window.crypto && crypto.subtle && window.TextEncoder) {
      return crypto.subtle
        .digest("SHA-256", new TextEncoder().encode(s))
        .then(function (b) {
          return Array.from(new Uint8Array(b))
            .map(function (x) {
              return ("0" + x.toString(16)).slice(-2);
            })
            .join("");
        });
    }
    return Promise.resolve(btoa(unescape(encodeURIComponent(s))));
  }

  function me() {
    var e = read(SESSION, null),
      u = read(USERS, {});
    return e && u[e] ? u[e] : null;
  }
  function getData() {
    var u = me();
    if (!u) return null;
    var d = read("learnly_data_" + u.email, {});
    return {
      enrollments: d.enrollments || [],
      payments: d.payments || [],
      wishlist: d.wishlist || [],
      plan: d.plan || null,
    };
  }
  function saveData(d) {
    var u = me();
    if (u) write("learnly_data_" + u.email, d);
  }
  function enrolled(d, id) {
    return d.enrollments.some(function (e) {
      return e.id === id;
    });
  }

  function openModal(id) {
    var open = document.querySelector(".modal.show");
    var target = bootstrap.Modal.getOrCreateInstance($(id));
    if (open && open.id !== id) {
      open.addEventListener("hidden.bs.modal", function once() {
        open.removeEventListener("hidden.bs.modal", once);
        target.show();
      });
      bootstrap.Modal.getInstance(open).hide();
    } else {
      target.show();
    }
  }
  function closeModal(id) {
    var m = bootstrap.Modal.getInstance($(id));
    if (m) m.hide();
  }

  function fld(id, label, type, attrs, msg) {
    return (
      '<div class="mb-3"><label for="' +
      id +
      '" class="form-label fw-semibold">' +
      label +
      "</label>" +
      '<input id="' +
      id +
      '" type="' +
      type +
      '" class="form-control" ' +
      (attrs || "") +
      ">" +
      '<div class="invalid-feedback">' +
      msg +
      "</div></div>"
    );
  }
  function check(id, ok) {
    $(id).classList.toggle("is-invalid", !ok);
    return ok;
  }
  function validEmail(v) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
  }
  function luhn(num) {
    var sum = 0,
      alt = false;
    for (var i = num.length - 1; i >= 0; i--) {
      var n = parseInt(num[i], 10);
      if (alt) {
        n *= 2;
        if (n > 9) n -= 9;
      }
      sum += n;
      alt = !alt;
    }
    return num.length >= 13 && sum % 10 === 0;
  }

  /* ---------- modals (injected so every page gets them) ---------- */
  function shell(id, title, size, body) {
    return (
      '<div class="modal fade" id="' +
      id +
      '" tabindex="-1" aria-labelledby="' +
      id +
      'T" aria-hidden="true">' +
      '<div class="modal-dialog modal-dialog-centered ' +
      size +
      '"><div class="modal-content">' +
      '<div class="modal-header"><h2 class="modal-title h5" id="' +
      id +
      'T">' +
      title +
      "</h2>" +
      '<button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>' +
      '<div class="modal-body">' +
      body +
      "</div></div></div></div>"
    );
  }

  var authBody =
    '<p id="authNote" class="alert alert-warning py-2 small d-none"></p>' +
    '<div class="btn-group w-100 mb-3" role="group" aria-label="Account options">' +
    '<button type="button" class="btn btn-outline-navy" data-tab="login">Log in</button>' +
    '<button type="button" class="btn btn-outline-navy" data-tab="signup">Create account</button></div>' +
    '<form id="loginForm" novalidate>' +
    fld(
      "lgEmail",
      "Email",
      "email",
      'autocomplete="email"',
      "Enter a valid email.",
    ) +
    fld(
      "lgPass",
      "Password",
      "password",
      'autocomplete="current-password"',
      "Enter your password.",
    ) +
    '<p id="lgErr" class="text-danger small d-none"></p>' +
    '<button class="btn btn-brand w-100" type="submit">Log in</button></form>' +
    '<form id="signupForm" class="d-none" novalidate>' +
    fld(
      "suName",
      "Full name",
      "text",
      'autocomplete="name"',
      "Enter your full name.",
    ) +
    fld(
      "suEmail",
      "Email",
      "email",
      'autocomplete="email"',
      "Enter a valid email.",
    ) +
    fld(
      "suPass",
      "Password",
      "password",
      'autocomplete="new-password"',
      "Use at least 6 characters.",
    ) +
    fld(
      "suPass2",
      "Confirm password",
      "password",
      'autocomplete="new-password"',
      "Passwords do not match.",
    ) +
    '<p id="suErr" class="text-danger small d-none"></p>' +
    '<button class="btn btn-brand w-100" type="submit">Create account</button></form>';

  var holder = document.createElement("div");
  holder.innerHTML =
    shell("authModal", "Your Learnly account", "", authBody) +
    shell(
      "checkoutModal",
      "Checkout",
      "modal-lg",
      '<div id="checkoutBody"></div>',
    ) +
    shell(
      "dashModal",
      "My learning",
      "modal-lg modal-dialog-scrollable",
      '<div id="dashBody"></div>',
    );
  while (holder.firstChild) document.body.appendChild(holder.firstChild);

  /* ---------- navbar account area ---------- */
  function renderAuthArea() {
    var area = $("authArea");
    if (!area) return;
    var u = me();
    if (!u) {
      area.innerHTML =
        '<button type="button" class="btn btn-outline-navy" data-auth="login">Log in</button>' +
        '<button type="button" class="btn btn-brand" data-auth="signup">Sign up</button>';
      return;
    }
    area.innerHTML =
      '<div class="dropdown"><button class="btn btn-outline-navy dropdown-toggle d-flex align-items-center gap-2" data-bs-toggle="dropdown" aria-expanded="false">' +
      '<span class="mini-avatar">' +
      esc(initials(u.name)) +
      "</span>" +
      esc(first(u.name)) +
      "</button>" +
      '<ul class="dropdown-menu dropdown-menu-end"><li><button class="dropdown-item" data-open="dash">My learning</button></li>' +
      '<li><hr class="dropdown-divider"></li><li><button class="dropdown-item" data-action="logout">Log out</button></li></ul></div>';
  }

  /* ---------- course cards: enrolled state + save (heart) ---------- */
  function courseFrom(card) {
    var title = card.querySelector("h3").textContent.trim();
    return {
      id: slug(title),
      title: title,
      price: parseFloat(
        card.querySelector(".price").textContent.replace(/[^0-9.]/g, ""),
      ),
      type: "course",
    };
  }
  function decorateCards() {
    var d = getData();
    document.querySelectorAll(".course-card").forEach(function (card) {
      var c = courseFrom(card),
        btn = card.querySelector(".btn-brand, .btn-outline-navy");
      var isIn = d && enrolled(d, c.id);
      if (btn) {
        btn.textContent = isIn ? "Continue learning" : "Enroll now";
        btn.classList.toggle("btn-brand", !isIn);
        btn.classList.toggle("btn-outline-navy", isIn);
      }
      var heart = card.querySelector(".wish-btn");
      if (!heart) {
        heart = document.createElement("button");
        heart.type = "button";
        heart.className = "wish-btn";
        heart.setAttribute("aria-label", "Save course");
        card.querySelector(".course-thumb").appendChild(heart);
      }
      var saved =
        d &&
        d.wishlist.some(function (w) {
          return w.id === c.id;
        });
      heart.setAttribute("aria-pressed", saved ? "true" : "false");
      heart.innerHTML =
        '<i class="bi bi-heart' + (saved ? "-fill" : "") + '"></i>';
    });
  }

  function refreshUI() {
    renderAuthArea();
    decorateCards();
    if ($("dashModal").classList.contains("show")) renderDash();
  }

  /* ---------- auth ---------- */
  function setTab(tab) {
    $("loginForm").classList.toggle("d-none", tab !== "login");
    $("signupForm").classList.toggle("d-none", tab !== "signup");
    document.querySelectorAll("#authModal [data-tab]").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-tab") === tab);
    });
  }
  function openAuth(tab, note) {
    setTab(tab);
    var n = $("authNote");
    n.textContent = note || "";
    n.classList.toggle("d-none", !note);
    openModal("authModal");
  }
  function loggedIn(msg) {
    write(SESSION, msg.email);
    refreshUI();
    toast(msg.text);
    if (pending) {
      var p = pending;
      pending = null;
      start(p);
    } else {
      closeModal("authModal");
    }
  }

  /* ---------- enrollment + checkout ---------- */
  function start(item) {
    var u = me();
    if (!u) {
      pending = item;
      openAuth(
        "signup",
        'Create a free account or log in to continue with "' +
          item.title +
          '".',
      );
      return;
    }
    var d = getData();
    if (item.type === "plan") {
      if (d.plan) {
        toast("You are already a Pro member.");
        return;
      }
    } else {
      if (enrolled(d, item.id)) {
        openModal("dashModal");
        return;
      }
      if (d.plan) {
        d.enrollments.push({
          id: item.id,
          title: item.title,
          progress: 0,
          date: today(),
        });
        saveData(d);
        refreshUI();
        toast('Enrolled in "' + item.title + '" with your Pro plan.');
        return;
      }
    }
    checkout = { item: item, rate: 0, code: "" };
    renderCheckout();
    openModal("checkoutModal");
  }
  function total() {
    return Math.round(checkout.item.price * (1 - checkout.rate) * 100) / 100;
  }

  function renderCheckout() {
    var u = me(),
      it = checkout.item;
    $("checkoutBody").innerHTML =
      '<form id="coForm" novalidate><div class="row g-4"><div class="col-md-7">' +
      fld(
        "coName",
        "Student full name",
        "text",
        'autocomplete="name" value="' + esc(u.name) + '"',
        "Enter the student name.",
      ) +
      fld(
        "coEmail",
        "Email for the receipt",
        "email",
        'autocomplete="email" value="' + esc(u.email) + '"',
        "Enter a valid email.",
      ) +
      '<p class="fw-semibold mb-2">Payment method</p>' +
      '<div class="d-flex gap-4 mb-3">' +
      '<div class="form-check"><input class="form-check-input" type="radio" name="method" id="mCard" value="card" checked><label class="form-check-label" for="mCard">Card</label></div>' +
      '<div class="form-check"><input class="form-check-input" type="radio" name="method" id="mMobile" value="mobile"><label class="form-check-label" for="mMobile">Mobile money</label></div></div>' +
      '<div id="cardPane">' +
      fld(
        "cardNum",
        "Card number",
        "text",
        'inputmode="numeric" placeholder="4242 4242 4242 4242" autocomplete="cc-number" maxlength="19"',
        "Enter a valid card number.",
      ) +
      '<div class="row"><div class="col-6">' +
      fld(
        "cardExp",
        "Expiry (MM/YY)",
        "text",
        'inputmode="numeric" placeholder="08/29" maxlength="5" autocomplete="cc-exp"',
        "Enter a future date.",
      ) +
      '</div><div class="col-6">' +
      fld(
        "cardCvc",
        "Security code",
        "text",
        'inputmode="numeric" placeholder="123" maxlength="4" autocomplete="cc-csc"',
        "3 or 4 digits.",
      ) +
      "</div></div></div>" +
      '<div id="mobilePane" class="d-none">' +
      fld(
        "momoNum",
        "Mobile money number",
        "tel",
        'placeholder="0911 000 000"',
        "Enter a valid phone number.",
      ) +
      "</div>" +
      '<p class="small text-navy-soft mb-0">Demo checkout: use test card 4242 4242 4242 4242, any future date and any 3 digits. No real money is charged.</p>' +
      '</div><div class="col-md-5"><div class="summary">' +
      '<h3 class="h6">Order summary</h3><div class="d-flex justify-content-between gap-2"><span>' +
      esc(it.title) +
      "</span><span>" +
      money(it.price) +
      "</span></div>" +
      '<div id="coDisc"></div><hr><div class="d-flex justify-content-between fw-bold"><span>Total</span><span id="coTotal"></span></div></div>' +
      '<div class="input-group mt-3"><input id="coCoupon" class="form-control" placeholder="Coupon code" aria-label="Coupon code">' +
      '<button type="button" class="btn btn-outline-navy" id="coApply">Apply</button></div><div id="coMsg" class="small mt-1" aria-live="polite"></div>' +
      '<button type="submit" class="btn btn-brand w-100 mt-3" id="coPay"></button></div></div></form>';
    updateSummary();
  }
  function updateSummary() {
    var it = checkout.item;
    $("coTotal").textContent = money(total());
    $("coPay").textContent = "Pay " + money(total());
    $("coDisc").innerHTML = checkout.rate
      ? '<div class="d-flex justify-content-between text-success"><span>Coupon ' +
        esc(checkout.code) +
        "</span><span>-" +
        money(it.price * checkout.rate) +
        "</span></div>"
      : "";
  }

  function pay() {
    var method = document.querySelector('input[name="method"]:checked').value;
    var ok = check("coName", $("coName").value.trim().length >= 2);
    ok = check("coEmail", validEmail($("coEmail").value)) && ok;
    if (method === "card") {
      var num = $("cardNum").value.replace(/\s/g, "");
      ok = check("cardNum", /^\d+$/.test(num) && luhn(num)) && ok;
      var m = /^(\d{2})\/(\d{2})$/.exec($("cardExp").value),
        expOk = false;
      if (m) {
        var mo = +m[1],
          yr = 2000 + +m[2],
          now = new Date();
        expOk =
          mo >= 1 &&
          mo <= 12 &&
          (yr > now.getFullYear() ||
            (yr === now.getFullYear() && mo >= now.getMonth() + 1));
      }
      ok = check("cardExp", expOk) && ok;
      ok = check("cardCvc", /^\d{3,4}$/.test($("cardCvc").value)) && ok;
    } else {
      var digits = $("momoNum").value.replace(/\D/g, "");
      ok = check("momoNum", digits.length >= 9 && digits.length <= 15) && ok;
    }
    if (!ok) {
      var bad = $("coForm").querySelector(".is-invalid");
      if (bad) bad.focus();
      return;
    }

    var btn = $("coPay");
    btn.disabled = true;
    btn.innerHTML =
      '<span class="spinner-border spinner-border-sm me-2"></span>Processing payment';
    setTimeout(function () {
      complete($("coName").value.trim(), method);
    }, 1600);
  }

  function complete(name, method) {
    var d = getData(),
      it = checkout.item,
      amount = total();
    var pay = {
      ref: "LRN-" + Date.now().toString(36).toUpperCase(),
      title: it.title,
      amount: amount,
      method: method === "card" ? "Card" : "Mobile money",
      name: name,
      date: today(),
    };
    if (it.type === "plan") d.plan = { name: "Pro", since: today() };
    else
      d.enrollments.push({
        id: it.id,
        title: it.title,
        progress: 0,
        date: today(),
        student: name,
      });
    d.payments.unshift(pay);
    saveData(d);
    refreshUI();
    $("checkoutBody").innerHTML =
      '<div class="text-center py-3"><i class="bi bi-check-circle-fill receipt-icon"></i>' +
      '<h3 class="h4 mt-2">Payment successful</h3>' +
      '<p class="text-navy-soft">Thank you, ' +
      esc(first(name)) +
      ". " +
      (it.type === "plan"
        ? "Your Pro plan is active."
        : "You are enrolled and can start learning now.") +
      "</p>" +
      '<div class="summary text-start mx-auto receipt"><div class="d-flex justify-content-between"><span>Receipt</span><strong>' +
      esc(pay.ref) +
      "</strong></div>" +
      '<div class="d-flex justify-content-between"><span>Item</span><span>' +
      esc(pay.title) +
      "</span></div>" +
      '<div class="d-flex justify-content-between"><span>Student</span><span>' +
      esc(pay.name) +
      "</span></div>" +
      '<div class="d-flex justify-content-between"><span>Method</span><span>' +
      pay.method +
      "</span></div>" +
      '<div class="d-flex justify-content-between"><span>Date</span><span>' +
      pay.date +
      "</span></div>" +
      '<hr><div class="d-flex justify-content-between fw-bold"><span>Paid</span><span>' +
      money(pay.amount) +
      "</span></div></div>" +
      '<div class="d-flex gap-2 justify-content-center mt-4"><button class="btn btn-brand" data-open="dash">Go to my learning</button>' +
      '<button class="btn btn-outline-navy" data-bs-dismiss="modal">Close</button></div></div>';
    toast("Payment received. Receipt " + pay.ref + ".");
  }

  /* ---------- dashboard ---------- */
  function renderDash() {
    var u = me(),
      d = getData();
    if (!u) return;
    var tabs = [
      ["courses", "My courses (" + d.enrollments.length + ")"],
      ["payments", "Payments"],
      ["saved", "Saved (" + d.wishlist.length + ")"],
    ];
    var h =
      '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3"><div><h3 class="h5 mb-0">Hi, ' +
      esc(first(u.name)) +
      '</h3><small class="text-navy-soft">' +
      esc(u.email) +
      "</small></div>" +
      (d.plan
        ? '<span class="badge badge-brand">Pro member since ' +
          esc(d.plan.since) +
          "</span>"
        : '<button class="btn btn-brand btn-sm" data-plan="pro">Upgrade to Pro</button>') +
      "</div>" +
      '<div class="btn-group mb-3 flex-wrap">' +
      tabs
        .map(function (t) {
          return (
            '<button class="btn btn-outline-navy' +
            (dashTab === t[0] ? " active" : "") +
            '" data-dtab="' +
            t[0] +
            '">' +
            t[1] +
            "</button>"
          );
        })
        .join("") +
      "</div>";

    if (dashTab === "courses") {
      h += d.enrollments.length
        ? d.enrollments
            .map(function (e) {
              return (
                '<div class="dash-item"><div class="d-flex justify-content-between align-items-start gap-2"><div><h4 class="h6 mb-0">' +
                esc(e.title) +
                '</h4><small class="text-navy-soft">Enrolled ' +
                esc(e.date) +
                (e.student ? " · " + esc(e.student) : "") +
                "</small></div>" +
                (e.progress >= 100
                  ? '<span class="badge badge-soft">Completed</span>'
                  : '<button class="btn btn-brand btn-sm" data-act="continue" data-id="' +
                    e.id +
                    '">Continue lesson</button>') +
                '</div><div class="progress mt-2" role="progressbar" aria-valuenow="' +
                e.progress +
                '" aria-valuemin="0" aria-valuemax="100"><div class="progress-bar" style="width:' +
                e.progress +
                '%"></div></div>' +
                '<small class="text-navy-soft">' +
                e.progress +
                "% complete</small></div>"
              );
            })
            .join("")
        : '<p class="text-navy-soft">You have not enrolled in a course yet.</p><button class="btn btn-brand" data-act="browse">Browse courses</button>';
    } else if (dashTab === "payments") {
      h += d.payments.length
        ? '<div class="table-responsive"><table class="table align-middle"><thead><tr><th>Receipt</th><th>Item</th><th>Method</th><th>Date</th><th class="text-end">Amount</th></tr></thead><tbody>' +
          d.payments
            .map(function (p) {
              return (
                "<tr><td>" +
                esc(p.ref) +
                "</td><td>" +
                esc(p.title) +
                "</td><td>" +
                p.method +
                "</td><td>" +
                esc(p.date) +
                '</td><td class="text-end">' +
                money(p.amount) +
                "</td></tr>"
              );
            })
            .join("") +
          "</tbody></table></div>"
        : '<p class="text-navy-soft">No payments yet.</p>';
    } else {
      h += d.wishlist.length
        ? d.wishlist
            .map(function (w) {
              return (
                '<div class="dash-item d-flex justify-content-between align-items-center gap-2"><div><h4 class="h6 mb-0">' +
                esc(w.title) +
                '</h4><small class="text-navy-soft">' +
                money(w.price) +
                "</small></div>" +
                '<div class="d-flex gap-2"><button class="btn btn-brand btn-sm" data-act="enroll-saved" data-id="' +
                w.id +
                '">Enroll</button>' +
                '<button class="btn btn-outline-navy btn-sm" data-act="unsave" data-id="' +
                w.id +
                '">Remove</button></div></div>'
              );
            })
            .join("")
        : '<p class="text-navy-soft">Tap the heart on a course to save it for later.</p>';
    }
    $("dashBody").innerHTML = h;
  }

  /* ---------- events ---------- */
  $("dashModal").addEventListener("show.bs.modal", renderDash);

  document.addEventListener("click", function (e) {
    var t = e.target.closest("button, a");
    if (!t) return;

    if (t.matches("[data-tab]")) {
      setTab(t.getAttribute("data-tab"));
      return;
    }
    if (t.matches("[data-auth]")) {
      e.preventDefault();
      openAuth(t.getAttribute("data-auth"));
      return;
    }
    if (t.matches('[data-open="dash"]')) {
      e.preventDefault();
      dashTab = "courses";
      openModal("dashModal");
      return;
    }
    if (t.matches('[data-action="logout"]')) {
      localStorage.removeItem(SESSION);
      refreshUI();
      toast("You are logged out.");
      return;
    }
    if (t.matches('[data-plan="pro"]')) {
      e.preventDefault();
      start({
        id: "plan-pro",
        title: "Learnly Pro (1 month)",
        price: 19,
        type: "plan",
      });
      return;
    }
    if (t.matches("[data-dtab]")) {
      dashTab = t.getAttribute("data-dtab");
      renderDash();
      return;
    }

    if (t.matches(".course-card .btn-brand, .course-card .btn-outline-navy")) {
      e.preventDefault();
      start(courseFrom(t.closest(".course-card")));
      return;
    }
    if (t.matches(".wish-btn")) {
      var c = courseFrom(t.closest(".course-card")),
        d = getData();
      if (!d) {
        openAuth("login", "Log in to save courses.");
        return;
      }
      var i = d.wishlist.findIndex(function (w) {
        return w.id === c.id;
      });
      if (i >= 0) {
        d.wishlist.splice(i, 1);
        toast("Removed from saved courses.");
      } else {
        d.wishlist.push({ id: c.id, title: c.title, price: c.price });
        toast('Saved "' + c.title + '".');
      }
      saveData(d);
      refreshUI();
      return;
    }
    if (t.id === "coApply") {
      var code = $("coCoupon").value.trim().toUpperCase(),
        msg = $("coMsg");
      if (COUPONS[code]) {
        checkout.rate = COUPONS[code];
        checkout.code = code;
        msg.className = "small mt-1 text-success";
        msg.textContent = "Coupon applied.";
      } else {
        checkout.rate = 0;
        checkout.code = "";
        msg.className = "small mt-1 text-danger";
        msg.textContent = "This coupon code is not valid.";
      }
      updateSummary();
      return;
    }

    var act = t.getAttribute("data-act"),
      id = t.getAttribute("data-id");
    if (act === "browse") {
      closeModal("dashModal");
      if ($("courses")) $("courses").scrollIntoView({ behavior: "smooth" });
      else location.href = "index.html#courses";
    } else if (act) {
      var dd = getData();
      if (act === "continue") {
        dd.enrollments.forEach(function (en) {
          if (en.id === id) en.progress = Math.min(100, en.progress + 20);
        });
        saveData(dd);
        renderDash();
        toast("Lesson complete. Keep going!");
      } else if (act === "unsave") {
        dd.wishlist = dd.wishlist.filter(function (w) {
          return w.id !== id;
        });
        saveData(dd);
        refreshUI();
      } else if (act === "enroll-saved") {
        var w = dd.wishlist.filter(function (x) {
          return x.id === id;
        })[0];
        if (w)
          start({ id: w.id, title: w.title, price: w.price, type: "course" });
      }
    }
  });

  document.addEventListener("change", function (e) {
    if (e.target.name === "method") {
      $("cardPane").classList.toggle("d-none", e.target.value !== "card");
      $("mobilePane").classList.toggle("d-none", e.target.value !== "mobile");
    }
  });

  document.addEventListener("input", function (e) {
    var el = e.target;
    if (el.classList.contains("is-invalid")) el.classList.remove("is-invalid");
    if (el.id === "cardNum")
      el.value = el.value
        .replace(/\D/g, "")
        .slice(0, 16)
        .replace(/(.{4})/g, "$1 ")
        .trim();
    if (el.id === "cardExp") {
      var v = el.value.replace(/\D/g, "").slice(0, 4);
      el.value = v.length > 2 ? v.slice(0, 2) + "/" + v.slice(2) : v;
    }
    if (el.id === "cardCvc") el.value = el.value.replace(/\D/g, "").slice(0, 4);
  });

  document.addEventListener("submit", function (e) {
    var f = e.target;
    if (f.id === "coForm") {
      e.preventDefault();
      pay();
    }

    if (f.id === "loginForm") {
      e.preventDefault();
      var em = $("lgEmail").value.trim().toLowerCase(),
        pw = $("lgPass").value,
        err = $("lgErr");
      var ok = check("lgEmail", validEmail(em));
      ok = check("lgPass", pw.length > 0) && ok;
      if (!ok) return;
      var user = read(USERS, {})[em];
      hash(pw, em).then(function (h) {
        if (!user || user.pass !== h) {
          err.textContent = "Email or password is incorrect.";
          err.classList.remove("d-none");
          return;
        }
        err.classList.add("d-none");
        f.reset();
        loggedIn({
          email: em,
          text: "Welcome back, " + first(user.name) + ".",
        });
      });
    }

    if (f.id === "signupForm") {
      e.preventDefault();
      var name = $("suName").value.trim(),
        mail = $("suEmail").value.trim().toLowerCase(),
        p1 = $("suPass").value,
        p2 = $("suPass2").value,
        er = $("suErr");
      var good = check("suName", name.length >= 2);
      good = check("suEmail", validEmail(mail)) && good;
      good = check("suPass", p1.length >= 6) && good;
      good = check("suPass2", p1 === p2 && p2.length > 0) && good;
      if (!good) return;
      var users = read(USERS, {});
      if (users[mail]) {
        er.textContent =
          "An account with this email already exists. Log in instead.";
        er.classList.remove("d-none");
        return;
      }
      hash(p1, mail).then(function (h) {
        users[mail] = { name: name, email: mail, pass: h, created: today() };
        write(USERS, users);
        er.classList.add("d-none");
        f.reset();
        loggedIn({
          email: mail,
          text: "Account created. Welcome, " + first(name) + "!",
        });
      });
    }
  });

  refreshUI();
});
