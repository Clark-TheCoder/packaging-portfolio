(() => {
  const loader = document.getElementById("page-loader");
  if (!loader) return;

  const startedAt = performance.now();
  const minimumDisplayTime = 450;
  const maximumDisplayTime = 3500;
  let hasHidden = false;

  function hideLoader() {
    if (hasHidden) return;
    hasHidden = true;

    const elapsed = performance.now() - startedAt;
    const remaining = Math.max(0, minimumDisplayTime - elapsed);

    window.setTimeout(() => {
      loader.classList.add("is-hidden");
      loader.setAttribute("aria-hidden", "true");

      window.setTimeout(() => {
        loader.remove();
      }, 650);
    }, remaining);
  }

  function waitForHeroImage() {
    const heroImage = document.querySelector(".hero-img-image");

    if (!heroImage || heroImage.complete) {
      hideLoader();
      return;
    }

    heroImage.addEventListener("load", hideLoader, { once: true });
    heroImage.addEventListener("error", hideLoader, { once: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", waitForHeroImage, {
      once: true,
    });
  } else {
    waitForHeroImage();
  }

  window.setTimeout(hideLoader, maximumDisplayTime);
})();

/* PROJECT TITLE VIDEOS */

const projects = document.querySelectorAll(".project");
const projectVideos = Array.from(document.querySelectorAll(".project-video"));

let videoQueueIndex = 0;

function loadNextProjectVideo() {
  if (videoQueueIndex >= projectVideos.length) return;

  const video = projectVideos[videoQueueIndex];
  const source = video.querySelector("source");

  if (!source) {
    videoQueueIndex++;
    loadNextProjectVideo();
    return;
  }

  const videoSource = source.dataset.src;

  if (!videoSource) {
    videoQueueIndex++;
    loadNextProjectVideo();
    return;
  }

  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  video.preload = "auto";

  source.src = videoSource;
  delete source.dataset.src;

  video.addEventListener(
    "canplaythrough",
    () => {
      videoQueueIndex++;
      loadNextProjectVideo();
    },
    { once: true },
  );

  video.addEventListener(
    "error",
    () => {
      videoQueueIndex++;
      loadNextProjectVideo();
    },
    { once: true },
  );

  video.load();
}

/* HERO BACKGROUND SLIDESHOW */

(() => {
  const hero = document.querySelector(".hero");
  const layers = Array.from(
    document.querySelectorAll(".hero-background-image"),
  );

  if (!hero || layers.length !== 2) return;

  const navbar = document.querySelector(".navbar");

  // Collect images already used throughout the website.
  const imageSources = [
    ...new Set(
      Array.from(document.querySelectorAll(".gallery-item, .project-image"))
        .map((image) => image.currentSrc || image.src)
        .filter(Boolean),
    ),
  ];

  if (!imageSources.length) return;

  function shuffleImages(images) {
    const shuffled = [...images];

    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    return shuffled;
  }

  let imageDeck = [];
  let lastImage = "";

  function getNextImage() {
    if (imageDeck.length === 0) {
      imageDeck = shuffleImages(imageSources);

      // Avoid showing the same image twice in a row.
      if (imageDeck.length > 1 && imageDeck[0] === lastImage) {
        imageDeck.push(imageDeck.shift());
      }
    }

    return imageDeck.shift();
  }

  let activeLayer = layers[0];
  let nextLayer = layers[1];

  async function showNextImage() {
    const nextSource = getNextImage();

    nextLayer.classList.remove("is-active");
    nextLayer.src = nextSource;

    try {
      await nextLayer.decode();
    } catch (error) {
      window.setTimeout(showNextImage, 500);
      return;
    }

    nextLayer.classList.add("is-active");
    activeLayer.classList.remove("is-active");

    lastImage = nextSource;

    [activeLayer, nextLayer] = [nextLayer, activeLayer];

    window.setTimeout(showNextImage, 5500);
  }

  // Load the first image immediately.
  async function startSlideshow() {
    const firstSource = getNextImage();

    activeLayer.src = firstSource;

    try {
      await activeLayer.decode();
    } catch (error) {
      window.setTimeout(showNextImage, 1000);
      return;
    }

    activeLayer.classList.add("is-active");
    lastImage = firstSource;

    window.setTimeout(showNextImage, 5500);
  }

  startSlideshow();

  // Change navigation appearance after leaving the hero.
  function updateNavbar() {
    if (!navbar) return;

    const heroBottom = hero.getBoundingClientRect().bottom;

    navbar.classList.toggle("scrolled", heroBottom <= 70);
  }

  window.addEventListener("scroll", updateNavbar, {
    passive: true,
  });

  updateNavbar();
})();

