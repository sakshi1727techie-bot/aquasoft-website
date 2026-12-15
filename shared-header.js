(function () {
  function getAccountModal() {
    let modal = document.getElementById("account-modal");
    if (modal) return modal;

    modal = document.createElement("div");
    modal.id = "account-modal";
    modal.className = "fixed inset-0 z-50 hidden items-center justify-center bg-black/50 p-4";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "account-modal-title");
    modal.innerHTML = `
      <div class="w-full max-w-md rounded-lg border border-light-outline-variant bg-white p-6 shadow-xl">
        <div class="mb-4 flex items-center justify-between">
          <h2 id="account-modal-title" class="text-xl font-semibold text-[#003562]">My Account / Sign In</h2>
          <button type="button" aria-label="Close sign-in dialog" onclick="closeAccountModal()" class="text-[#424750] hover:text-[#003562]">
            <span class="material-symbols-outlined" aria-hidden="true">close</span>
          </button>
        </div>
        <form class="flex flex-col gap-4" onsubmit="event.preventDefault(); closeAccountModal();">
          <label class="flex flex-col gap-1">
            <span class="text-sm text-[#171c1f]">Email or Mobile Number</span>
            <input type="text" required placeholder="you@example.com" class="rounded border border-[#c2c6d1] px-3.5 py-2 text-sm">
          </label>
          <label class="flex flex-col gap-1">
            <span class="text-sm text-[#171c1f]">Password</span>
            <input type="password" required placeholder="••••••••" class="rounded border border-[#c2c6d1] px-3.5 py-2 text-sm">
          </label>
          <button type="submit" class="w-full rounded bg-[#00658a] py-2.5 text-white hover:bg-[#003562]">Sign In</button>
        </form>
      </div>`;
    document.body.appendChild(modal);
    return modal;
  }

  window.openAccountModal = function () {
    const modal = getAccountModal();
    modal.classList.remove("hidden");
    modal.classList.add("flex");
    ensureAccountOptions(modal);
  };

  function ensureAccountOptions(modal) {
    if (!modal || modal.querySelector("#account-options")) return;
    const form = modal.querySelector("form");
    if (!form) return;
    const options = document.createElement("div");
    options.id = "account-options";
    options.className = "mt-3 grid gap-2 border-t border-[#c2c6d1]/60 pt-3";
    options.innerHTML = `
      <button type="button" onclick="closeAccountModal()" class="inline-flex items-center gap-2 rounded px-3 py-2 text-sm font-semibold text-[#003562] hover:bg-[#e3f3ff]">
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">person</span>
        My Profile
      </button>
      <a href="../my_orders_aquasoft_enterprises/code.html" class="inline-flex items-center gap-2 rounded px-3 py-2 text-sm font-semibold text-[#003562] hover:bg-[#e3f3ff]">
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">receipt_long</span>
        My Orders
      </a>`;
    form.insertAdjacentElement("afterend", options);
  }

  window.closeAccountModal = function () {
    const modal = document.getElementById("account-modal");
    if (!modal) return;
    modal.classList.add("hidden");
    modal.classList.remove("flex");
  };

  document.addEventListener("click", (event) => {
    const button = event.target.closest("#mobile-menu-btn");
    if (!button) return;
    const menu = document.getElementById("mobile-nav");
    if (!menu) return;
    const expanded = menu.classList.toggle("hidden") === false;
    button.setAttribute("aria-expanded", String(expanded));
  });
})();
