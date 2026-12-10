/**
 * INVITATION INTERACTIONS
 * -----------------------
 * Opening, music, scratch card, countdown, scroll reveals and petals.
 * Client content lives in config.js.
 */

(function () {
  "use strict";

  const config = window.INVITATION_CONFIG;

  if (!config) {
    throw new Error("Invitation config was not loaded. Check assets/js/config.js.");
  }

  const select = (selector, root = document) => root.querySelector(selector);
  const selectAll = (selector, root = document) => [...root.querySelectorAll(selector)];

  function getValue(path) {
    return path.split(".").reduce((value, key) => value?.[key], config);
  }

  function createElement(tagName, className, text) {
    const element = document.createElement(tagName);

    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;

    return element;
  }

  function applyConfig() {
    document.title = config.site.title;

    const description = select('meta[name="description"]');
    const ogTitle = select('meta[property="og:title"]');
    const ogDescription = select('meta[property="og:description"]');

    description?.setAttribute("content", config.site.description);
    ogTitle?.setAttribute("content", config.site.title);
    ogDescription?.setAttribute("content", config.site.description);

    const root = document.documentElement;

    Object.entries(config.theme).forEach(([name, value]) => {
      root.style.setProperty(`--${name}`, value);
    });

    selectAll("[data-bind]").forEach((element) => {
      const value = getValue(element.dataset.bind);
      element.textContent = value ?? "";
    });

    select("#groomName").textContent = config.groom.name;
    select("#welcomeSignature").textContent = config.groom.name;
    select("#closingNames").textContent = config.groom.name;

    select("#closingDetails").textContent =
      `${config.engagement.date} · ${config.venue.name}`;

    select("#mapLink").href = config.venue.mapUrl;

    const phone = select("#contactPhone");
    if (phone) {
      phone.href = `tel:${config.contact.tel}`;
      phone.textContent = config.contact.phone;
    }

    const audio = select("#backgroundMusic");
    audio.src = config.media.music;
    audio.load();

    const video = select("#introVideo");
    const videoSource = select("#introVideoSource");

    if (video && videoSource) {
      video.poster = config.media.introPoster;
      videoSource.src = config.media.introVideo;
      video.load();
    }
  }

  function updateMusicControl() {
    const audio = select("#backgroundMusic");
    const button = select("#musicToggle");
    const label = select("#musicLabel");
    const playing = !audio.paused;

    button.classList.toggle("is-playing", playing);
    button.setAttribute(
      "aria-label",
      playing ? "Pause background music" : "Play background music",
    );
    label.textContent = playing ? "Music" : "Music";
  }

  function initializeOpening() {
    const hero = select("#hero");
    const video = select("#introVideo");
    const videoSource = select("#introVideoSource");
    const audio = select("#backgroundMusic");
    const tapHint = select("#tapHint");

    let ready = false;
    let opened = false;
    let revealed = false;

    window.scrollTo(0, 0);

    const videoFile = videoSource?.getAttribute("src") || video?.getAttribute("src") || "";
    const audioFile = audio?.getAttribute("src") || "";
    let readyTimer;

    function markReady() {
      if (ready) return;
      ready = true;
      window.clearTimeout(readyTimer);
      hero.classList.remove("is-loading");
      hero.setAttribute("aria-label", "Tap to open the engagement invitation");
      if (tapHint) tapHint.textContent = "Tap to open";
    }

    /*
     * Download the full video and music before unlocking the tap button.
     * This keeps playback smooth on slow connections.
     */
    async function prefetch(url) {
      if (!url) return null;

      try {
        const response = await fetch(url, { cache: "force-cache" });
        if (!response.ok) return null;
        const blob = await response.blob();
        return URL.createObjectURL(blob);
      } catch {
        return null;
      }
    }

    const windowLoaded = new Promise((resolve) => {
      if (document.readyState === "complete") resolve();
      else window.addEventListener("load", resolve, { once: true });
    });

    const mediaReady = Promise.all([
      prefetch(videoFile).then((blobUrl) => {
        if (!blobUrl || !video) return;
        if (videoSource) videoSource.src = blobUrl;
        else video.src = blobUrl;
        video.load();
      }),
      prefetch(audioFile).then((blobUrl) => {
        if (blobUrl && audio) audio.src = blobUrl;
      }),
    ]);

    Promise.all([mediaReady, windowLoaded])
      .catch(() => undefined)
      .finally(markReady);

    /* Never lock guests out forever if the connection is broken */
    readyTimer = window.setTimeout(markReady, 45000);

    function revealContent() {
      if (revealed) return;
      revealed = true;
      hero.classList.add("content-revealed");
      document.body.classList.remove("intro-locked");
      hero.classList.remove("is-loading");
    }

    function openInvitation() {
      if (!ready || opened) return;
      opened = true;

      hero.classList.remove("is-closed");
      hero.classList.add("is-open");
      hero.removeAttribute("role");
      hero.removeAttribute("aria-label");
      hero.tabIndex = -1;

      audio?.play()
        .then(updateMusicControl)
        .catch(updateMusicControl);

      if (video) {
        video.play().catch(() => undefined);
        video.addEventListener("ended", revealContent, { once: true });
        video.addEventListener("error", revealContent, { once: true });
        window.setTimeout(revealContent, 8300);
      } else {
        window.setTimeout(revealContent, 700);
      }
    }

    hero.addEventListener("click", openInvitation);

    hero.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") openInvitation();
    });

    select(".scroll-cue")?.addEventListener("click", (event) => {
      event.stopPropagation();
    });
  }

  function initializeMusic() {
    const audio = select("#backgroundMusic");
    const button = select("#musicToggle");

    button.addEventListener("click", async (event) => {
      event.stopPropagation();

      if (audio.paused) {
        try {
          await audio.play();
        } catch {
          // Playback can fail if the music file is missing.
        }
      } else {
        audio.pause();
      }

      updateMusicControl();
    });

    audio.addEventListener("play", updateMusicControl);
    audio.addEventListener("pause", updateMusicControl);

    updateMusicControl();
  }

  function initializeRevealAnimations() {
    const revealElements = selectAll(".reveal");

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      revealElements.forEach((element) => element.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;

          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.13 },
    );

    revealElements.forEach((element) => observer.observe(element));
  }

  function initializeScratchCard() {
    const canvas = select("#scratchCanvas");
    const card = select("#scratchCard");
    const heading = select("#scratchHeading");
    const note = select("#scratchNote");

    if (!canvas || !card) return;

    let drawing = false;
    let revealed = false;
    let lastCheck = 0;

    function prepareCanvas() {
      if (revealed || !canvas.isConnected) return;

      const rect = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const context = canvas.getContext("2d", { willReadFrequently: true });

      canvas.width = Math.round(rect.width * ratio);
      canvas.height = Math.round(rect.height * ratio);

      context.setTransform(ratio, 0, 0, ratio, 0, 0);

      const width = rect.width;
      const height = rect.height;

      /* Warm ivory base */
      const gradient = context.createLinearGradient(0, 0, width, height);
      const styles = getComputedStyle(document.documentElement);
      const beige = styles.getPropertyValue("--beige").trim() || "#F3EBDD";
      const goldSoft = styles.getPropertyValue("--gold-soft").trim() || "#E7D8BC";
      const gold = styles.getPropertyValue("--gold").trim() || "#B4883F";

      gradient.addColorStop(0, beige);
      gradient.addColorStop(0.45, goldSoft);
      gradient.addColorStop(0.72, "#DCC49A");
      gradient.addColorStop(1, beige);

      context.globalCompositeOperation = "source-over";
      context.globalAlpha = 1;
      context.fillStyle = gradient;
      context.fillRect(0, 0, width, height);

      /* Soft shimmer */
      const shimmer = context.createLinearGradient(0, 0, width, height);
      shimmer.addColorStop(0, "rgba(255,255,255,0)");
      shimmer.addColorStop(0.35, "rgba(255,255,255,0.16)");
      shimmer.addColorStop(0.5, "rgba(255,255,255,0.3)");
      shimmer.addColorStop(0.65, "rgba(255,255,255,0.14)");
      shimmer.addColorStop(1, "rgba(255,255,255,0)");

      context.fillStyle = shimmer;
      context.fillRect(0, 0, width, height);

      /* Fine gold glitter */
      const glitterCount = Math.min(1100, Math.round((width * height) / 120));

      for (let i = 0; i < glitterCount; i += 1) {
        const x = Math.random() * width;
        const y = Math.random() * height;
        const size = 0.25 + Math.random() * 1.15;
        const brightness = 0.15 + Math.random() * 0.5;

        context.globalAlpha = brightness;
        context.fillStyle = Math.random() > 0.18 ? gold : "#FFFFFF";

        context.beginPath();
        context.arc(x, y, size, 0, Math.PI * 2);
        context.fill();
      }

      /* Bright sparkles */
      const sparkleCount = Math.max(20, Math.round(width / 12));

      for (let i = 0; i < sparkleCount; i += 1) {
        const x = Math.random() * width;
        const y = Math.random() * height;
        const size = 1 + Math.random() * 2.1;

        context.globalAlpha = 0.3 + Math.random() * 0.45;
        context.strokeStyle = Math.random() > 0.25 ? gold : "#FFFFFF";
        context.lineWidth = 0.55;

        context.beginPath();
        context.moveTo(x - size, y);
        context.lineTo(x + size, y);
        context.moveTo(x, y - size);
        context.lineTo(x, y + size);
        context.stroke();
      }

      /* Fine paper texture */
      for (let i = 0; i < 350; i += 1) {
        const x = Math.random() * width;
        const y = Math.random() * height;

        context.globalAlpha = 0.06 + Math.random() * 0.1;
        context.fillStyle = "#FFFFFF";
        context.fillRect(
          x,
          y,
          Math.random() * 0.7 + 0.15,
          Math.random() * 0.7 + 0.15,
        );
      }

      context.globalAlpha = 1;

      /* Scratching mode */
      context.globalCompositeOperation = "destination-out";
      context.lineCap = "round";
      context.lineJoin = "round";
      context.lineWidth = 42;
    }

    function pointerPosition(event) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      };
    }

    function beginScratch(event) {
      if (revealed) return;

      drawing = true;
      canvas.setPointerCapture(event.pointerId);

      const position = pointerPosition(event);
      const context = canvas.getContext("2d", { willReadFrequently: true });

      context.beginPath();
      context.moveTo(position.x, position.y);
    }

    function continueScratch(event) {
      if (!drawing || revealed) return;

      const position = pointerPosition(event);
      const context = canvas.getContext("2d", { willReadFrequently: true });

      context.lineTo(position.x, position.y);
      context.stroke();

      const now = performance.now();
      if (now - lastCheck > 140) {
        lastCheck = now;
        if (scratchCompletion(context) > 0.42) finishReveal();
      }
    }

    function scratchCompletion(context) {
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      let transparentSamples = 0;
      let totalSamples = 0;

      for (let alphaIndex = 3; alphaIndex < pixels.length; alphaIndex += 256) {
        totalSamples += 1;
        if (pixels[alphaIndex] < 30) transparentSamples += 1;
      }

      return transparentSamples / totalSamples;
    }

    function finishReveal() {
      if (revealed) return;

      revealed = true;
      drawing = false;

      card.classList.add("is-revealed", "is-visible");
      if (heading) heading.textContent = "The date is set";
      if (note) note.textContent = "We would be delighted to celebrate with you.";
      canvas.remove();
      createPetalShower();
    }

    canvas.addEventListener("pointerdown", beginScratch);
    canvas.addEventListener("pointermove", continueScratch);
    canvas.addEventListener("pointerup", () => {
      drawing = false;
    });
    canvas.addEventListener("pointercancel", () => {
      drawing = false;
    });
    canvas.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") finishReveal();
    });

    prepareCanvas();
    window.addEventListener("resize", prepareCanvas);
  }

  function createPetalShower() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    document.querySelector(".petal-shower")?.remove();

    const shower = createElement("div", "petal-shower");
    shower.setAttribute("aria-hidden", "true");

    const rootStyles = getComputedStyle(document.documentElement);

    const gold = rootStyles.getPropertyValue("--gold").trim() || "#B4883F";
    const blush = rootStyles.getPropertyValue("--blush").trim() || "#CFA3A0";
    const beige = rootStyles.getPropertyValue("--beige").trim() || "#F3EBDD";

    const colors = [gold, blush, beige, gold, blush, gold];

    const shapes = [
      "80% 20% 70% 30% / 65% 35% 65% 35%",
      "70% 30% 85% 15% / 55% 45% 70% 30%",
      "90% 10% 60% 40% / 70% 30% 80% 20%",
      "60% 40% 75% 25% / 80% 20% 60% 40%",
    ];

    const random = (min, max) => Math.random() * (max - min) + min;
    const randomItem = (items) => items[Math.floor(Math.random() * items.length)];

    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    const petalCount = Math.min(60, Math.max(38, Math.round(viewportWidth / 9)));
    const petals = [];

    for (let index = 0; index < petalCount; index += 1) {
      const element = createElement("i");
      const size = random(7, 14);

      const x = random(-25, viewportWidth + 25);
      const y = random(-100, -25);

      const rotation = random(0, 360);
      const rotationX = random(0, 360);
      const rotationY = random(0, 360);
      const scale = random(0.65, 1.2);

      element.style.width = `${size}px`;
      element.style.height = `${size * random(1.2, 1.7)}px`;
      element.style.background = randomItem(colors);
      element.style.borderRadius = randomItem(shapes);
      element.style.opacity = "0";
      element.style.transform = `
        translate3d(${x}px, ${y}px, 0)
        rotate(${rotation}deg)
        rotateX(${rotationX}deg)
        rotateY(${rotationY}deg)
        scale(${scale})
      `;

      shower.append(element);

      petals.push({
        element,
        x,
        y,
        vx: random(-30, 30),
        vy: random(65, 120),
        gravity: random(12, 26),
        wind: random(-8, 8),
        sway: random(15, 55),
        swaySpeed: random(1.4, 3.5),
        swayPhase: random(0, Math.PI * 2),
        rotation,
        rotationX,
        rotationY,
        spin: random(-220, 220),
        spinX: random(-190, 190),
        spinY: random(-260, 260),
        scale,
        baseOpacity: random(0.55, 0.9),
        delay: random(0, 700),
        lifetime: random(5800, 8600),
      });
    }

    document.body.append(shower);

    let startTime = null;
    let previousTime = null;

    function animate(currentTime) {
      if (startTime === null) {
        startTime = currentTime;
        previousTime = currentTime;
      }

      const elapsed = currentTime - startTime;
      const delta = Math.min((currentTime - previousTime) / 1000, 0.032);

      previousTime = currentTime;

      petals.forEach((petal) => {
        if (elapsed < petal.delay) {
          petal.element.style.opacity = "0";
          return;
        }

        const age = elapsed - petal.delay;

        if (age >= petal.lifetime) {
          petal.element.style.display = "none";
          return;
        }

        const time = age / 1000;

        petal.vy += petal.gravity * delta;
        petal.vx += Math.sin(time * 0.75 + petal.swayPhase) * petal.wind * delta;

        petal.x += petal.vx * delta;
        petal.y += petal.vy * delta;

        petal.rotation += petal.spin * delta;
        petal.rotationX += petal.spinX * delta;
        petal.rotationY += petal.spinY * delta;

        const sway = Math.sin(time * petal.swaySpeed + petal.swayPhase) * petal.sway;
        const flutterY =
          Math.sin(time * petal.swaySpeed * 2.2 + petal.swayPhase) * 5;

        const flip =
          0.35 +
          Math.abs(Math.cos(time * petal.swaySpeed * 1.8 + petal.swayPhase)) * 0.65;

        const fadeInDuration = 250;
        let opacity = petal.baseOpacity * Math.min(1, age / fadeInDuration);

        const fadeStart = viewportHeight * 0.82;

        if (petal.y > fadeStart) {
          const bottomFade =
            1 - (petal.y - fadeStart) / (viewportHeight + 100 - fadeStart);
          opacity *= Math.max(0, bottomFade);
        }

        if (age > petal.lifetime * 0.82) {
          const lifeFade =
            1 - (age - petal.lifetime * 0.82) / (petal.lifetime * 0.18);
          opacity *= Math.max(0, lifeFade);
        }

        petal.element.style.opacity = Math.max(0, opacity);
        petal.element.style.transform = `
          translate3d(${petal.x + sway}px, ${petal.y + flutterY}px, 0)
          rotate(${petal.rotation}deg)
          rotateX(${petal.rotationX}deg)
          rotateY(${petal.rotationY}deg)
          scale(${petal.scale})
          scaleX(${flip})
        `;

        if (petal.y > viewportHeight + 120) {
          petal.element.style.display = "none";
        }
      });

      if (elapsed < 10000) {
        requestAnimationFrame(animate);
      } else {
        shower.remove();
      }
    }

    requestAnimationFrame(animate);
  }

  function initializeCountdown() {
    const targetDate = new Date(config.engagement.isoDate).getTime();

    function updateCountdown() {
      const difference = Math.max(0, targetDate - Date.now());
      const values = {
        countdownDays: Math.floor(difference / 86400000),
        countdownHours: Math.floor((difference / 3600000) % 24),
        countdownMinutes: Math.floor((difference / 60000) % 60),
        countdownSeconds: Math.floor((difference / 1000) % 60),
      };

      Object.entries(values).forEach(([id, value]) => {
        const element = select(`#${id}`);
        if (element) element.textContent = String(value).padStart(2, "0");
      });
    }

    updateCountdown();
    window.setInterval(updateCountdown, 1000);
  }

  function initialize() {
    applyConfig();
    initializeOpening();
    initializeMusic();
    initializeRevealAnimations();
    initializeScratchCard();
    initializeCountdown();
  }

  document.addEventListener("DOMContentLoaded", initialize);
})();