projects.forEach((project) => {
  const titlePanel = project.querySelector(".title-panel");
  const video = project.querySelector(".project-video");
  const titleContent = project.querySelector(".title-content");

  if (!titlePanel || !video) return;

  let hovering = false;
  let reversing = false;
  let reverseFrame = null;
  let reverseLastTime = null;
  let forwardFrame = null;

  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  video.setAttribute("muted", "");
  video.setAttribute("playsinline", "");

  function hideTitle() {
    if (titleContent) titleContent.style.opacity = "0";
  }

  function showTitle() {
    if (titleContent) titleContent.style.opacity = "1";
  }

  function stopReverse() {
    if (reverseFrame !== null) {
      cancelAnimationFrame(reverseFrame);
      reverseFrame = null;
    }

    reverseLastTime = null;
  }

  function stopForward() {
    if (forwardFrame !== null) {
      cancelAnimationFrame(forwardFrame);
      forwardFrame = null;
    }
  }

  function startForward() {
    if (!hovering) return;

    if (
      video.readyState < 2 ||
      !Number.isFinite(video.duration) ||
      video.duration <= 0
    ) {
      return;
    }

    if (video.currentTime >= video.duration - 0.05) {
      startReverse();
      return;
    }

    reversing = false;
    stopReverse();

    if (!video.paused) return;

    const playPromise = video.play();

    if (playPromise !== undefined) {
      playPromise.catch(() => {
        startManualForward();
      });
    }
  }

  function startManualForward() {
    if (!hovering || reversing) return;

    stopForward();
    let lastTime = null;

    function frame(timestamp) {
      if (!hovering || reversing) {
        forwardFrame = null;
        return;
      }

      if (
        video.readyState < 2 ||
        !Number.isFinite(video.duration) ||
        video.duration <= 0
      ) {
        forwardFrame = requestAnimationFrame(frame);
        return;
      }

      if (lastTime === null) lastTime = timestamp;

      let delta = (timestamp - lastTime) / 1000;
      lastTime = timestamp;
      delta = Math.min(delta, 0.05);

      video.currentTime += delta;

      if (video.currentTime >= video.duration - 0.02) {
        video.currentTime = video.duration;
        forwardFrame = null;
        startReverse();
        return;
      }

      forwardFrame = requestAnimationFrame(frame);
    }

    forwardFrame = requestAnimationFrame(frame);
  }

  function startReverse() {
    if (!hovering) return;

    video.pause();
    stopForward();
    reversing = true;
    stopReverse();

    reverseFrame = requestAnimationFrame(reverseVideo);
  }

  function reverseVideo(timestamp) {
    if (!hovering || !reversing) {
      stopReverse();
      return;
    }

    if (
      video.readyState < 2 ||
      !Number.isFinite(video.duration) ||
      video.duration <= 0
    ) {
      reverseFrame = requestAnimationFrame(reverseVideo);
      return;
    }

    if (reverseLastTime === null) reverseLastTime = timestamp;

    let delta = (timestamp - reverseLastTime) / 1000;
    reverseLastTime = timestamp;
    delta = Math.min(delta, 0.05);

    video.currentTime -= delta * 0.75;

    if (video.currentTime <= 0.01) {
      video.currentTime = 0;
      reversing = false;
      stopReverse();

      if (hovering) startForward();
      return;
    }

    reverseFrame = requestAnimationFrame(reverseVideo);
  }

  video.addEventListener("loadedmetadata", () => {
    try {
      video.currentTime = 0;
    } catch (error) {}

    if (hovering) startForward();
  });

  video.addEventListener("canplay", () => {
    if (hovering && !reversing) startForward();
  });

  video.addEventListener("ended", () => {
    if (hovering) startReverse();
  });

  titlePanel.addEventListener("mouseenter", () => {
    hovering = true;
    reversing = false;

    stopReverse();
    hideTitle();

    if (
      video.readyState >= 2 &&
      Number.isFinite(video.duration) &&
      video.duration > 0
    ) {
      startForward();
    }
  });

  titlePanel.addEventListener("mouseleave", () => {
    hovering = false;
    reversing = false;

    stopReverse();
    stopForward();
    video.pause();
    showTitle();

    try {
      video.currentTime = 0;
    } catch (error) {}
  });
});

loadNextProjectVideo();

/* MOBILE NAVIGATION */

const menuButton = document.querySelector(".menu-button");
const navLinks = document.querySelector(".nav-links");

if (menuButton && navLinks) {
  menuButton.addEventListener("click", () => {
    const isOpen = navLinks.classList.toggle("active");
    menuButton.setAttribute("aria-expanded", String(isOpen));
  });

  navLinks.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      navLinks.classList.remove("active");
      menuButton.setAttribute("aria-expanded", "false");
    });
  });
}

/* GALLERY LIGHTBOX */

const lightbox = document.getElementById("lightbox");
const lightboxContent = document.getElementById("lightbox-content");
const lightboxClose = document.getElementById("lightbox-close");
const galleryItems = document.querySelectorAll(".gallery-item");

let lightboxAnimationFrame = null;
let lightboxVideo = null;
let lightboxPlayingForward = true;
let activeGalleryPanel = null;

galleryItems.forEach((item) => {
  item.addEventListener("click", () => openLightbox(item));
});

