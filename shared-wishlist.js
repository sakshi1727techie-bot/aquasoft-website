(function () {
  const STORAGE_KEY = "aquasoft_wishlist";

  function getWishlist() {
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(stored) ? stored : [];
    } catch (error) {
      return [];
    }
  }

  function saveWishlist(items) {
    const unique = [];
    items.forEach((item) => {
      if (!item || !item.id) return;
      if (!unique.some((entry) => entry.id === item.id)) unique.push(item);
    });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(unique));
    updateWishlistUI();
  }

  function isInWishlist(productId) {
    return getWishlist().some((item) => item.id === productId);
  }

  function toggleWishlist(product) {
    if (!product || !product.id) return false;
    const wishlist = getWishlist();
    const existing = wishlist.find((item) => item.id === product.id);
    if (existing) {
      saveWishlist(wishlist.filter((item) => item.id !== product.id));
      return false;
    }
    wishlist.push({
      id: product.id,
      name: product.name,
      price: Number(product.price),
      mrp: Number(product.mrp || product.price),
      image: product.image,
      categoryLabel: product.categoryLabel || product.category || ""
    });
    saveWishlist(wishlist);
    return true;
  }

  function removeWishlist(productId) {
    saveWishlist(getWishlist().filter((item) => item.id !== productId));
  }

  function getHeartMarkup(product, compact = false) {
    const saved = isInWishlist(product.id);
    const size = compact ? "w-9 h-9" : "w-10 h-10";
    return `
      <button type="button"
        aria-label="${saved ? "Remove " + product.name + " from wishlist" : "Add " + product.name + " to wishlist"}"
        aria-pressed="${saved}"
        onclick='AquaSoftWishlist.toggle(${JSON.stringify(product).replace(/'/g, "&#39;")})'
        class="${size} shrink-0 inline-flex items-center justify-center rounded-full border border-light-outline-variant bg-white text-[#727781] hover:border-[#BA1A1A] hover:text-[#BA1A1A] transition-colors"
        data-wishlist-id="${product.id}">
        <span class="material-symbols-outlined text-[21px]" style="font-variation-settings:'FILL' ${saved ? 1 : 0}" aria-hidden="true">favorite</span>
      </button>`;
  }

  function updateWishlistUI() {
    const count = getWishlist().length;
    document.querySelectorAll("[data-wishlist-count]").forEach((element) => {
      element.textContent = String(count);
    });
    document.querySelectorAll("[data-wishlist-id]").forEach((button) => {
      const saved = isInWishlist(button.dataset.wishlistId);
      button.setAttribute("aria-pressed", String(saved));
      const icon = button.querySelector(".material-symbols-outlined");
      if (icon) icon.style.fontVariationSettings = "'FILL' " + (saved ? 1 : 0);
      button.classList.toggle("text-[#BA1A1A]", saved);
      button.classList.toggle("text-[#727781]", !saved);
    });
  }

  function toggle(product) {
    const saved = toggleWishlist(product);
    updateWishlistUI();
    const toast = document.getElementById("toast");
    if (toast) {
      const message = document.getElementById("toast-msg");
      if (message) message.textContent = saved ? "Added to wishlist" : "Removed from wishlist";
      toast.classList.remove("hidden");
      toast.classList.add("flex");
      clearTimeout(window._wishlistToastTimer);
      window._wishlistToastTimer = setTimeout(() => {
        toast.classList.add("hidden");
        toast.classList.remove("flex");
      }, 1800);
    }
  }

  function injectHeaderLink() {
    const actions = document.querySelector(".site-header-actions");
    if (!actions || document.getElementById("header-wishlist-link")) return;
    const link = document.createElement("a");
    link.id = "header-wishlist-link";
    link.href = "../wishlist_aquasoft_enterprises/code.html";
    link.setAttribute("aria-label", "Open wishlist");
    link.className = "relative inline-flex items-center justify-center w-9 h-9 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-primary hover:bg-aqua-soft transition-colors";
    link.innerHTML = `
      <span class="material-symbols-outlined text-[20px]" aria-hidden="true">favorite</span>
      <span data-wishlist-count class="absolute -right-1 -top-1 inline-flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-light-primary px-1 text-[10px] font-semibold leading-none text-white">0</span>`;
    actions.prepend(link);
  }

  window.AquaSoftWishlist = {
    key: STORAGE_KEY,
    get: getWishlist,
    toggle,
    toggleWishlist,
    remove: removeWishlist,
    isSaved: isInWishlist,
    markup: getHeartMarkup,
    update: updateWishlistUI
  };

  document.addEventListener("DOMContentLoaded", () => {
    injectHeaderLink();
    updateWishlistUI();
  });
})();
