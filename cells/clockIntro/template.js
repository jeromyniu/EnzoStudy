cellTemplates.clockIntro = `
<section class="lecture-page card" aria-label="认识钟表">
  <div class="clock-page clock-page--no-ring" id="clock-page">
    <div class="clock-stage">
      <div class="clock" id="clock" role="group" aria-label="钟面"></div>
      <p class="ten-total clock-readout" id="clock-readout" aria-hidden="true">太阳 · 早上 7 时 · 吃早饭</p>
      <p class="visually-hidden" id="clock-live" aria-live="polite"></p>
      <div class="clock-ring-wrap" id="clock-ring-wrap" hidden>
        <div class="clock-band" id="clock-band"></div>
        <svg class="clock-event-links" id="clock-event-links" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"></svg>
        <div class="clock-events" id="clock-events" role="group" aria-label="一天里的生活">
        <button class="clock-event clock-event--sky" type="button" data-event="sunrise" aria-pressed="false">
          <svg class="clock-event-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 18h16"></path>
            <path d="M7 18a5 5 0 0 1 10 0"></path>
            <path d="M12 4v5M9.5 6.5L12 4l2.5 2.5"></path>
            <path d="M5 10l1.5 1.5M19 10l-1.5 1.5"></path>
          </svg>
          <span class="visually-hidden">日出</span>
        </button>
        <button class="clock-event" type="button" data-event="breakfast" aria-pressed="false">
          <svg class="clock-event-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M3.5 9.5 5.5 6h4.5l2 3.5v9.5h-8.5z"></path>
            <path d="M3.5 9.5h8.5M9 6v13"></path>
            <path d="M14.5 10.5a2 2 0 0 1 2-2h1.5a2 2 0 0 1 2 2v6.5a2 2 0 0 1-2 2h-1.5a2 2 0 0 1-2-2z"></path>
            <path d="M16 12.5h2.5"></path>
          </svg>
          <span class="visually-hidden">早饭</span>
        </button>
        <button class="clock-event" type="button" data-event="lunch" aria-pressed="false">
          <svg class="clock-event-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 13h15a7.5 7.5 0 0 1-15 0z"></path>
            <path d="M15 4l3.5 7M17.5 3.5l2.5 7.5"></path>
          </svg>
          <span class="visually-hidden">午饭</span>
        </button>
        <button class="clock-event" type="button" data-event="school" aria-pressed="false">
          <svg class="clock-event-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M7 9a5 5 0 0 1 10 0v10H7z"></path>
            <path d="M10 6V5a2 2 0 0 1 4 0v1M9.5 13h5v3h-5z"></path>
          </svg>
          <span class="visually-hidden">上学</span>
        </button>
        <button class="clock-event clock-event--sky" type="button" data-event="sunset" aria-pressed="false">
          <svg class="clock-event-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 18h16"></path>
            <path d="M7 18a5 5 0 0 1 10 0"></path>
            <path d="M12 10V5M9.5 7.5L12 10l2.5-2.5"></path>
            <path d="M5 10l1.5 1.5M19 10l-1.5 1.5"></path>
          </svg>
          <span class="visually-hidden">日落</span>
        </button>
        <button class="clock-event" type="button" data-event="dinner" aria-pressed="false">
          <svg class="clock-event-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 13h16a8 8 0 0 1-16 0z"></path>
            <path d="M9 9c0-1 .8-1.4.8-2.4S9 5.4 9 4.6M14 9c0-1 .8-1.4.8-2.4S14 5.4 14 4.6"></path>
          </svg>
          <span class="visually-hidden">晚饭</span>
        </button>
        <button class="clock-event" type="button" data-event="sleep" aria-pressed="false">
          <svg class="clock-event-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M16 4a8 8 0 1 0 4 13 7 7 0 0 1-4-13z"></path>
          </svg>
          <span class="visually-hidden">睡觉</span>
        </button>
        </div>
      </div>
      <div class="clock-auto-row" id="clock-auto-row">
        <button class="clock-switch" id="clock-show-seconds" type="button" role="switch" aria-checked="false">
          <span class="clock-switch-track" aria-hidden="true"><span class="clock-switch-thumb"></span></span>
          <span class="clock-switch-label">显示秒针</span>
        </button>
        <button class="clock-switch" id="clock-auto" type="button" role="switch" aria-checked="false" disabled>
          <span class="clock-switch-track" aria-hidden="true"><span class="clock-switch-thumb"></span></span>
          <span class="clock-switch-label">秒针自动走</span>
        </button>
        <button class="clock-switch" id="clock-show-ring" type="button" role="switch" aria-checked="false">
          <span class="clock-switch-track" aria-hidden="true"><span class="clock-switch-thumb"></span></span>
          <span class="clock-switch-label">显示事件环</span>
        </button>
      </div>
    </div>
  </div>
</section>
`;
