/* 《最后一声钟》谜题状态机自测
 * 用法: node tools/selftest.js   (在 escape-room-v2/ 下，或任意目录)
 * 验证三道锁谜题链可通关、错误操作被正确拒绝、重开可复位。
 */
'use strict';
const path = require('path');
const game = require(path.join(__dirname, '..', 'game', 'game.js'));

let passed = 0;
let failed = 0;
function check(name, cond) {
  if (cond) { passed++; console.log('  ok  ' + name); }
  else { failed++; console.log('FAIL  ' + name); }
}
function act(state, action) { return game.applyAction(state, action); }

console.log('《最后一声钟》状态机自测');

// 1. 初始状态
let s = game.createState();
check('初始三道锁全关', game.locksOpened(s) === 0 && !s.escaped);
check('初始目标非空', typeof game.objective(s) === 'string' && game.objective(s).length > 0);

// 2. 错误路径：没钥匙开抽屉 / 没摇柄上弦 / 没齿轮敲铃 / 锁未开推门
let r = act(s, { type: 'open_drawer' });
check('无钥匙开抽屉被拒绝', !r.ok && !r.state.drawerOpen);
r = act(s, { type: 'wind_clock' });
check('无摇柄上弦被拒绝', !r.ok && !r.state.clockWound);
r = act(s, { type: 'press_chime', symbol: 'moon' });
check('无齿轮敲铃被拒绝', !r.ok && r.state.chimeProgress === 0);
r = act(s, { type: 'open_door' });
check('锁未全开推门被拒绝', !r.ok && !r.state.escaped);
r = act(s, { type: 'take_gear' });
check('暗格未开取齿轮被拒绝', !r.ok && !r.state.hasGear);
r = act(s, { type: 'install_gear' });
check('无齿轮装机关被拒绝', !r.ok && !r.state.gearInstalled);

// 3. 第一锁：读书 -> 地毯找钥匙 -> 开抽屉
r = act(s, { type: 'read_book' }); s = r.state;
check('读书得到线索', r.ok && s.readBook);
r = act(s, { type: 'search_rug' }); s = r.state;
check('地毯下找到黄铜钥匙', r.ok && s.hasBrassKey);
r = act(s, { type: 'search_rug' }); s = r.state;
check('重复搜地毯不重复给钥匙', r.ok && s.hasBrassKey);
r = act(s, { type: 'open_drawer' }); s = r.state;
check('开抽屉得摇柄+纸条，第一锁开', r.ok && s.drawerOpen && s.hasCrank && s.hasNote && game.locksOpened(s) === 1);

// 4. 第二锁：时刻不对上弦失败；拨到 7:25 上弦成功
r = act(s, { type: 'wind_clock' }); s = r.state;
check('时刻不对（12:00）上弦失败', !r.ok && !s.clockWound);
// 拨钟：+7 小时（7 次 +60）+25 分（5 次 +5）
for (let i = 0; i < 7; i++) s = act(s, { type: 'adjust_clock', minutes: 60 }).state;
for (let i = 0; i < 5; i++) s = act(s, { type: 'adjust_clock', minutes: 5 }).state;
check('指针拨到 7:25', s.clockHour === 7 && s.clockMinute === 25);
// 拨过头再拨回来，验证环绕
s = act(s, { type: 'adjust_clock', minutes: 60 }).state;
check('拨到 8:25', s.clockHour === 8 && s.clockMinute === 25);
s = act(s, { type: 'adjust_clock', minutes: -60 }).state;
check('拨回 7:25', s.clockHour === 7 && s.clockMinute === 25);
r = act(s, { type: 'wind_clock' }); s = r.state;
check('7:25 上弦成功，油画暗格打开，第二锁开',
  r.ok && s.clockWound && s.paintingOpen && game.locksOpened(s) === 2);

// 5. 取齿轮
r = act(s, { type: 'take_gear' }); s = r.state;
check('暗格取齿轮+敲铃序纸条', r.ok && s.hasGear && s.hasSequenceNote);

// 6. 第三锁：装齿轮 -> 敲错复位 -> 正确顺序通关
r = act(s, { type: 'install_gear' }); s = r.state;
check('齿轮装入机关盒', r.ok && s.gearInstalled);
s = act(s, { type: 'press_chime', symbol: 'moon' }).state;
check('敲「月」进度 1/4', s.chimeProgress === 1);
r = act(s, { type: 'press_chime', symbol: 'rain' }); s = r.state;
check('敲错顺序进度复位', !r.ok && s.chimeProgress === 0 && !s.chimeSolved);
for (const sym of game.CHIME_SEQUENCE) {
  r = act(s, { type: 'press_chime', symbol: sym }); s = r.state;
}
check('月·星·雨·钟敲对，第三锁开', r.ok && s.chimeSolved && game.locksOpened(s) === 3);

// 7. 推门通关
r = act(s, { type: 'open_door' }); s = r.state;
check('推门逃出，通关', r.ok && s.escaped && r.event === 'escape');
check('通关步数已记录', s.steps > 0);

// 8. 纯函数性：applyAction 不修改传入 state
const frozen = game.createState();
const snapshot = JSON.stringify(frozen);
act(frozen, { type: 'search_rug' });
check('applyAction 不修改传入状态（纯函数）', JSON.stringify(frozen) === snapshot);

// 9. 重开复位 + 最短通关路径复跑
r = act(s, { type: 'restart' }); s = r.state;
check('重开后状态复位', !s.escaped && game.locksOpened(s) === 0 && s.steps === 0);
const speedrun = [
  { type: 'search_rug' }, { type: 'open_drawer' },
  ...Array(7).fill({ type: 'adjust_clock', minutes: 60 }),
  ...Array(5).fill({ type: 'adjust_clock', minutes: 5 }),
  { type: 'wind_clock' }, { type: 'take_gear' }, { type: 'install_gear' },
  ...game.CHIME_SEQUENCE.map((symbol) => ({ type: 'press_chime', symbol })),
  { type: 'open_door' }
];
for (const a of speedrun) s = act(s, a).state;
check('最短路径可再次通关', s.escaped === true);

// 10. 提示在每个阶段都给出
check('提示函数可用', typeof game.hint(game.createState()) === 'string');

console.log(`\n结果: ${passed}/${passed + failed} 通过` + (failed ? `，${failed} 失败` : ''));
process.exit(failed ? 1 : 0);
