// public/js/guide.js
// ═══════════════════════════════════════════════════════════════════════════════
// Interactive onboarding tour using Intro.js
// • Pulls all text from window.t() so language switching works instantly
// • Auto-starts once per user (tracked via localStorage key)
// • Can be re-triggered any time via the "Help" button in the sidebar
// ═══════════════════════════════════════════════════════════════════════════════

const GUIDE_SEEN_KEY = 'studyai_guide_seen';

// ── Build step definitions from current language ──────────────────────────────
function buildSteps() {
  return [
    // Step 1 — Sidebar overview
    {
      element:  document.getElementById('sidebar'),
      intro:    window.t('guide_step1_text'),
      position: 'right',
      title:    window.t('guide_step1_title'),
    },
    // Step 2 — Navigation links
    {
      element:  document.querySelector('.sidebar-nav'),
      intro:    window.t('guide_step2_text'),
      position: 'right',
      title:    window.t('guide_step2_title'),
    },
    // Step 3 — Quick Add Task button (topbar)
    {
      element:  document.getElementById('quickAddBtn'),
      intro:    window.t('guide_step3_text'),
      position: 'bottom',
      title:    window.t('guide_step3_title'),
    },
    // Step 4 — Language & Theme toggles
    {
      element:  document.querySelector('.sidebar-controls'),
      intro:    window.t('guide_step4_text'),
      position: 'right',
      title:    window.t('guide_step4_title'),
    },
    // Step 5 — AI Assistant nav item
    {
      element:  document.getElementById('navAI'),
      intro:    window.t('guide_step5_text'),
      position: 'right',
      title:    window.t('guide_step5_title'),
    },
    // Step 6 — User card / logout
    {
      element:  document.querySelector('.user-card'),
      intro:    window.t('guide_step6_text'),
      position: 'right',
      title:    window.t('guide_step6_title'),
    },
  ];
}

// ── Create an introJs instance with StudyAI dark-mode options ─────────────────
function createIntro() {
  return introJs().setOptions({
    steps:              buildSteps(),
    showProgress:       true,
    showBullets:        true,
    showStepNumbers:    false,
    scrollToElement:    true,
    disableInteraction: false,
    exitOnOverlayClick: false,
    nextLabel:          window.t('guide_next'),
    prevLabel:          window.t('guide_prev'),
    doneLabel:          window.t('guide_done'),
    skipLabel:          window.t('guide_skip'),
    // Keep overlay semi-transparent so the UI is visible beneath
    overlayOpacity:     0.55,
    tooltipClass:       'studyai-tooltip',
    highlightClass:     'studyai-highlight',
  });
}

// ── Start the guide ───────────────────────────────────────────────────────────
window.startGuide = function(auto = false) {
  // If auto-start and the user has already seen it, skip
  if (auto && localStorage.getItem(GUIDE_SEEN_KEY)) return;

  const intro = createIntro();

  intro.oncomplete(function() {
    localStorage.setItem(GUIDE_SEEN_KEY, '1');
    window.toast?.success(window.t('guide_finished'));
  });

  intro.onexit(function() {
    localStorage.setItem(GUIDE_SEEN_KEY, '1');
  });

  intro.start();
};

// ── Reset guide (lets user see it again) ──────────────────────────────────────
window.resetGuide = function() {
  localStorage.removeItem(GUIDE_SEEN_KEY);
};

// ── Auto-start once per session after the dashboard is fully loaded ───────────
// Called from bootstrapApp() in app.js after the view has rendered
window.maybeAutoStartGuide = function() {
  // Small delay so the DOM elements (sidebar, topbar) are fully painted
  setTimeout(() => window.startGuide(true), 800);
};
