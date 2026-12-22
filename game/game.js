/* 《最后一声钟》The Last Chime — 雨夜钟表匠密室逃脱
 * 纯静态、离线可玩、无外部依赖。
 * 核心谜题状态机与 UI 分离：createState / applyAction 是纯逻辑，
 * 在浏览器里驱动界面，在 Node 里被 tools/selftest.js 直接测试。
 */
(function (global) {
  'use strict';

  var TARGET_HOUR = 7;
  var TARGET_MINUTE = 25;
  var CHIME_SEQUENCE = ['moon', 'star', 'rain', 'bell'];
  var CHIME_NAMES = { moon: '月', star: '星', rain: '雨', bell: '钟' };

  function createState() {
    return {
      steps: 0,
      // 第一锁：抽屉
      readBook: false,
      rugSearched: false,
      hasBrassKey: false,
      drawerOpen: false,
      hasCrank: false,
      hasNote: false,
      // 第二锁：落地钟 -> 油画暗格
      clockHour: 12,
      clockMinute: 0,
      clockWound: false,
      paintingOpen: false,
      hasGear: false,
      hasSequenceNote: false,
      // 第三锁：门铃机关
      gearInstalled: false,
      chimeProgress: 0,
      chimeSolved: false,
      escaped: false
    };
  }

  function clone(s) {
    var out = {};
    for (var k in s) out[k] = s[k];
    return out;
  }

  function locksOpened(s) {
    return (s.drawerOpen ? 1 : 0) + (s.clockWound ? 1 : 0) + (s.chimeSolved ? 1 : 0);
  }

  function objective(s) {
    if (s.escaped) return '你已经走出书房了。';
    if (!s.hasBrassKey && !s.drawerOpen) return '第一道锁在书桌抽屉上。先找找钥匙——书和地毯都值得翻一翻。';
    if (!s.drawerOpen) return '拿到黄铜钥匙了，去打开书桌抽屉。';
    if (!s.clockWound) return '第二道锁连着落地钟。按纸条上的时刻拨好指针，再用摇柄上弦。';
    if (!s.hasGear) return '钟声震开了油画后的暗格。去取里面的东西。';
    if (!s.gearInstalled) return '第三道锁在门铃机关盒上。把黄铜齿轮装进去。';
    if (!s.chimeSolved) return '按暗格纸条的顺序敲铃：月 · 星 · 雨 · 钟。';
    return '三道锁全开了——推开大门！';
  }

  function hint(s) {
    if (s.escaped) return '雨快停了。';
    if (!s.readBook && !s.hasBrassKey) return '书架上那本金色书脊的书，好像被人翻过很多次。';
    if (!s.hasBrassKey) return '钟表匠总把备用钥匙藏在脚边。看看地毯的一角。';
    if (!s.drawerOpen) return '钥匙在手，点书桌抽屉。';
    if (!s.clockWound && s.clockHour === TARGET_HOUR && s.clockMinute === TARGET_MINUTE)
      return '时刻对了，现在点「插入摇柄上弦」。';
    if (!s.clockWound) return '纸条写着停摆时刻 7:25。点落地钟，把指针拨到 7:25 再上弦。';
    if (!s.hasGear) return '油画已经弹开，点油画取走齿轮和纸条。';
    if (!s.gearInstalled) return '点书桌右侧的门铃机关盒，装入齿轮。';
    if (!s.chimeSolved) return '顺序是月、星、雨、钟。敲错会从头再来。';
    return '点大门，出去吧。';
  }

  /* applyAction(state, action) -> { state, ok, message, event }
   * action: { type: 'read_book' | 'search_rug' | 'open_drawer' |
   *           'adjust_clock', minutes } | { type:'wind_clock' } |
   *         { type:'take_gear' } | { type:'install_gear' } |
   *         { type:'press_chime', symbol } | { type:'open_door' } |
   *         { type:'restart' }
   * 纯函数：不修改传入的 state。 */
  function applyAction(prev, action) {
    var s = clone(prev);
    function done(ok, message, event) {
      return { state: s, ok: ok, message: message, event: event || null };
    }
    if (!action || !action.type) return done(false, '什么也没发生。');
    if (action.type === 'restart') return { state: createState(), ok: true, message: '雨声重新响起，门又锁上了。', event: 'restart' };
    if (s.escaped) return done(false, '你已经在门外了。');

    switch (action.type) {
      case 'read_book':
        s.steps++;
        if (s.readBook) return done(true, '书里夹着一句话：「备用钥匙，藏在每天踩过的地方。」');
        s.readBook = true;
        return done(true, '《钟表修理手记》最后一页写着：「备用钥匙，藏在每天踩过的地方。」', 'clue');

      case 'search_rug':
        s.steps++;
        if (s.rugSearched) return done(true, '地毯下只有灰尘了。');
        s.rugSearched = true;
        s.hasBrassKey = true;
        return done(true, '掀开地毯一角——一把黄铜钥匙！获得【黄铜钥匙】。', 'item');

      case 'open_drawer':
        s.steps++;
        if (s.drawerOpen) return done(true, '抽屉已经打开，里面空了。');
        if (!s.hasBrassKey) return done(false, '抽屉锁着，锁孔是黄铜的。需要一把钥匙。');
        s.drawerOpen = true;
        s.hasCrank = true;
        s.hasNote = true;
        return done(true, '咔哒。抽屉里有一支上弦摇柄，和一张纸条：「钟停在 7:25。把时间拨回去，它才会开口。」获得【摇柄】【纸条·7:25】。第一盏锁灯亮了！', 'lock1');

      case 'adjust_clock': {
        s.steps++;
        if (s.clockWound) return done(true, '钟已经重新走起来了，不用再拨。');
        var total = ((s.clockHour % 12) * 60 + s.clockMinute + (action.minutes || 0)) % 720;
        if (total < 0) total += 720;
        var h = Math.floor(total / 60);
        s.clockHour = h === 0 ? 12 : h;
        s.clockMinute = total % 60;
        return done(true, '指针拨到 ' + s.clockHour + ':' + pad(s.clockMinute) + '。');
      }

      case 'wind_clock':
        s.steps++;
        if (s.clockWound) return done(true, '钟摆正稳稳地摆着。');
        if (!s.hasCrank) return done(false, '上弦孔空着——需要一支摇柄。');
        if (s.clockHour !== TARGET_HOUR || s.clockMinute !== TARGET_MINUTE)
          return done(false, '摇柄转了几圈，钟只发出一声闷响，又停了。时刻不对。');
        s.clockWound = true;
        s.paintingOpen = true;
        return done(true, '当——！钟声荡开，墙上的油画应声弹开，露出后面的暗格。第二盏锁灯亮了！', 'lock2');

      case 'take_gear':
        s.steps++;
        if (!s.paintingOpen) return done(false, '油画挂得严严实实，推不动。');
        if (s.hasGear) return done(true, '暗格里只剩灰尘了。');
        s.hasGear = true;
        s.hasSequenceNote = true;
        return done(true, '暗格里有一枚黄铜齿轮，和一张纸条：「月 · 星 · 雨 · 钟——按此序敲门铃。」获得【黄铜齿轮】【纸条·敲铃序】。', 'item');

      case 'install_gear':
        s.steps++;
        if (s.gearInstalled) return done(true, '齿轮已经装好，缓缓转动着。');
        if (!s.hasGear) return done(false, '机关盒的齿轮槽空着，缺一枚齿轮。');
        s.gearInstalled = true;
        return done(true, '齿轮咔哒入槽，四只小铃轻轻一颤。现在可以按顺序敲铃了。', 'gear');

      case 'press_chime': {
        s.steps++;
        if (s.chimeSolved) return done(true, '门铃机关已经解开了。');
        if (!s.gearInstalled) return done(false, '铃舌被卡住了——机关盒里缺齿轮，敲不响。');
        var expected = CHIME_SEQUENCE[s.chimeProgress];
        if (action.symbol === expected) {
          s.chimeProgress++;
          if (s.chimeProgress === CHIME_SEQUENCE.length) {
            s.chimeSolved = true;
            return done(true, '月、星、雨、钟——四声铃连成一串，门锁深处传来沉重的咔哒声。第三盏锁灯亮了！', 'lock3');
          }
          return done(true, '「' + CHIME_NAMES[action.symbol] + '」铃清脆一响（' + s.chimeProgress + '/4）。', 'chime');
        }
        s.chimeProgress = 0;
        return done(false, '「' + (CHIME_NAMES[action.symbol] || '?') + '」铃闷闷一响，机关复位了。顺序不对，从头再来。');
      }

      case 'open_door':
        s.steps++;
        if (!s.chimeSolved) {
          var n = locksOpened(s);
          return done(false, '门纹丝不动。锁灯亮了 ' + n + '/3，还差 ' + (3 - n) + ' 道机关。');
        }
        s.escaped = true;
        return done(true, '你推开大门，走廊的灯光涌了进来。', 'escape');

      default:
        return done(false, '什么也没发生。');
    }
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  var api = {
    createState: createState,
    applyAction: applyAction,
    objective: objective,
    hint: hint,
    locksOpened: locksOpened,
    TARGET_HOUR: TARGET_HOUR,
    TARGET_MINUTE: TARGET_MINUTE,
    CHIME_SEQUENCE: CHIME_SEQUENCE.slice()
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.EscapeGame = api;

  /* ---------------- 浏览器 UI（Node 下跳过） ---------------- */
  if (typeof document === 'undefined') return;

  var state = createState();
  var startedAt = Date.now();
  var timerId = null;

  function $(sel) { return document.querySelector(sel); }
  function $all(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }

  var ITEMS = [
    { key: 'hasBrassKey', icon: '🗝', name: '黄铜钥匙' },
    { key: 'hasCrank', icon: '⚙', name: '上弦摇柄' },
    { key: 'hasNote', icon: '✎', name: '纸条·7:25' },
    { key: 'hasGear', icon: '◎', name: '黄铜齿轮' },
    { key: 'hasSequenceNote', icon: '✎', name: '纸条·敲铃序' }
  ];

  function say(message, kind) {
    var el = $('#message');
    el.textContent = message;
    el.className = kind || '';
    el.id = 'message';
  }

  function render() {
    $('#objective-text').textContent = objective(state);
    $('#stat-steps').textContent = state.steps;

    var items = ITEMS.filter(function (it) { return state[it.key]; });
    $('#inv-items').innerHTML = items.length
      ? items.map(function (it) {
          return '<span class="inv-item"><span class="ico">' + it.icon + '</span>' + it.name + '</span>';
        }).join('')
      : '<span class="inv-empty">（空）</span>';

    $all('.lock-light').forEach(function (el, i) {
      el.classList.toggle('on', locksOpened(state) > i);
    });

    // 时钟指针
    var hourDeg = ((state.clockHour % 12) + state.clockMinute / 60) * 30;
    var minDeg = state.clockMinute * 6;
    $('#hand-hour').setAttribute('transform', 'rotate(' + hourDeg + ' 875 168)');
    $('#hand-minute').setAttribute('transform', 'rotate(' + minDeg + ' 875 168)');
    $('#clock-display').textContent = state.clockHour + ':' + pad(state.clockMinute);
    $('#pendulum').classList.toggle('swinging', state.clockWound);
    $('#painting').classList.toggle('open', state.paintingOpen);
    $('#drawer-gap').classList.toggle('on', state.drawerOpen);
    $('#rug-corner').classList.toggle('lifted', state.rugSearched);
    $('#musicbox-gear').classList.toggle('spinning', state.gearInstalled);
    $('#door').classList.toggle('open', state.escaped);
    $('#door-light').classList.toggle('on', state.escaped);

    $all('#chime-progress span').forEach(function (el, i) {
      el.classList.toggle('on', i < state.chimeProgress || state.chimeSolved);
    });
    $all('.bell').forEach(function (el) {
      var idx = CHIME_SEQUENCE.indexOf(el.getAttribute('data-bell'));
      el.classList.toggle('rung', state.chimeSolved || idx < state.chimeProgress);
    });

    var doneMap = {
      book: state.readBook, rug: state.rugSearched, drawer: state.drawerOpen,
      clock: state.clockWound, painting: state.hasGear,
      musicbox: state.chimeSolved, door: state.escaped
    };
    $all('.hotspot').forEach(function (el) {
      el.classList.toggle('done', !!doneMap[el.getAttribute('data-hotspot')]);
    });

    $('#btn-wind').disabled = state.clockWound;
    $('#btn-install').disabled = state.gearInstalled;
    $('#btn-install').textContent = state.gearInstalled ? '齿轮已装入' : '装入黄铜齿轮';
  }

  function act(action) {
    var r = applyAction(state, action);
    state = r.state;
    say(r.message, r.ok ? (r.event ? 'good' : '') : 'bad');
    render();
    if (r.event === 'escape') showEnding();
    return r;
  }

  function fmtTime(ms) {
    var s = Math.floor(ms / 1000);
    return pad(Math.floor(s / 60)) + ':' + pad(s % 60);
  }

  function startTimer() {
    startedAt = Date.now();
    if (timerId) clearInterval(timerId);
    $('#stat-time').textContent = '00:00';
    timerId = setInterval(function () {
      if (!state.escaped) $('#stat-time').textContent = fmtTime(Date.now() - startedAt);
    }, 500);
  }

  function showEnding() {
    $('#ending-stats').textContent =
      '用时 ' + fmtTime(Date.now() - startedAt) + ' · 共 ' + state.steps + ' 步';
    setTimeout(function () { $('#ending').hidden = false; }, 900);
  }

  function restart() {
    closePanels();
    $('#ending').hidden = true;
    act({ type: 'restart' });
    startTimer();
  }

  function closePanels() {
    $('#panel-clock').hidden = true;
    $('#panel-chime').hidden = true;
  }
  function openPanel(id) {
    closePanels();
    $('#' + id).hidden = false;
  }

  /* 齿轮齿（暗格里的黄铜齿轮） */
  (function drawGearTeeth() {
    var g = document.getElementById('gear-teeth');
    if (!g) return;
    var ns = g.namespaceURI;
    for (var i = 0; i < 10; i++) {
      var r = document.createElementNS(ns, 'rect');
      r.setAttribute('x', '654'); r.setAttribute('y', '138');
      r.setAttribute('width', '12'); r.setAttribute('height', '16'); r.setAttribute('rx', '3');
      r.setAttribute('transform', 'rotate(' + (i * 36) + ' 660 176)');
      g.appendChild(r);
    }
    var ticks = document.getElementById('clock-ticks');
    for (var j = 0; j < 12; j++) {
      var line = document.createElementNS(ns, 'line');
      var a = j * Math.PI / 6;
      line.setAttribute('x1', 875 + Math.sin(a) * 42); line.setAttribute('y1', 168 - Math.cos(a) * 42);
      line.setAttribute('x2', 875 + Math.sin(a) * 48); line.setAttribute('y2', 168 - Math.cos(a) * 48);
      ticks.appendChild(line);
    }
  })();

  /* 雨：canvas 雨滴 + 偶尔闪电 */
  (function rain() {
    var canvas = $('#rain');
    var ctx = canvas.getContext('2d');
    var drops = [];
    function resize() {
      var r = canvas.parentElement.getBoundingClientRect();
      canvas.width = Math.max(320, Math.floor(r.width));
      canvas.height = Math.max(180, Math.floor(r.height));
    }
    resize();
    window.addEventListener('resize', resize);
    for (var i = 0; i < 130; i++) {
      drops.push({ x: Math.random(), y: Math.random(), len: 0.02 + Math.random() * 0.035, sp: 0.55 + Math.random() * 0.7 });
    }
    var last = performance.now();
    function frame(now) {
      var dt = Math.min(0.05, (now - last) / 1000); last = now;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = 'rgba(174,205,240,0.42)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      drops.forEach(function (d) {
        d.y += d.sp * dt;
        d.x += d.sp * dt * 0.14;
        if (d.y > 1.05) { d.y = -0.05; d.x = Math.random() - 0.1; }
        var x = d.x * canvas.width, y = d.y * canvas.height;
        ctx.moveTo(x, y);
        ctx.lineTo(x - d.len * canvas.height * 0.16, y + d.len * canvas.height);
      });
      ctx.stroke();
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    (function lightning() {
      setTimeout(function () {
        var el = $('#lightning');
        el.classList.add('flash');
        setTimeout(function () { el.classList.remove('flash'); }, 130);
        setTimeout(function () {
          el.classList.add('flash');
          setTimeout(function () { el.classList.remove('flash'); }, 90);
        }, 260);
        lightning();
      }, 7000 + Math.random() * 9000);
    })();
  })();

  /* 交互绑定 */
  $all('.hotspot').forEach(function (el) {
    el.addEventListener('click', function () {
      var spot = el.getAttribute('data-hotspot');
      if (spot === 'book') act({ type: 'read_book' });
      else if (spot === 'rug') act({ type: 'search_rug' });
      else if (spot === 'drawer') act({ type: 'open_drawer' });
      else if (spot === 'painting') act({ type: 'take_gear' });
      else if (spot === 'door') act({ type: 'open_door' });
      else if (spot === 'clock') {
        openPanel('panel-clock');
        say(state.clockWound ? '钟摆稳稳摆着，时针分针走得正欢。'
          : state.hasNote ? '纸条说钟停在 7:25。把指针拨过去，再上弦。'
          : '钟停了。表盘停在 12:00，钟摆一动不动。需要摇柄，也需要知道该拨到几点。');
      } else if (spot === 'musicbox') {
        openPanel('panel-chime');
        say(state.gearInstalled ? '齿轮转着，四只小铃等着被按顺序敲响。'
          : state.hasGear ? '把黄铜齿轮装进机关盒。'
          : '机关盒缺一枚齿轮，铃舌被卡住了。');
      }
    });
  });

  $all('[data-clock]').forEach(function (el) {
    el.addEventListener('click', function () {
      act({ type: 'adjust_clock', minutes: parseInt(el.getAttribute('data-clock'), 10) });
    });
  });
  $('#btn-wind').addEventListener('click', function () {
    var r = act({ type: 'wind_clock' });
    if (r.ok && state.clockWound) setTimeout(closePanels, 650);
  });
  $('#btn-install').addEventListener('click', function () { act({ type: 'install_gear' }); });
  $all('[data-chime]').forEach(function (el) {
    el.addEventListener('click', function () {
      var r = act({ type: 'press_chime', symbol: el.getAttribute('data-chime') });
      if (r.event === 'lock3') setTimeout(closePanels, 800);
    });
  });
  $all('[data-close]').forEach(function (el) {
    el.addEventListener('click', function () { $('#' + el.getAttribute('data-close')).hidden = true; });
  });
  $('#btn-hint').addEventListener('click', function () { say('提示：' + hint(state)); });
  $('#btn-restart').addEventListener('click', restart);
  $('#btn-again').addEventListener('click', restart);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closePanels();
  });

  render();
  startTimer();
})(typeof window !== 'undefined' ? window : globalThis);
