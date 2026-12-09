// Whitelist form: client validation plus honest submit status.
// A spot counts as saved only after an endpoint answers OK.
// Any failure shows a plain not-connected message. No fake success.
(function () {
  var form = document.getElementById("wl-form");
  if (!form) return;
  var status = document.getElementById("wl-status");
  var btn = document.getElementById("wl-submit");

  function fieldState(id, ok) {
    var wrap = document.getElementById(id);
    if (wrap) wrap.classList.toggle("invalid", !ok);
    return ok;
  }

  function validUsername(v) {
    return /^@?[A-Za-z0-9_]{1,15}$/.test(v.trim());
  }
  function validCommentLink(v) {
    v = v.trim();
    return /^https?:\/\/(www\.)?(x\.com|twitter\.com)\/[^\/]+\/status\/\d+/.test(v);
  }
  function validWallet(v) {
    return /^0x[a-fA-F0-9]{40}$/.test(v.trim());
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    status.className = "status";
    status.textContent = "";
    var user = document.getElementById("wl-username").value;
    var link = document.getElementById("wl-comment").value;
    var wallet = document.getElementById("wl-wallet").value;
    var ok = true;
    ok = fieldState("f-username", validUsername(user)) && ok;
    ok = fieldState("f-comment", validCommentLink(link)) && ok;
    ok = fieldState("f-wallet", validWallet(wallet)) && ok;
    if (!ok) {
      status.className = "status bad";
      status.textContent = "Check highlighted fields and try again.";
      return;
    }
    btn.disabled = true;
    btn.textContent = "Saving...";
    fetch(CONFIG.WL_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({
        x_username: user.trim(),
        comment_link: link.trim(),
        wallet: wallet.trim(),
        _subject: "2048 LIFE whitelist signup"
      })
    }).then(function (res) {
      if (!res.ok) throw new Error("bad status");
      return res.json().catch(function () { return {}; });
    }).then(function () {
      status.className = "status ok";
      status.textContent = "Spot saved. Watch " + CONFIG.X_HANDLE + " on X for mint day news.";
      form.reset();
    }).catch(function () {
      status.className = "status bad";
      status.textContent = "Registration is not connected yet, so nothing was saved. Follow " + CONFIG.X_HANDLE + " on X and try again once signup opens.";
    }).finally(function () {
      btn.disabled = false;
      btn.textContent = "Save my spot";
    });
  });
})();
