const CLOCK_DAY_EVENTS = [
  {id: 'sunrise', at: 6 * 3600, ring: 'inner', intervals: [[6 * 3600, 6 * 3600 + 1800]], scene: '日出'},
  {id: 'breakfast', at: 7 * 3600, intervals: [[7 * 3600, 7 * 3600 + 1800]], scene: '吃早饭'},
  {id: 'school', at: 8 * 3600, intervals: [[8 * 3600, 12 * 3600], [13 * 3600, 16 * 3600]], scene: '上学'},
  {id: 'lunch', at: 12 * 3600, intervals: [[12 * 3600, 13 * 3600]], scene: '吃午饭'},
  {id: 'sunset', at: 18 * 3600, ring: 'inner', intervals: [[18 * 3600, 18 * 3600 + 1800]], scene: '日落'},
  {id: 'dinner', at: 19 * 3600, intervals: [[19 * 3600, 19 * 3600 + 1800]], scene: '吃晚饭'},
  {id: 'sleep', at: 21 * 3600, intervals: [[21 * 3600, 6 * 3600]], scene: '睡觉啦'}
];

const CLOCK_DAY_SEGMENTS = [
  {start: 6 * 3600, end: 18 * 3600, tone: 'day'},
  {start: 18 * 3600, end: 6 * 3600, tone: 'night'}
];

// 外层活动环只画「要做的事情」；日出、日落属于内环昼夜分界的标记，不占外环分段。
const CLOCK_OUTER_EVENTS = CLOCK_DAY_EVENTS.filter(event => event.ring !== 'inner');

// 外层活动环：每段对应事件的一个有效区间，长度按真实持续时间绘制；上学被午饭分成上午、下午两段。
const CLOCK_ACTIVITY_SEGMENTS = CLOCK_OUTER_EVENTS.flatMap(event =>
  event.intervals.map(([start, end]) => ({start, end, tone: event.id})));

const CLOCK_DAY_RINGS = [
  {radius: 25, width: 3.5, segments: CLOCK_DAY_SEGMENTS},
  {radius: 39, width: 4.5, segments: CLOCK_ACTIVITY_SEGMENTS}
];

function clockEventDuration(event) {
  return event.intervals.reduce((total, [start, end]) => {
    const span = ((end - start) % 86400 + 86400) % 86400;
    return total + (span || 86400);
  }, 0);
}

// 时间长的活动段（睡觉、上学）优先占活动主环，短事件给长段让位；日出、日落在内环固定位置。
const CLOCK_LAYOUT_EVENTS = [...CLOCK_OUTER_EVENTS].sort((a, b) => clockEventDuration(b) - clockEventDuration(a));

function clockActiveEvent(seconds) {
  return CLOCK_DAY_EVENTS.find(event => event.intervals.some(([from, to]) => from <= to
    ? (seconds >= from && seconds < to)
    : (seconds >= from || seconds < to))) || null;
}