function openLightbox(item) {
  if (!lightbox || !lightboxContent) return;

  const galleryPanel = item.closest(".gallery-panel");

  if (galleryPanel) {
    activeGalleryPanel = galleryPanel;
    galleryPanel.classList.add("gallery-active");
  }

  if (lightboxAnimationFrame !== null) {
    cancelAnimationFrame(lightboxAnimationFrame);
    lightboxAnimationFrame = null;
  }

  lightboxContent.innerHTML = "";

  const itemType = item.tagName.toLowerCase();

  if (itemType === "img") {
    const image = document.createElement("img");
    image.alt = item.alt || "";
    image.decoding = "async";
    image.src = item.currentSrc || item.src;
    lightboxContent.appendChild(image);
  }

  if (itemType === "video") {
    const video = document.createElement("video");

    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.preload = "auto";

    const source = item.querySelector("source");

    video.src = source
      ? source.src || source.dataset.src
      : item.currentSrc || item.src;

    lightboxContent.appendChild(video);

    lightboxVideo = video;
    lightboxPlayingForward = true;

    video.addEventListener(
      "loadedmetadata",
      () => {
        if (lightboxVideo !== video) return;
        video.currentTime = 0;
        playLightboxVideo();
      },
      { once: true },
    );

    if (video.readyState >= 1) {
      video.currentTime = 0;
      playLightboxVideo();
    }

    video.load();
  }

  lightbox.classList.add("active");
  lightbox.setAttribute("aria-hidden", "false");
  document.body.classList.add("lightbox-open");
}

function playLightboxVideo() {
  if (!lightboxVideo) return;

  if (lightboxAnimationFrame !== null) {
    cancelAnimationFrame(lightboxAnimationFrame);
  }

  let lastTime = null;

  function animate(timestamp) {
    if (!lightboxVideo) {
      lightboxAnimationFrame = null;
      return;
    }

    if (
      !Number.isFinite(lightboxVideo.duration) ||
      lightboxVideo.duration <= 0
    ) {
      lightboxAnimationFrame = requestAnimationFrame(animate);
      return;
    }

    if (lastTime === null) lastTime = timestamp;

    const delta = Math.min((timestamp - lastTime) / 1000, 0.05);
    lastTime = timestamp;

    if (lightboxPlayingForward) {
      lightboxVideo.currentTime += delta * 0.75;

      if (lightboxVideo.currentTime >= lightboxVideo.duration) {
        lightboxVideo.currentTime = lightboxVideo.duration;
        lightboxPlayingForward = false;
        lastTime = null;
      }
    } else {
      lightboxVideo.currentTime -= delta * 0.75;

      if (lightboxVideo.currentTime <= 0) {
        lightboxVideo.currentTime = 0;
        lightboxPlayingForward = true;
        lastTime = null;
      }
    }

    lightboxAnimationFrame = requestAnimationFrame(animate);
  }

  lightboxAnimationFrame = requestAnimationFrame(animate);
}

function closeLightbox() {
  if (!lightbox || !lightboxContent) return;

  if (lightboxAnimationFrame !== null) {
    cancelAnimationFrame(lightboxAnimationFrame);
    lightboxAnimationFrame = null;
  }

  if (lightboxVideo) {
    lightboxVideo.pause();
    lightboxVideo.removeAttribute("src");
    lightboxVideo.load();
    lightboxVideo = null;
  }

  lightboxPlayingForward = true;
  lightboxContent.innerHTML = "";

  lightbox.classList.remove("active");
  lightbox.setAttribute("aria-hidden", "true");
  document.body.classList.remove("lightbox-open");
}

if (lightboxClose) {
  lightboxClose.addEventListener("click", (event) => {
    event.stopPropagation();
    closeLightbox();
  });
}

if (lightbox) {
  lightbox.addEventListener("click", () => {
    if (lightbox.classList.contains("active")) closeLightbox();
  });
}

document.addEventListener("keydown", (event) => {
  if (
    event.key === "Escape" &&
    lightbox &&
    lightbox.classList.contains("active")
  ) {
    closeLightbox();
  }
});

/* KEEP THE GALLERY OPEN AFTER VIEWING AN IMAGE */

projects.forEach((project) => {
  const titlePanel = project.querySelector(".title-panel");
  const galleryPanel = project.querySelector(".gallery-panel");
  const aboutPanel = project.querySelector(".about-panel");

  if (!titlePanel || !galleryPanel || !aboutPanel) return;

  titlePanel.addEventListener("mouseenter", () => {
    galleryPanel.classList.remove("gallery-active");

    if (activeGalleryPanel === galleryPanel) activeGalleryPanel = null;
  });

  aboutPanel.addEventListener("mouseenter", () => {
    galleryPanel.classList.remove("gallery-active");

    if (activeGalleryPanel === galleryPanel) activeGalleryPanel = null;
  });
});

/* CONTACT FORM */

const contactForm = document.getElementById("contact-form");

if (contactForm) {
  contactForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const senderEmail = document.getElementById("email").value;
    const message = document.getElementById("message").value;
    const recipient = "emmabossuytclark@gmail.com";

    const subject = encodeURIComponent("Portfolio Website Inquiry");
    const body = encodeURIComponent(
      `From: ${senderEmail}\n\nMessage:\n${message}`,
    );

    window.location.href = `mailto:${recipient}?subject=${subject}&body=${body}`;
  });
}
