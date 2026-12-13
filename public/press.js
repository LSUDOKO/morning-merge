// Two small jobs: send the home form to the right page, and start the press when an edition is missing.
(() => {
  const form = document.querySelector('form[action="/go"]');
  if (form) {
    form.addEventListener("submit", (event) => {
      const value = form.repo.value.trim().replace(/^https?:\/\/(www\.)?github\.com\//i, "").replace(/\.git$/i, "");
      const [owner, repo] = value.split("/");
      if (owner && repo) {
        event.preventDefault();
        location.href = "/" + encodeURIComponent(owner) + "/" + encodeURIComponent(repo);
      }
    });
  }

  // Left and right arrows turn to the previous and next edition.
  document.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)) return;
    const link = event.key === "ArrowLeft" ? document.querySelector('a[rel="prev"]') : event.key === "ArrowRight" ? document.querySelector('a[rel="next"]') : null;
    if (link) location.href = link.href;
  });

  const room = document.querySelector("[data-print]");
  if (!room) return;
  const status = room.querySelector(".status");
  const steps = [
    "Collecting pull requests, issues and CI runs from GitHub",
    "The front page desk is choosing the lead story",
    "The bulletin desk is setting the classifieds and obituaries",
    "The weather desk is reading the CI results",
    "Checking every story against the facts",
    "Filing the edition in the archive",
  ];
  let step = 0;
  const timer = setInterval(() => {
    step = Math.min(step + 1, steps.length - 1);
    status.textContent = steps[step];
  }, 3200);

  fetch("/api/print", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ repo: room.dataset.print }) })
    .then(async (res) => ({ ok: res.ok, status: res.status, data: await res.json().catch(() => ({})) }))
    .then(({ ok, status: code, data }) => {
      clearInterval(timer);
      if (ok && data.url) return location.replace(data.url);
      room.classList.add("stopped");
      status.textContent = data.error || (code === 429 ? "Too many requests from this address. Wait a minute, then reload." : "The press jammed. Reload to try again.");
    })
    .catch(() => {
      clearInterval(timer);
      room.classList.add("stopped");
      status.textContent = "The press could not be reached. Check your connection, then reload.";
    });
})();
