// يودّيهم للموقع ومعهم كود صاحبهم ووش خلّص
(function () {
  var q = new URLSearchParams(location.search);
  var to = new URLSearchParams({ w: document.currentScript.dataset.w });
  var code = q.get("r") || q.get("ref");
  if (code) to.set("r", code);
  if (code && q.get("t")) to.set("t", q.get("t"));
  location.replace("/?" + to);
})();
