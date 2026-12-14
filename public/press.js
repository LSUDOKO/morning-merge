// Two small jobs: send the home form to the right page, and start the press when an edition is missing.
(() => {
  const form = document.querySelector('form[action="/go"]');
  if (form) {
    form.addEventListener("submit", (event) => {
      const value = form.repo.value.trim().replace(/^https?:\/\/(www\.)?github\.com\//i, "").replace(/\.git$/i, "");
      const [owner, repo] = value.split("/");
      if (owner && repo) {
        event.preventDefault();
        fold(() => (location.href = "/" + encodeURIComponent(owner) + "/" + encodeURIComponent(repo)));
      }
    });
  }

  // A search folds the sheet shut before the results open, like a reader closing one paper for the next.
  function fold(go) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return go();
    document.documentElement.classList.add("folding");
    setTimeout(go, 420);
  }
  for (const search of document.querySelectorAll('form[role="search"]')) {
    search.addEventListener("submit", (event) => {
      if (search.dataset.folded) return;
      event.preventDefault();
      search.dataset.folded = "1";
      fold(() => search.submit());
    });
  }
  // Coming back with the back button restores a folded page from the cache; open it again.
  addEventListener("pageshow", () => document.documentElement.classList.remove("folding"));

  // Left and right arrows turn to the previous and next edition.
  document.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)) return;
    const link = event.key === "ArrowLeft" ? document.querySelector('a[rel="prev"]') : event.key === "ArrowRight" ? document.querySelector('a[rel="next"]') : null;
    if (link) location.href = link.href;
  });

  // Clipping a story: one click, one count. The browser remembers what it clipped so nobody counts twice by accident.
  const paper = document.querySelector("[data-edition]");
  if (paper) {
    const key = "clipped:" + paper.dataset.edition + ":" + paper.dataset.date;
    let mine = [];
    try { mine = JSON.parse(localStorage.getItem(key) || "[]"); } catch {}
    const settle = (button, count) => {
      button.disabled = true;
      button.textContent = "Clipped";
      if (count) button.parentElement.querySelector(".clipcount").textContent = "Clipped " + count + (count === 1 ? " time" : " times");
    };
    paper.querySelectorAll("button[data-clip]").forEach((button) => {
      if (mine.includes(button.dataset.clip)) settle(button);
      button.addEventListener("click", () => {
        button.disabled = true;
        fetch("/api/clip", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ repo: paper.dataset.edition, date: paper.dataset.date, ref: button.dataset.clip }) })
          .then((res) => (res.ok ? res.json() : Promise.reject()))
          .then((data) => {
            mine.push(button.dataset.clip);
            try { localStorage.setItem(key, JSON.stringify(mine)); } catch {}
            settle(button, data.clips);
          })
          .catch(() => { button.disabled = false; button.textContent = "Could not clip. Try again"; });
      });
    });
  }

  // Letters to the editor: the answer is added to the page as soon as the newsroom replies.
  const letterForm = document.getElementById("letter-form");
  if (letterForm && paper) {
    const status = document.getElementById("letter-status");
    letterForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const button = letterForm.querySelector("button");
      button.disabled = true;
      status.textContent = "The letters desk is reading your question.";
      fetch("/api/letter", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ repo: paper.dataset.edition, date: paper.dataset.date, question: letterForm.question.value }) })
        .then((res) => res.json().catch(() => ({})).then((data) => (res.ok ? data : Promise.reject(data))))
        .then((data) => {
          const dt = document.createElement("dt"), dd = document.createElement("dd"), small = document.createElement("small");
          dt.textContent = data.question;
          dd.textContent = data.answer;
          small.textContent = "Answered by " + data.model + ", from this edition's facts only";
          dd.append(small);
          document.getElementById("letters-list").append(dt, dd);
          letterForm.reset();
          status.textContent = "Printed.";
        })
        .catch((data) => { status.textContent = (data && data.error) || "The letter was lost in the post. Try again."; })
        .finally(() => { button.disabled = false; });
    });
  }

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
