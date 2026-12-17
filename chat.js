/* Course advisor chat widget. Talks to /api/chat. */
(function () {
  var css = document.createElement("style");
  css.textContent =
    ".ai-btn{position:fixed;right:16px;bottom:80px;z-index:1040}" +
    ".ai-box{position:fixed;right:16px;bottom:130px;z-index:1040;width:min(340px,calc(100vw - 32px));background:#fff;color:#111;border:1px solid #ddd;border-radius:14px;box-shadow:0 8px 30px #0003;padding:12px}" +
    ".ai-log{height:min(300px,45vh);overflow-y:auto;font-size:.9rem}" +
    ".ai-log p{white-space:pre-wrap;padding:8px 10px;border-radius:10px;background:#f1f3f8}" +
    ".ai-log p.me{background:#e2e9ff;margin-left:40px}";
  document.head.appendChild(css);
  var wrap = document.createElement("div");
  wrap.innerHTML =
    '<div class="ai-box d-none" role="dialog" aria-label="Course advisor"><strong>Course advisor (AI)</strong>' +
    '<div class="ai-log my-2" aria-live="polite"></div><form class="d-flex gap-2">' +
    '<input class="form-control" maxlength="1000" aria-label="Your message" placeholder="What is your goal?">' +
    '<button class="btn btn-brand">Send</button></form></div>' +
    '<button type="button" class="btn btn-brand ai-btn">Help me choose</button>';
  document.body.appendChild(wrap);

  var box = wrap.querySelector(".ai-box"), log = wrap.querySelector(".ai-log"),
    form = wrap.querySelector("form"), input = form.querySelector("input"),
    send = form.querySelector("button"), history = [];

  function add(text, mine) {
    var p = document.createElement("p");
    p.textContent = text;
    if (mine) p.className = "me";
    log.appendChild(p);
    log.scrollTop = log.scrollHeight;
    return p;
  }
  add("Hi! Tell me what you want to learn and I'll suggest a course.");
  wrap.querySelector(".ai-btn").onclick = function () {
    box.classList.toggle("d-none");
    input.focus();
  };
  form.onsubmit = function (e) {
    e.preventDefault();
    var text = input.value.trim();
    if (!text || send.disabled) return;
    add(text, true);
    input.value = "";
    send.disabled = true;
    var wait = add("Thinking…");
    var messages = history.concat({ role: "user", content: text });
    fetch("/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ messages: messages }),
    })
      .then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      })
      .then(function (d) {
        wait.textContent = d.reply;
        history = messages.concat({ role: "assistant", content: d.reply.slice(0, 1000) });
      })
      .catch(function () {
        wait.textContent = "Sorry, I can't answer right now. Please try again.";
      })
      .then(function () {
        send.disabled = false;
        log.scrollTop = log.scrollHeight;
      });
  };
})();
