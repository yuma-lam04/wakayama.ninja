function initCategoryFilter() {
  const filter = document.getElementById("categoryFilter");
  const cards = Array.from(document.querySelectorAll(".site-card"));

  if (!filter || cards.length === 0) {
    return;
  }

  function applyFilter() {
    const selected = filter.value;

    cards.forEach((card) => {
      const matches = selected === "all" || card.dataset.category === selected;
      card.classList.toggle("hidden", !matches);
    });
  }

  filter.addEventListener("change", applyFilter);
  applyFilter();
}

onReady(initCategoryFilter);