cells.clockIntro = {
  styles: ['shared/lecture.css', 'shared/clock.css', 'shared/day-band.css', 'cells/clockIntro/style.css'],
  template: cellTemplates.clockIntro,

  mount(shadowRoot) {
    const get = id => shadowRoot.getElementById(id);
    const clockEl = get('clock');
    const readout = get('clock-readout');
    const live = get('clock-live');
    const autoSwitch = get('clock-auto');
    const showSecondsSwitch = get('clock-show-seconds');
    const showRingSwitch = get('clock-show-ring');
    const clockPage = get('clock-page');
    const bandEl = get('clock-band');
    const ringWrap = get('clock-ring-wrap');
    const eventLinks = get('clock-event-links');
    const eventButtons = [...shadowRoot.querySelectorAll('[data-event]')];
    const view = shadowRoot.ownerDocument.defaultView;
    let autoOn = false;
    let showSecondsOn = false;
    let showRingOn = false;
    let prevLiveKey = null;
    let lastLayoutSize = 0;

    function updateLive(period, event) {
      const key = `${period}|${event ? event.id : ''}`;
      if (key === prevLiveKey) return;
      prevLiveKey = key;
      live.textContent = event ? `${period}，${event.scene}` : period;
    }

    function render(T) {
      const sec = (Math.floor(ClockCore.normalize(T) + 1e-6) % 86400 + 86400) % 86400;
      const event = clockActiveEvent(sec);
      const night = !ClockCore.isDay(sec);
      readout.textContent = `${night ? '月亮' : '太阳'} · ${ClockCore.describe(sec)}` + (event ? ` · ${event.scene}` : '');
      eventButtons.forEach(button => {
        button.setAttribute('aria-pressed', String(!!event && button.dataset.event === event.id));
      });
      band.setValue(T);
      updateLive(ClockCore.period(sec), event);
    }

    autoSwitch.disabled = true;
    const clock = mountClock(clockEl, {
      time: 7 * 3600,
      showSeconds: false,
      onTimeChange: ({time}) => render(time)
    });

    const band = mountDayBand(bandEl, {
      value: clock.time,
      rings: CLOCK_DAY_RINGS,
      dragHandles: eventButtons,
      formatValue: T => ClockCore.describe(T),
      onGestureStart: () => clock.beginExternalGesture('band'),
      onPreview: T => clock.previewTime(T, {source: 'band'}),
      onConfirm: T => clock.setTime(T, {source: 'band'}),
      onCancel: () => {
        clock.cancelExternalGesture('band');
        // 取消后统一按钟面的正式时刻同步读数、游标与图标高亮。
        render(clock.time);
      },
      onGestureEnd: () => clock.endExternalGesture('band')
    });

    // 按环盘实际尺寸排布事件图标：时间相近的图标自动退到内圈并画引线指向主环时刻。
    function layoutEventButtons() {
      if (ringWrap.hidden) return;
      const size = ringWrap.clientWidth > 0 ? ringWrap.clientWidth : 250;
      if (Math.abs(size - lastLayoutSize) < 0.5) return;
      lastLayoutSize = size;
      const markers = ClockCore.layoutRingMarkers(CLOCK_LAYOUT_EVENTS, {size});
      const byId = new Map(markers.map(marker => [marker.id, marker]));
      eventButtons.forEach(button => {
        const event = CLOCK_DAY_EVENTS.find(item => item.id === button.dataset.event);
        if (!event) return;
        if (event.ring === 'inner') {
          // 日出 / 日落：落在内环半径 25% 的 6 时（正上）与 18 时（正下）位置
          const radians = ClockCore.ringAngle(event.at) * Math.PI / 180;
          button.style.setProperty('--x', `${(50 + Math.sin(radians) * 25).toFixed(3)}%`);
          button.style.setProperty('--y', `${(50 - Math.cos(radians) * 25).toFixed(3)}%`);
          return;
        }
        const marker = byId.get(event.id);
        if (!marker) return;
        button.style.setProperty('--x', `${marker.x.toFixed(3)}%`);
        button.style.setProperty('--y', `${marker.y.toFixed(3)}%`);
      });
      eventLinks.innerHTML = markers.filter(marker => marker.linked).map(marker =>
        `<line x1="${marker.x.toFixed(3)}" y1="${marker.y.toFixed(3)}" x2="${marker.baseX.toFixed(3)}" y2="${marker.baseY.toFixed(3)}"></line>`).join('');
    }

    eventButtons.forEach(button => {
      const event = CLOCK_DAY_EVENTS.find(item => item.id === button.dataset.event);
      if (!event) return;
      button.addEventListener('click', clickEvent => {
        if (clickEvent.defaultPrevented) return;
        clock.setTime(event.at, {source: 'icon'});
      });
    });

    layoutEventButtons();
    if (typeof view.ResizeObserver === 'function') {
      new view.ResizeObserver(layoutEventButtons).observe(ringWrap);
    } else {
      view.addEventListener('resize', layoutEventButtons);
    }

    autoSwitch.addEventListener('click', () => {
      autoOn = !autoOn;
      autoSwitch.setAttribute('aria-checked', String(autoOn));
      clock.setAutoSeconds(autoOn);
    });

    showRingSwitch.addEventListener('click', () => {
      showRingOn = !showRingOn;
      showRingSwitch.setAttribute('aria-checked', String(showRingOn));
      if (!showRingOn) band.cancelDrag();
      ringWrap.hidden = !showRingOn;
      clockPage.classList.toggle('clock-page--no-ring', !showRingOn);
      if (showRingOn) layoutEventButtons();
    });

    showSecondsSwitch.addEventListener('click', () => {
      showSecondsOn = !showSecondsOn;
      showSecondsSwitch.setAttribute('aria-checked', String(showSecondsOn));
      if (!showSecondsOn) {
        if (autoOn) {
          autoOn = false;
          autoSwitch.setAttribute('aria-checked', 'false');
          clock.setAutoSeconds(false);
        }
        autoSwitch.disabled = true;
      } else {
        autoSwitch.disabled = false;
      }
      clock.setShowSeconds(showSecondsOn);
    });

    shadowRoot.host.addEventListener('study-cell-hide', () => {
      clock.cancelDrag();
      band.cancelDrag();
      clock.setPaused(true);
    });

    shadowRoot.host.addEventListener('study-cell-open', () => {
      clock.setPaused(false);
    });

    // 绑定与组件就绪后显式首绘，不依赖模板中的静态占位。
    render(clock.time);
  }
};
