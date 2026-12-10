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

    const whatsapp = select("#whatsappLink");
    if (whatsapp) {
      whatsapp.href =
        config.contact.whatsapp ||
        `https://wa.me/${config.contact.tel.replace(/[^\d]/g, "")}`;
    }

    const audio = select("#backgroundMusic");
    audio.src = config.media.music;
    audio.load();

    const video = select("#introVideo");
    const videoSource = select("#introVideoSource");
    const poster = select("#doorPoster");

    if (video && videoSource) {
      video.poster = config.media.introPoster;
      videoSource.src = config.media.introVideo;
      video.load();
    }

    if (poster) poster.src = config.media.introPoster;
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
    const poster = select("#doorPoster");
    const tapHint = select("#tapHint");

    let ready = false;
    let opened = false;
    let revealed = false;

    window.scrollTo(0, 0);

    const videoFile =
      config.media?.introVideo ||
      videoSource?.getAttribute("src") ||
      video?.getAttribute("src") ||
      "";

    const controller = new AbortController();
    let fallbackTimer;

    function markReady() {
      if (ready) return;
      ready = true;
      window.clearTimeout(fallbackTimer);
      hero.classList.remove("is-loading");
      hero.setAttribute("aria-label", "Tap to open the engagement invitation");
      if (tapHint) tapHint.textContent = "Tap to open";
    }

    function setProgress(percent) {
      if (tapHint && !ready) tapHint.textContent = `Loading ${percent}%`;
    }

    function fadePoster() {
      poster?.classList.add("fade-out");
    }

    /* Music streams in the background after the tap instead of blocking it. */
    if (audio) audio.preload = "metadata";

    /*
     * Never lock guests out for long on a slow connection. The budget counts
     * from navigation start, so slow-loading page assets cannot add to it.
     */
    const gateMsLeft = Math.max(1500, 7000 - performance.now());
    fallbackTimer = window.setTimeout(markReady, gateMsLeft);

    /*
     * Stream only the intro video so the button can show live download
     * progress, then play it from memory for lag-free playback.
     */
    async function bufferVideo() {
      if (!video || !videoFile) {
        markReady();
        return;
      }

      try {
        setProgress(0);

        const response = await fetch(videoFile, {
          cache: "force-cache",
          signal: controller.signal,
        });

        if (!response.ok || !response.body) throw new Error("Stream unsupported");

        const total = Number(response.headers.get("Content-Length")) || 0;
        const reader = response.body.getReader();
        const chunks = [];
        let received = 0;

        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;

          chunks.push(value);
          received += value.length;

          if (total > 0) {
            setProgress(Math.min(100, Math.round((received / total) * 100)));
          }
        }

        if (controller.signal.aborted) return;

        const blobUrl = URL.createObjectURL(new Blob(chunks, { type: "video/mp4" }));

        if (videoSource) videoSource.src = blobUrl;
        else video.src = blobUrl;

        video.load();
        markReady();
      } catch {
        /* Let the browser buffer the file itself if streaming fails. */
        markReady();
      }
    }

    bufferVideo();

    function revealContent() {
      if (revealed) return;
      revealed = true;
      hero.classList.add("content-revealed");
      document.body.classList.remove("intro-locked");
      hero.classList.remove("is-loading");
      fadePoster();
    }

    function openInvitation() {
      if (!ready || opened) return;
      opened = true;

      /* Stop the progress download; the video element streams from here. */
      controller.abort();

      hero.classList.remove("is-closed");
      hero.classList.add("is-open");
      hero.removeAttribute("role");
      hero.removeAttribute("aria-label");
      hero.tabIndex = -1;

      audio?.play()
        .then(updateMusicControl)
        .catch(updateMusicControl);

      if (video) {
        video.addEventListener("playing", fadePoster, { once: true });
        video.addEventListener("ended", revealContent, { once: true });
        video.addEventListener("error", revealContent, { once: true });

        video.play().catch(() => {
          fadePoster();
          revealContent();
        });

        window.setTimeout(revealContent, 8300);
      } else {
        fadePoster();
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

    if (window.location.search.includes("preview=open")) {
      hero.classList.remove("is-closed", "is-loading");
      hero.classList.add("is-open", "content-revealed");
      document.body.classList.remove("intro-locked");
      document.querySelectorAll(".reveal").forEach((element) => {
        element.classList.add("is-visible");
      });
      select("#dateActions")?.removeAttribute("hidden");

      const scrollTarget = new URLSearchParams(window.location.search).get("scrollto");
      if (scrollTarget) {
        const target = document.querySelector(scrollTarget);
        if (target) {
          document.documentElement.style.scrollBehavior = "auto";
          window.scrollTo(0, target.offsetTop);
        }
      }
    }
  }

  function escapeIcs(value) {
    return String(value ?? "")
      .replace(/\\/g, "\\\\")
      .replace(/;/g, "\\;")
      .replace(/,/g, "\\,")
      .replace(/\r?\n/g, "\\n");
  }

  function initializeCalendar() {
    const button = select("#addToCalendarBtn");
    const calendar = config.calendar;

    if (!button || !calendar) return;

    button.addEventListener("click", (event) => {
      event.preventDefault();

      const stamp = new Date()
        .toISOString()
        .replace(/[-:]/g, "")
        .replace(/\.\d{3}Z$/, "Z");

      const lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Ahmed Ali Khan Engagement//EN",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        "BEGIN:VTIMEZONE",
        `TZID:${calendar.timezone}`,
        "BEGIN:STANDARD",
        "DTSTART:19700101T000000",
        "TZOFFSETFROM:+0500",
        "TZOFFSETTO:+0500",
        "TZNAME:PKT",
        "END:STANDARD",
        "END:VTIMEZONE",
        "BEGIN:VEVENT",
        `UID:ahmed-engagement-${calendar.start}@invitation`,
        `DTSTAMP:${stamp}`,
        `DTSTART;TZID=${calendar.timezone}:${calendar.start}`,
        `DTEND;TZID=${calendar.timezone}:${calendar.end}`,
        `SUMMARY:${escapeIcs(calendar.title)}`,
        `DESCRIPTION:${escapeIcs(calendar.description)}`,
        `LOCATION:${escapeIcs(calendar.location)}`,
        "END:VEVENT",
        "END:VCALENDAR",
      ];

      const blob = new Blob([`${lines.join("\r\n")}\r\n`], {
        type: "text/calendar;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = calendar.filename || "engagement-invitation.ics";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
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

    const BASE = 220;
    const center = BASE / 2;
    const brushRadius = 26;

    let drawing = false;
    let revealed = false;
    let lastCheck = 0;

    /* Draw the scalloped brushed-gold wax seal */
    function drawWaxSeal(context) {
      context.clearRect(0, 0, BASE, BASE);
      context.globalCompositeOperation = "source-over";
      context.globalAlpha = 1;

      /* Organic scalloped outer edge */
      const goldGradient = context.createLinearGradient(20, 20, BASE - 20, BASE - 20);
      goldGradient.addColorStop(0, "#E6C88A");
      goldGradient.addColorStop(0.3, "#C59B48");
      goldGradient.addColorStop(0.55, "#F0D79E");
      goldGradient.addColorStop(0.8, "#A2732C");
      goldGradient.addColorStop(1, "#D4AF5A");

      context.beginPath();
      const lobes = 10;
      const baseRadius = 96;

      for (let step = 0; step <= 360; step += 1) {
        const radians = (step * Math.PI) / 180;
        const wobble =
          Math.sin(radians * lobes) * 2.4 + Math.cos(radians * 4) * 1.4;
        const radius = baseRadius + wobble;
        const x = center + radius * Math.cos(radians);
        const y = center + radius * Math.sin(radians);

        if (step === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }

      context.closePath();
      context.fillStyle = goldGradient;
      context.fill();

      /* Wax speckle texture */
      context.save();
      context.clip();

      for (let i = 0; i < 150; i += 1) {
        context.globalAlpha = 0.05 + Math.random() * 0.12;
        context.fillStyle = Math.random() > 0.5 ? "#FFF6DF" : "#7A5418";
        context.beginPath();
        context.arc(
          Math.random() * BASE,
          Math.random() * BASE,
          0.4 + Math.random() * 1.2,
          0,
          Math.PI * 2,
        );
        context.fill();
      }

      context.restore();
      context.globalAlpha = 1;

      /* Raised wax rim bevel */
      context.lineWidth = 4;
      context.strokeStyle = "rgba(255, 245, 220, 0.55)";
      context.stroke();

      /* Recessed seal rings */
      context.beginPath();
      context.arc(center, center, 76, 0, Math.PI * 2);
      context.lineWidth = 2;
      context.strokeStyle = "rgba(92, 62, 18, 0.4)";
      context.stroke();

      context.beginPath();
      context.arc(center, center, 70, 0, Math.PI * 2);
      context.lineWidth = 1;
      context.setLineDash([3, 3]);
      context.strokeStyle = "rgba(92, 62, 18, 0.35)";
      context.stroke();
      context.setLineDash([]);

      /* Embossed swipe icon */
      context.strokeStyle = "#5C3E12";
      context.fillStyle = "#5C3E12";
      context.lineWidth = 2;
      context.lineCap = "round";

      context.beginPath();
      context.arc(center, center - 16, 17, Math.PI * 1.15, Math.PI * 1.85);
      context.stroke();

      context.beginPath();
      context.moveTo(center - 15, center - 25);
      context.lineTo(center - 11, center - 30);
      context.lineTo(center - 7, center - 24);
      context.stroke();

      context.font = 'bold 11px "DM Sans", sans-serif';
      context.textAlign = "center";
      context.fillText("✦", center - 30, center - 20);
      context.fillText("✦", center + 30, center - 14);

      /* Embossed RUB TO REVEAL typography */
      context.font = '700 14px "DM Sans", sans-serif';
      context.textAlign = "center";
      context.textBaseline = "middle";

      context.fillStyle = "rgba(255, 248, 228, 0.5)";
      context.fillText("RUB TO", center, center + 14);
      context.fillText("REVEAL", center, center + 31);

      context.fillStyle = "#5C3E12";
      context.fillText("RUB TO", center, center + 13);
      context.fillText("REVEAL", center, center + 30);

      /* Switch to scratch-erase mode */
      context.globalCompositeOperation = "destination-out";
      context.lineCap = "round";
      context.lineJoin = "round";
      context.lineWidth = brushRadius * 2;
    }

    function prepareCanvas() {
      if (revealed || !canvas.isConnected) return;

      const rect = canvas.getBoundingClientRect();

      if (!rect.width) {
        window.requestAnimationFrame(prepareCanvas);
        return;
      }

      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const context = canvas.getContext("2d", { willReadFrequently: true });
      const unit = (rect.width * ratio) / BASE;

      canvas.width = Math.round(rect.width * ratio);
      canvas.height = Math.round(rect.height * ratio);

      context.setTransform(unit, 0, 0, unit, 0, 0);
      drawWaxSeal(context);
    }

    function pointerPosition(event) {
      const rect = canvas.getBoundingClientRect();
      const scale = BASE / rect.width;

      return {
        x: (event.clientX - rect.left) * scale,
        y: (event.clientY - rect.top) * scale,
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
      context.arc(position.x, position.y, brushRadius, 0, Math.PI * 2);
      context.fill();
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
      canvas.classList.add("is-revealed");

      if (heading) heading.textContent = "The date is set";
      if (note) note.textContent = "We would be delighted to celebrate with you.";

      const dateActions = select("#dateActions");
      if (dateActions) dateActions.hidden = false;

      window.setTimeout(() => canvas.remove(), 650);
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
        if (!element) return;

        const next = String(value).padStart(2, "0");
        if (element.textContent === next) return;

        element.textContent = next;
        element.classList.remove("tick");
        void element.offsetWidth;
        element.classList.add("tick");
      });
    }

    updateCountdown();
    window.setInterval(updateCountdown, 1000);
  }

  function initialize() {
    applyConfig();
    initializeOpening();
    initializeMusic();
    initializeCalendar();
    initializeRevealAnimations();
    initializeScratchCard();
    initializeCountdown();
  }

  document.addEventListener("DOMContentLoaded", initialize);
})();
