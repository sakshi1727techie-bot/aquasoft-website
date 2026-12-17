(() => {
  "use strict";

  const productId = new URLSearchParams(window.location.search).get("id") || "as-ro-12";
  const reviewEndpoint = `/api/products/${encodeURIComponent(productId)}/reviews`;
  const mediaEndpoint = `/api/products/${encodeURIComponent(productId)}/reviews/media`;
  const productName = document.getElementById("prod-name").textContent.trim();
  const state = {
    apiAvailable: false,
    canReview: false,
    nextCursor: null,
    reviews: [],
    media: [],
    viewerItems: [],
    viewerIndex: 0
  };

  const elements = {
    average: document.getElementById("reviews-average"),
    averageStars: document.getElementById("reviews-average-stars"),
    total: document.getElementById("reviews-total"),
    eligibility: document.getElementById("review-eligibility-summary"),
    status: document.getElementById("customer-review-status"),
    reviewList: document.getElementById("customer-review-list"),
    mediaGallery: document.getElementById("customer-review-media"),
    viewAllMedia: document.getElementById("view-all-media-button"),
    loadMore: document.getElementById("load-more-reviews-button"),
    writeReview: document.getElementById("write-review-button"),
    reviewDialog: document.getElementById("review-form-dialog"),
    reviewForm: document.getElementById("customer-review-form"),
    reviewFormProduct: document.getElementById("review-form-product-name"),
    reviewFormStatus: document.getElementById("review-form-status"),
    submitReview: document.getElementById("submit-review-button"),
    fileInput: document.getElementById("review-media-input"),
    filePreviews: document.getElementById("review-upload-previews"),
    clearFiles: document.getElementById("clear-review-media-button"),
    mediaDialog: document.getElementById("review-media-dialog"),
    mediaViewer: document.getElementById("media-viewer-item"),
    mediaCounter: document.getElementById("media-viewer-counter"),
    mediaPrevious: document.getElementById("media-viewer-previous"),
    mediaNext: document.getElementById("media-viewer-next")
  };

  function setStatus(message, stateName) {
    elements.status.textContent = message;
    elements.status.dataset.state = stateName || "info";
  }

  function setFormStatus(message, stateName) {
    elements.reviewFormStatus.textContent = message;
    elements.reviewFormStatus.dataset.state = stateName || "info";
  }

  function getCsrfHeaders() {
    const headers = { Accept: "application/json" };
    const csrfMeta = document.querySelector('meta[name="csrf-token"]');
    if (csrfMeta && csrfMeta.content) headers["X-CSRF-Token"] = csrfMeta.content;
    return headers;
  }

  async function getResponseData(response) {
    let data = null;
    try {
      data = await response.json();
    } catch (error) {
      data = null;
    }

    if (!response.ok) {
      const message = data && typeof data.message === "string" ? data.message : `Review service returned ${response.status}.`;
      throw new Error(message);
    }
    if (!data || typeof data !== "object") throw new Error("The review service returned an invalid response.");
    return data;
  }

  function integerCount(value) {
    return Number.isSafeInteger(value) && value >= 0;
  }

  function validateReviewPayload(data) {
    if (data.productId !== productId || !data.summary || !Array.isArray(data.reviews) || !Array.isArray(data.media)) {
      throw new Error("The review service returned data for a different product or an invalid response.");
    }

    const summary = data.summary;
    const count = summary.verifiedReviewCount;
    const ratings = summary.ratingCounts;
    if (!integerCount(count) || !ratings || typeof ratings !== "object") {
      throw new Error("The review service returned an invalid rating summary.");
    }

    let ratingCountTotal = 0;
    for (let rating = 1; rating <= 5; rating += 1) {
      if (!integerCount(ratings[String(rating)])) throw new Error("The review service returned an invalid rating breakdown.");
      ratingCountTotal += ratings[String(rating)];
    }
    if (ratingCountTotal !== count) throw new Error("The review service returned an inconsistent rating breakdown.");

    if (count === 0) {
      if (summary.averageRating !== null && summary.averageRating !== 0) throw new Error("The review service returned an invalid average rating.");
    } else if (typeof summary.averageRating !== "number" || !Number.isFinite(summary.averageRating) || summary.averageRating < 1 || summary.averageRating > 5) {
      throw new Error("The review service returned an invalid average rating.");
    }
    if (typeof data.canReview !== "boolean") throw new Error("The review service did not return review eligibility.");
  }

  function setDetailsRating(average, count, unavailable) {
    const productRating = document.getElementById("prod-rating");
    const productReviews = document.getElementById("prod-reviews");
    if (unavailable) {
      return;
    }
    productRating.textContent = count > 0 ? average.toFixed(1) : "—";
    productReviews.textContent = count > 0 ? `(${count.toLocaleString("en-IN")} verified reviews)` : "(No verified reviews yet)";
  }

  function renderStars(container, rating, label) {
    container.replaceChildren();
    container.setAttribute("aria-label", label);
    for (let index = 1; index <= 5; index += 1) {
      const star = document.createElement("span");
      star.textContent = "★";
      if (index <= Math.round(rating || 0)) star.className = "review-star-filled";
      container.appendChild(star);
    }
  }

  function renderSummary(summary) {
    const count = summary.verifiedReviewCount;
    const average = count > 0 ? summary.averageRating : 0;
    elements.average.textContent = count > 0 ? average.toFixed(1) : "—";
    elements.total.textContent = count > 0
      ? `Based on ${count.toLocaleString("en-IN")} verified reviews`
      : "No verified reviews yet";
    renderStars(elements.averageStars, average, count > 0 ? `${average.toFixed(1)} out of 5 stars` : "No ratings yet");
    setDetailsRating(average, count, false);

    for (let rating = 1; rating <= 5; rating += 1) {
      const ratingCount = summary.ratingCounts[String(rating)];
      const percentage = count > 0 ? Math.round((ratingCount / count) * 100) : 0;
      const bar = document.getElementById(`rating-bar-${rating}`);
      const percent = document.getElementById(`rating-percent-${rating}`);
      const track = bar.parentElement;
      bar.style.width = `${percentage}%`;
      percent.textContent = `${percentage}%`;
      track.setAttribute("aria-valuenow", String(percentage));
      track.setAttribute("aria-valuetext", `${ratingCount} of ${count} reviews, ${percentage}%`);
    }
  }

  function safeMediaUrl(value) {
    if (typeof value !== "string" || !value.trim()) return null;
    try {
      const url = new URL(value, window.location.href);
      if ((url.protocol !== "https:" && url.protocol !== "http:") || url.origin !== window.location.origin) return null;
      return url.href;
    } catch (error) {
      return null;
    }
  }

  function normalizeMedia(record) {
    if (!record || record.productId !== productId || record.verifiedPurchase !== true || record.approved !== true) return null;
    if (record.type !== "image" && record.type !== "video") return null;
    const url = safeMediaUrl(record.url);
    if (!url) return null;
    const thumbnailUrl = safeMediaUrl(record.thumbnailUrl);
    return {
      id: String(record.id || ""),
      type: record.type,
      url,
      thumbnailUrl,
      altText: typeof record.altText === "string" && record.altText.trim() ? record.altText.trim() : "Verified customer product media"
    };
  }

  function showEmptyGallery(message) {
    elements.mediaGallery.replaceChildren();
    const empty = document.createElement("p");
    empty.className = "reviews-empty-state";
    empty.textContent = message;
    elements.mediaGallery.appendChild(empty);
    elements.viewAllMedia.disabled = true;
    document.getElementById("media-scroll-left").disabled = true;
    document.getElementById("media-scroll-right").disabled = true;
  }

  function makeMediaButton(media, className) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className + (media.type === "video" ? " is-video" : "");
    button.setAttribute("aria-label", media.type === "video" ? "Play customer review video" : "View customer review photo");

    if (media.thumbnailUrl) {
      const image = document.createElement("img");
      image.src = media.thumbnailUrl;
      image.alt = media.altText;
      image.loading = "lazy";
      button.appendChild(image);
    } else if (media.type === "image") {
      const image = document.createElement("img");
      image.src = media.url;
      image.alt = media.altText;
      image.loading = "lazy";
      button.appendChild(image);
    } else {
      const icon = document.createElement("span");
      icon.className = "material-symbols-outlined";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = "movie";
      button.appendChild(icon);
    }
    return button;
  }

  function updateGalleryControls() {
    const canScroll = elements.mediaGallery.scrollWidth > elements.mediaGallery.clientWidth + 2;
    document.getElementById("media-scroll-left").disabled = !canScroll || elements.mediaGallery.scrollLeft <= 1;
    document.getElementById("media-scroll-right").disabled = !canScroll || elements.mediaGallery.scrollLeft + elements.mediaGallery.clientWidth >= elements.mediaGallery.scrollWidth - 1;
  }

  function renderGallery() {
    elements.mediaGallery.replaceChildren();
    if (state.media.length === 0) {
      showEmptyGallery("No approved customer photos or videos are available for this product yet.");
      return;
    }
    state.media.forEach((media, index) => {
      const button = makeMediaButton(media, "customer-media-item");
      button.addEventListener("click", () => openMediaViewer(state.media, index));
      elements.mediaGallery.appendChild(button);
    });
    elements.viewAllMedia.disabled = false;
    updateGalleryControls();
  }

  function formatReviewDate(value) {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return "Date unavailable";
    return new Intl.DateTimeFormat(undefined, { year: "numeric", month: "short", day: "numeric" }).format(date);
  }

  function reviewerInitials(name) {
    return name.trim().split(/\s+/).slice(0, 2).map(part => part.charAt(0).toUpperCase()).join("");
  }

  function renderReviewCard(review) {
    if (!review || review.productId !== productId || review.verifiedPurchase !== true || review.approved !== true) return null;
    if (typeof review.displayName !== "string" || !review.displayName.trim()) return null;
    if (typeof review.text !== "string" || !review.text.trim()) return null;
    if (!Number.isInteger(review.rating) || review.rating < 1 || review.rating > 5) return null;

    const card = document.createElement("article");
    card.className = "customer-review-card";

    const main = document.createElement("div");
    main.className = "review-card-main";

    const heading = document.createElement("div");
    heading.className = "review-card-heading";
    const avatar = document.createElement("span");
    avatar.className = "review-avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = reviewerInitials(review.displayName);

    const reviewer = document.createElement("div");
    reviewer.className = "review-reviewer";
    const name = document.createElement("span");
    name.className = "review-reviewer-name";
    name.textContent = review.displayName.trim();
    reviewer.appendChild(name);

    const badge = document.createElement("span");
    badge.className = "review-verified-badge";
    const verifiedIcon = document.createElement("span");
    verifiedIcon.className = "material-symbols-outlined";
    verifiedIcon.setAttribute("aria-hidden", "true");
    verifiedIcon.textContent = "verified";
    badge.append(verifiedIcon, document.createTextNode("Verified Purchase"));
    reviewer.appendChild(badge);

    const meta = document.createElement("div");
    meta.className = "review-location-date";
    if (typeof review.location === "string" && review.location.trim()) {
      const location = document.createElement("span");
      location.textContent = review.location.trim();
      meta.appendChild(location);
    }
    const date = document.createElement("time");
    date.dateTime = typeof review.createdAt === "string" ? review.createdAt : "";
    date.textContent = formatReviewDate(review.createdAt);
    meta.appendChild(date);
    reviewer.appendChild(meta);
    heading.append(avatar, reviewer);

    const ratingRow = document.createElement("div");
    ratingRow.className = "review-card-rating";
    const stars = document.createElement("div");
    stars.className = "review-stars";
    renderStars(stars, review.rating, `${review.rating} out of 5 stars`);
    ratingRow.appendChild(stars);

    const text = document.createElement("p");
    text.className = "review-card-text";
    text.textContent = review.text.trim();

    const title = typeof review.title === "string" ? review.title.trim() : "";
    if (title) {
      const reviewTitle = document.createElement("h4");
      reviewTitle.className = "review-card-title";
      reviewTitle.textContent = title;
      main.append(heading, ratingRow, reviewTitle, text);
    } else {
      main.append(heading, ratingRow, text);
    }

    const purchasedProduct = document.createElement("span");
    purchasedProduct.className = "review-product-name";
    const productIcon = document.createElement("span");
    productIcon.className = "material-symbols-outlined";
    productIcon.setAttribute("aria-hidden", "true");
    productIcon.textContent = "inventory_2";
    purchasedProduct.append(productIcon, document.createTextNode(typeof review.productName === "string" && review.productName.trim() ? review.productName.trim() : productName));

    const actions = document.createElement("div");
    actions.className = "review-card-actions";
    const helpful = document.createElement("button");
    helpful.type = "button";
    helpful.className = "review-helpful-button";
    helpful.disabled = !state.apiAvailable || review.alreadyMarkedHelpful === true;
    const helpfulIcon = document.createElement("span");
    helpfulIcon.className = "material-symbols-outlined";
    helpfulIcon.setAttribute("aria-hidden", "true");
    helpfulIcon.textContent = "thumb_up";
    const helpfulCount = integerCount(review.helpfulCount) ? review.helpfulCount : 0;
    helpful.append(helpfulIcon, document.createTextNode(`Helpful (${helpfulCount})`));
    helpful.addEventListener("click", () => markHelpful(review, helpful));
    actions.appendChild(helpful);
    main.append(purchasedProduct, actions);
    card.appendChild(main);

    if (Array.isArray(review.media)) {
      const media = review.media.map(normalizeMedia).find(item => item !== null);
      if (media) {
        const mediaButton = makeMediaButton(media, "review-card-media");
        mediaButton.addEventListener("click", () => openMediaViewer([media], 0));
        card.appendChild(mediaButton);
      }
    }
    return card;
  }

  function renderReviews() {
    elements.reviewList.replaceChildren();
    if (!state.apiAvailable) {
      const unavailable = document.createElement("p");
      unavailable.className = "reviews-empty-state";
      unavailable.textContent = "Approved customer reviews will appear here when the product review service is connected.";
      elements.reviewList.appendChild(unavailable);
      elements.loadMore.hidden = true;
      return;
    }
    const visibleReviews = state.reviews.filter(review => review && review.approved === true && review.verifiedPurchase === true);
    visibleReviews.forEach(review => {
      const card = renderReviewCard(review);
      if (card) elements.reviewList.appendChild(card);
    });
    if (elements.reviewList.childElementCount === 0) {
      const empty = document.createElement("p");
      empty.className = "reviews-empty-state";
      empty.textContent = "No approved verified reviews have been published for this product yet.";
      elements.reviewList.appendChild(empty);
    }
    elements.loadMore.hidden = !state.nextCursor;
  }

  function applyReviewPayload(data, append) {
    validateReviewPayload(data);
    state.apiAvailable = true;
    state.canReview = data.canReview;
    state.nextCursor = typeof data.nextCursor === "string" && data.nextCursor ? data.nextCursor : null;
    if (!append) {
      state.reviews = data.reviews;
      state.media = data.media.map(normalizeMedia).filter(media => media !== null);
      renderSummary(data.summary);
      setStatus("", "info");
    } else {
      state.reviews = state.reviews.concat(data.reviews);
      const additionalMedia = data.media.map(normalizeMedia).filter(media => media !== null);
      const existingIds = new Set(state.media.map(media => media.id).filter(Boolean));
      additionalMedia.forEach(media => {
        if (!media.id || !existingIds.has(media.id)) state.media.push(media);
      });
    }

    const serverMessage = typeof data.eligibilityMessage === "string" ? data.eligibilityMessage.trim() : "";
    const eligibilityMessage = state.canReview
      ? "Your delivered order is eligible. The server will verify it again when you submit."
      : serverMessage || "Sign in with the account used for a delivered order of this product to request review access.";
    elements.eligibility.textContent = eligibilityMessage;
    elements.submitReview.disabled = !state.canReview;
    if (!state.canReview) setFormStatus(eligibilityMessage, "info");
    else setFormStatus("", "info");

    renderGallery();
    renderReviews();
  }

  function setUnavailable(message) {
    state.apiAvailable = false;
    state.canReview = false;
    state.nextCursor = null;
    state.reviews = [];
    state.media = [];
    const productRating = document.getElementById("prod-rating");
    const productReviews = document.getElementById("prod-reviews");
    const catalogRating = Number.parseFloat(productRating.textContent);
    const catalogCountMatch = productReviews.textContent.match(/([\d,]+)/);
    const catalogCount = catalogCountMatch ? Number(catalogCountMatch[1].replace(/,/g, "")) : 0;
    const validCatalogRating = Number.isFinite(catalogRating) && catalogRating >= 1 && catalogRating <= 5;
    elements.average.textContent = validCatalogRating ? catalogRating.toFixed(1) : "—";
    elements.total.textContent = catalogCount > 0
      ? `Based on ${catalogCount.toLocaleString("en-IN")} catalog reviews`
      : "Catalog ratings unavailable";
    renderStars(elements.averageStars, validCatalogRating ? catalogRating : 0,
      validCatalogRating ? `${catalogRating.toFixed(1)} out of 5 stars` : "Catalog ratings unavailable");
    setDetailsRating(0, 0, true);
    for (let rating = 1; rating <= 5; rating += 1) {
      document.getElementById(`rating-bar-${rating}`).style.width = "0%";
      document.getElementById(`rating-percent-${rating}`).textContent = "—";
      const track = document.getElementById(`rating-bar-${rating}`).parentElement;
      track.setAttribute("aria-valuenow", "0");
      track.setAttribute("aria-valuetext", "Review data unavailable");
    }
    elements.eligibility.textContent = "Review eligibility and submission are unavailable until the verified-order review service is connected.";
    elements.submitReview.disabled = true;
    setFormStatus("The review service is not connected. Your draft will not be stored or submitted.", "error");
    setStatus(message, "error");
    showEmptyGallery("Approved customer media will appear here when the review service is connected.");
    renderReviews();
  }

  async function loadReviews(cursor) {
    const url = new URL(reviewEndpoint, window.location.href);
    url.searchParams.set("limit", "3");
    if (cursor) url.searchParams.set("cursor", cursor);
    const response = await fetch(url.href, { headers: getCsrfHeaders(), credentials: "same-origin" });
    const data = await getResponseData(response);
    applyReviewPayload(data, Boolean(cursor));
  }

  async function loadAllMedia() {
    const url = new URL(mediaEndpoint, window.location.href);
    const response = await fetch(url.href, { headers: getCsrfHeaders(), credentials: "same-origin" });
    const data = await getResponseData(response);
    if (data.productId !== productId || !Array.isArray(data.media)) {
      throw new Error("The review service returned invalid customer media.");
    }
    const media = data.media.map(normalizeMedia).filter(item => item !== null);
    if (media.length === 0) {
      setStatus("No approved customer photos or videos are available for this product yet.", "info");
      return;
    }
    state.media = media;
    renderGallery();
    openMediaViewer(state.media, 0);
  }

  function openMediaViewer(items, index) {
    if (!Array.isArray(items) || items.length === 0) return;
    state.viewerItems = items;
    state.viewerIndex = Math.max(0, Math.min(index, items.length - 1));
    renderMediaViewer();
    if (!elements.mediaDialog.open) elements.mediaDialog.showModal();
  }

  function renderMediaViewer() {
    const media = state.viewerItems[state.viewerIndex];
    if (!media) return;
    elements.mediaViewer.replaceChildren();
    if (media.type === "video") {
      const video = document.createElement("video");
      video.src = media.url;
      video.controls = true;
      video.playsInline = true;
      video.preload = "metadata";
      video.setAttribute("aria-label", media.altText);
      elements.mediaViewer.appendChild(video);
    } else {
      const image = document.createElement("img");
      image.src = media.url;
      image.alt = media.altText;
      elements.mediaViewer.appendChild(image);
    }
    elements.mediaCounter.textContent = `${state.viewerIndex + 1} of ${state.viewerItems.length}`;
    elements.mediaPrevious.disabled = state.viewerItems.length < 2;
    elements.mediaNext.disabled = state.viewerItems.length < 2;
  }

  function changeViewerItem(offset) {
    if (state.viewerItems.length < 2) return;
    state.viewerIndex = (state.viewerIndex + offset + state.viewerItems.length) % state.viewerItems.length;
    renderMediaViewer();
  }

  async function markHelpful(review, button) {
    if (!state.apiAvailable || !review.id) return;
    button.disabled = true;
    const countText = button.lastChild;
    const priorText = countText.textContent;
    countText.textContent = " Sending…";
    try {
      const url = `${reviewEndpoint}/${encodeURIComponent(review.id)}/helpful`;
      const response = await fetch(url, {
        method: "POST",
        headers: getCsrfHeaders(),
        credentials: "same-origin"
      });
      const data = await getResponseData(response);
      if (data.productId !== productId || data.reviewId !== review.id || !integerCount(data.helpfulCount)) {
        throw new Error("The review service returned an invalid helpful-vote response.");
      }
      countText.textContent = ` Helpful (${data.helpfulCount})`;
      button.disabled = true;
      review.alreadyMarkedHelpful = true;
    } catch (error) {
      countText.textContent = priorText;
      button.disabled = false;
      setStatus(error.message || "Your helpful vote could not be saved.", "error");
    }
  }

  const allowedImageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
  const allowedVideoTypes = new Set(["video/mp4", "video/webm"]);
  const maxFiles = 5;
  const maxImageBytes = 10 * 1024 * 1024;
  const maxVideoBytes = 50 * 1024 * 1024;
  const maxTotalBytes = 60 * 1024 * 1024;
  const ratingInputs = Array.from(elements.reviewForm.querySelectorAll('input[name="rating"]'));
  let previewUrls = [];

  function updateRatingChoices() {
    const selectedRating = Number(elements.reviewForm.querySelector('input[name="rating"]:checked')?.value || 0);
    ratingInputs.forEach(input => {
      input.parentElement.classList.toggle("is-selected", Number(input.value) <= selectedRating);
    });
  }

  ratingInputs.forEach(input => input.addEventListener("change", updateRatingChoices));

  function clearPreviewUrls() {
    previewUrls.forEach(url => URL.revokeObjectURL(url));
    previewUrls = [];
    elements.filePreviews.replaceChildren();
  }

  function clearSelectedFiles() {
    elements.fileInput.value = "";
    clearPreviewUrls();
    elements.clearFiles.hidden = true;
  }

  function displaySelectedFiles(files) {
    clearPreviewUrls();
    elements.clearFiles.hidden = files.length === 0;
    files.forEach(file => {
      const previewUrl = URL.createObjectURL(file);
      previewUrls.push(previewUrl);
      const preview = document.createElement(file.type.startsWith("video/") ? "video" : "img");
      preview.src = previewUrl;
      if (preview instanceof HTMLVideoElement) {
        preview.muted = true;
        preview.controls = true;
        preview.preload = "metadata";
      } else {
        preview.alt = file.name;
      }
      const wrapper = document.createElement("div");
      wrapper.className = "review-upload-preview";
      wrapper.appendChild(preview);
      elements.filePreviews.appendChild(wrapper);
    });
  }

  elements.fileInput.addEventListener("change", () => {
    const files = Array.from(elements.fileInput.files || []);
    let issue = "";
    if (files.length > maxFiles) issue = `Choose no more than ${maxFiles} files.`;
    const totalBytes = files.reduce((total, file) => total + file.size, 0);
    if (!issue && totalBytes > maxTotalBytes) issue = "The combined upload size must be 60 MB or less.";
    if (!issue) {
      for (const file of files) {
        if (allowedImageTypes.has(file.type)) {
          if (file.size > maxImageBytes) issue = `${file.name} exceeds the 10 MB photo limit.`;
        } else if (allowedVideoTypes.has(file.type)) {
          if (file.size > maxVideoBytes) issue = `${file.name} exceeds the 50 MB video limit.`;
        } else {
          issue = `${file.name} is not a supported JPEG, PNG, WebP, MP4, or WebM file.`;
        }
        if (issue) break;
      }
    }

    if (issue) {
      clearSelectedFiles();
      setFormStatus(issue, "error");
      return;
    }
    displaySelectedFiles(files);
    setFormStatus(files.length ? "Files are selected locally. They are not uploaded until a review service accepts them." : "", "info");
  });

  elements.clearFiles.addEventListener("click", () => {
    clearSelectedFiles();
    setFormStatus("", "info");
  });

  elements.writeReview.addEventListener("click", () => {
    elements.reviewFormProduct.textContent = productName;
    if (!state.apiAvailable) {
      setFormStatus("The review service is not connected. You can draft a review, but it will not be stored or submitted.", "error");
    } else if (!state.canReview) {
      setFormStatus(elements.eligibility.textContent, "info");
    }
    if (!elements.reviewDialog.open) elements.reviewDialog.showModal();
  });

  elements.reviewForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!state.apiAvailable || !state.canReview) {
      setFormStatus("Review submission is unavailable until your delivered order can be verified by the review service.", "error");
      return;
    }
    if (!elements.reviewForm.reportValidity()) return;

    const formData = new FormData(elements.reviewForm);
    formData.append("productId", productId);
    elements.submitReview.disabled = true;
    setFormStatus("Submitting your review for admin approval…", "info");
    try {
      const headers = getCsrfHeaders();
      delete headers.Accept;
      const response = await fetch(reviewEndpoint, {
        method: "POST",
        headers,
        body: formData,
        credentials: "same-origin"
      });
      const data = await getResponseData(response);
      if (data.productId !== productId || data.status !== "pending") {
        throw new Error("The review service did not confirm that your submission is awaiting admin approval.");
      }
      setFormStatus("Your review was submitted and is awaiting admin approval. It will appear publicly only after approval.", "success");
      elements.reviewForm.reset();
      updateRatingChoices();
      clearSelectedFiles();
      state.canReview = false;
      elements.eligibility.textContent = "Your review is awaiting admin approval.";
    } catch (error) {
      setFormStatus(error.message || "Your review could not be submitted. Please try again later.", "error");
    } finally {
      elements.submitReview.disabled = !state.canReview;
    }
  });

  document.querySelectorAll("[data-close-dialog]").forEach(button => {
    button.addEventListener("click", () => {
      const dialog = document.getElementById(button.dataset.closeDialog);
      if (dialog && dialog.open) dialog.close();
    });
  });

  elements.reviewDialog.addEventListener("close", () => {
    clearSelectedFiles();
  });
  elements.mediaDialog.addEventListener("close", () => {
    elements.mediaViewer.replaceChildren();
  });

  elements.viewAllMedia.addEventListener("click", () => {
    loadAllMedia().catch(error => {
      setStatus(error.message || "All customer media could not be loaded.", "error");
    });
  });
  elements.mediaPrevious.addEventListener("click", () => changeViewerItem(-1));
  elements.mediaNext.addEventListener("click", () => changeViewerItem(1));
  document.getElementById("media-scroll-left").addEventListener("click", () => {
    elements.mediaGallery.scrollBy({ left: -elements.mediaGallery.clientWidth * 0.8, behavior: "smooth" });
  });
  document.getElementById("media-scroll-right").addEventListener("click", () => {
    elements.mediaGallery.scrollBy({ left: elements.mediaGallery.clientWidth * 0.8, behavior: "smooth" });
  });
  elements.mediaGallery.addEventListener("scroll", updateGalleryControls);
  window.addEventListener("resize", updateGalleryControls);

  elements.loadMore.addEventListener("click", async () => {
    if (!state.nextCursor) return;
    elements.loadMore.disabled = true;
    try {
      await loadReviews(state.nextCursor);
    } catch (error) {
      setStatus(error.message || "More reviews could not be loaded.", "error");
    } finally {
      elements.loadMore.disabled = false;
    }
  });

  loadReviews(null).catch(error => {
    setUnavailable("Customer reviews cannot be loaded because no product review service is currently connected.");
  });
})();
