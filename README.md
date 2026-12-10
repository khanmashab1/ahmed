# Ahmed Ali Khan — Engagement Invitation

A complete, self-contained digital engagement invitation with a white-and-gold theme, a video door intro, and a friends-focused layout.

## Features

- **Fast Opening**: Only the compressed intro video (~1.1 MB) is buffered, with a live download percentage, and the button unlocks within 7 seconds even on very slow connections. Music streams in the background after the tap.
- **Video Hero**: A tap-to-open door video leads into the invitation. The poster image stays visible until the first video frame plays, then cross-fades away.
- **Qur'anic Verse**: Surah Ar-Rum 30:21, with Arabic, translation, and reference.
- **Scratch-to-Reveal Date**: An interactive canvas that reveals the engagement date with a petal celebration, plus a one-tap "Add to Calendar" (.ics) download.
- **Live Countdown**: Days, hours, minutes, and seconds until the engagement, kept on one row on every screen size.
- **Venue & Maps**: Sangam Marquee details with a direct Google Maps button, a tap-to-call RSVP link, and a WhatsApp RSVP button.
- **Background Music**: Starts when the invitation opens, with an on-screen play/pause toggle.
- **Fully Local**: All media, music, and web fonts are bundled in the repository; no external requests are required.

## File Structure

```text
.
├── index.html                  # The invitation page
├── favicon.svg                 # Site icon
├── og-image.jpg                # Social sharing image
├── assets/
│   ├── css/
│   │   ├── engagement.css      # Theme, layout, and animations
│   │   └── fonts.css           # Self-hosted font definitions
│   ├── fonts/                  # WOFF2 font files
│   └── js/
│       ├── config.js           # All content, dates, links, and colors
│       └── app.js              # Opening gate, scratch card, countdown, effects
└── media/
    ├── intro-optimized.mp4     # Compressed door intro video (720x1280, used by the page)
    ├── intro-placeholder.mp4   # Original full-quality source video
    ├── intro-placeholder.webp  # Intro poster image
    └── music-placeholder.mp3   # Background music
```

## Customize

Everything guest-facing lives in **`assets/js/config.js`**:

```javascript
window.INVITATION_CONFIG = {
  site: { title: "...", description: "..." },
  groom: { name: "Ahmed Ali Khan" },
  copy: {
    welcomeLine: "TOGETHER WITH THEIR FAMILIES\n...",
    welcomeTitle: "A Blessed Engagement Celebration",
    // ...
  },
  ayat: { arabic: "...", translation: "...", reference: "Surah Ar-Rum · 30:21" },
  engagement: {
    isoDate: "2026-12-12T19:00:00+05:00", // drives the countdown
    date: "Saturday, December 12, 2026",
    time: "07:00 PM",
  },
  media: {
    introVideo: "./media/intro-optimized.mp4",
    introPoster: "./media/intro-placeholder.webp",
    music: "./media/music-placeholder.mp3",
  },
  venue: { name: "...", address: "...", mapUrl: "..." },
  contact: { label: "For RSVP", phone: "...", tel: "..." },
  theme: { background: "...", surface: "...", ink: "...", gold: "...", /* ... */ },
};
```

To swap media, replace the files in `media/` (or point `config.media` at new paths). Keep the intro video compressed (720x1280, H.264, `+faststart`) so the opening gate unlocks quickly; the source 1080x1920 file can stay in `media/` as a master.

## Run Locally

```bash
python -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000). A local server is recommended so the browser can preload the video and music reliably.
