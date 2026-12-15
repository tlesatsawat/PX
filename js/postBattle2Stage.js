/**
 * Pixel Legends Online - 2-Stage DDTank Post-Battle Result & 9-Card Flip Reward
 * Stage 1: Scoreboard, Party Performance Table, & EXP/Reputation Breakdown (5s auto-advance)
 * Stage 2: 3x3 (9-Card) Flip Reward Grid in Hi-Bit 128-Bit Royal Gold & Deep Purple Velvet (10s timer)
 */
(function (global) {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  const CARD_MOCK_POOL = [
    { name: 'เหรียญทอง', qty: 500, rarity: 'rare', icon: 'assets/ui/icons/coin_gold_64.png' },
    { name: 'เหรียญทอง', qty: 850, rarity: 'epic', icon: 'assets/ui/icons/coin_gold_64.png' },
    { name: 'เพชรคริสตัล', qty: 25, rarity: 'epic', icon: 'assets/ui/icons/coin_diamond_64.png' },
    { name: 'หินตีบวกวิญญาณ', qty: 2, rarity: 'rare', icon: 'assets/ui/items/relic_02.png' },
    { name: 'ดาบธาตุเพลิง', qty: 1, rarity: 'epic', icon: 'assets/ui/items/elem_03.png' },
    { name: 'โล่ผู้พิทักษ์', qty: 1, rarity: 'rare', icon: 'assets/ui/items/shield_04.png' },
    { name: 'ไข่ฟีนิกซ์ในตำนาน', qty: 1, rarity: 'legendary', icon: 'assets/ui/items/pet_egg_phoenix.png' },
    { name: 'แหวนคริสตัลเวท', qty: 1, rarity: 'rare', icon: 'assets/ui/items/relic_05.png' },
    { name: 'ธนูสายลม', qty: 1, rarity: 'epic', icon: 'assets/ui/items/bow_03.png' },
    { name: 'เหรียญกิลด์', qty: 40, rarity: 'uncommon', icon: 'assets/ui/icons/coin_guild_64.png' },
  ];

  let activeTimers = [];
  let activeIntervals = [];
  let currentPayload = null;

  function clearTimers() {
    activeTimers.forEach((t) => clearTimeout(t));
    activeIntervals.forEach((i) => clearInterval(i));
    activeTimers = [];
    activeIntervals = [];
  }

  function closePostBattleOverlay() {
    clearTimers();
    const el = document.getElementById('post-battle-2stage-overlay');
    if (el) el.remove();
    const cb = currentPayload && currentPayload.onComplete;
    currentPayload = null;
    if (typeof global.refreshCharacterHUD === 'function') {
      try { global.refreshCharacterHUD(); } catch (_) {}
    }
    if (typeof cb === 'function') {
      cb();
    } else if (typeof global.showScreen === 'function') {
      global.showScreen('screen-lobby');
    }
  }

  function buildLeftColumnHtml(payload, showCountdown) {
    const ch = (global.LobbyState && global.LobbyState.character) || {};
    const me = payload.me || {};
    const heroSkin = ch.hero_skin || me.heroSkin || '';
    const heroKey = me.heroKey || ('hero_' + (ch.hero_class || 'swordsman'));
    const isSkin = String(heroSkin).startsWith('skin_');
    const spriteCat = isSkin ? 'skins' : 'heroes';
    const spriteKey = isSkin ? heroSkin : heroKey;
    const party = (payload.party && payload.party.length) ? payload.party : [{
      name: me.name || ch.name || 'Hero',
      exp: payload.totalExp || 0,
      damage: payload.totalDamage || 0,
      roleTag: '[HERO]',
    }];

    const rowsHtml = party.slice(0, 4).map((p, idx) => `
      <tr class="${idx === 0 ? 'pb-row-me' : ''}">
        <td class="pb-td-name">${esc(p.name)}</td>
        <td class="pb-td-exp">+${Number(p.exp || 0).toLocaleString()}</td>
        <td class="pb-td-dmg">${Number(p.damage || 0).toLocaleString()} <span class="pb-role-mini">${esc(p.roleTag || '')}</span></td>
      </tr>
    `).join('');

    return `
      <div class="pb-left-col">
        ${showCountdown ? `<div class="pb-top-timer">สิ้นสุดเกม <span id="pb-stage2-sec" class="pb-timer-num">10</span></div>` : `<div class="pb-top-timer pb-stage1-tag">${payload.isWin ? 'VICTORY RESULT' : 'BATTLE RESULT'}</div>`}
        <div class="pb-hero-showcase">
          <div class="pb-medal-badge ${payload.isWin ? 'is-win' : 'is-lose'}">
            <div class="pb-medal-inner">${payload.isWin ? 'รางวัล' : 'สู้ต่อไป'}</div>
            <div class="pb-medal-ribbon"></div>
          </div>
          <div class="pb-hero-stage">
            <canvas class="sprite-sheet-canvas pb-hero-canvas" width="136" height="136"
              data-sprite-cat="${esc(spriteCat)}" data-sprite-key="${esc(spriteKey)}" data-sprite-anim="idle"></canvas>
            <div class="pb-hero-name">${esc(me.name || ch.name || 'Hero')}</div>
          </div>
        </div>
        <div class="pb-party-box">
          <div class="pb-party-title">ผลงานเพื่อน (Party Performance)</div>
          <table class="pb-party-table">
            <thead>
              <tr><th>ชื่อ</th><th>ค่าEXP</th><th>ดาเมจรวม / ยศ</th></tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>
    `;
  }

  function showPostBattleStage1(isWin, opts = {}) {
    clearTimers();
    const existing = document.getElementById('post-battle-2stage-overlay');
    if (existing) existing.remove();

    const ch = (global.LobbyState && global.LobbyState.character) || {};
    const vipLv = Number(ch.vip_level || 0);
    const diff = String(opts.difficulty || 'normal').toLowerCase();
    const diffMult = { easy: 1.0, normal: 1.4, hard: 2.0, heroic: 3.0 }[diff] || 1.2;
    const totalDamage = Math.max(0, Math.round(Number(opts.totalDamage || 0)));
    const synergyActive = Boolean(opts.synergyActive);

    const baseBattleExp = isWin
      ? Math.round((280 + Math.min(450, totalDamage * 0.04)) * diffMult)
      : Math.round((65 + Math.min(100, totalDamage * 0.015)) * diffMult);
    const vipBonusExp = vipLv > 0 ? Math.round(baseBattleExp * Math.min(0.5, vipLv * 0.05)) : 0;
    const synergyBonusExp = synergyActive ? Math.round(baseBattleExp * 0.10) : 0;
    const extraExp = vipBonusExp + synergyBonusExp;
    const totalExp = baseBattleExp + extraExp;
    const repGain = isWin ? Math.round(15 * diffMult) + (vipLv > 0 ? 5 : 0) : 3;
    const goldGain = isWin ? Math.round(320 * diffMult) : 50;

    const allies = Array.isArray(opts.allies) ? opts.allies : [];
    const party = allies.map((a, i) => ({
      name: a.name || (i === 0 ? (ch.name || 'Hero') : `ผู้ช่วย AI ${i}`),
      exp: i === 0 ? totalExp : Math.round(totalExp * (0.85 + (i % 3) * 0.05)),
      damage: Math.round(Number(a.damageDealt || (i === 0 ? totalDamage : totalDamage * 0.35))),
      roleTag: (a.classDef && a.classDef.roleTag) || '',
      isPlayer: Boolean(a.isPlayer || i === 0),
    }));

    currentPayload = {
      isWin: Boolean(isWin),
      mode: opts.mode || 'dungeon',
      difficulty: diff,
      dungeon: opts.dungeon || null,
      me: {
        name: ch.name || (allies[0] && allies[0].name) || 'Hero',
        heroKey: (allies[0] && allies[0].heroKey) || ('hero_' + (ch.hero_class || 'swordsman')),
        heroSkin: ch.hero_skin || '',
      },
      party,
      baseBattleExp,
      vipBonusExp,
      synergyBonusExp,
      extraExp,
      totalExp,
      repGain,
      goldGain,
      totalDamage,
      vipLv,
      synergyActive,
      onComplete: opts.onComplete || null,
    };

    // Persist EXP, Gold & Reputation immediately in background
    fetch('api/battle_reward.php?action=claim_exp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        is_win: currentPayload.isWin,
        mode: currentPayload.mode,
        difficulty: currentPayload.difficulty,
        exp_gain: totalExp,
        rep_gain: repGain,
        gold_gain: goldGain,
        ultimates_used: Number(opts.ultimatesUsed || 0),
        dungeon_id: opts.dungeon ? (opts.dungeon.id || '') : '',
        boss_id: opts.dungeon ? (opts.dungeon.bossId || '') : '',
      }),
    }).then((r) => r.json()).then((d) => {
      if (d && d.ok && d.leveled_up) {
        const badge = document.getElementById('pb-lvlup-pill');
        if (badge) {
          badge.style.display = 'inline-block';
          badge.textContent = `LEVEL UP! Lv.${d.character.level}`;
        }
      }
    }).catch(() => {});

    const overlay = document.createElement('div');
    overlay.id = 'post-battle-2stage-overlay';
    overlay.className = 'pb-overlay';
    overlay.innerHTML = `
      <div id="post-battle-stage1" class="pb-modal-frame">
        <div class="pb-corner-gem tl"></div><div class="pb-corner-gem tr"></div>
        <div class="pb-corner-gem bl"></div><div class="pb-corner-gem br"></div>
        <div class="pb-grid-2col">
          ${buildLeftColumnHtml(currentPayload, false)}
          <div class="pb-right-col">
            <div class="pb-header-banner">
              <span class="pb-ribbon-title">ผลงาน</span>
              <span class="pb-result-stamp ${isWin ? 'is-win' : 'is-lose'}">${isWin ? 'WIN!' : 'DEFEAT'}</span>
              <span id="pb-lvlup-pill" class="pb-lvlup-pill" style="display:none;"></span>
            </div>

            <div class="pb-stat-sections">
              <div class="pb-sec">
                <div class="pb-sec-head">EXP ต่อสู้</div>
                <div class="pb-sec-body">
                  <div class="pb-sec-items">
                    <span>ฆ่ามอนสเตอร์ / บอส</span>
                    <span>พลังทำลายรวม (${totalDamage.toLocaleString()})</span>
                  </div>
                  <div class="pb-sec-val">+${baseBattleExp.toLocaleString()}</div>
                </div>
              </div>

              <div class="pb-sec">
                <div class="pb-sec-head">EXP เพิ่ม</div>
                <div class="pb-sec-body">
                  <div class="pb-sec-items">
                    <span class="${vipLv > 0 ? 'pb-active-bonus' : ''}">สิทธิ VIP (Lv.${vipLv}) ${vipBonusExp > 0 ? `+${vipBonusExp}` : ''}</span>
                    <span class="${synergyActive ? 'pb-active-bonus' : ''}">โบนัสสมดุลปาร์ตี้ Isekai (+10%) ${synergyBonusExp > 0 ? `+${synergyBonusExp}` : ''}</span>
                  </div>
                  <div class="pb-sec-val">+${extraExp.toLocaleString()}</div>
                </div>
              </div>

              <div class="pb-sec">
                <div class="pb-sec-head">ชื่อเสียงทำศึก</div>
                <div class="pb-sec-body">
                  <div class="pb-sec-items">
                    <span>ชื่อเสียงสนามรบ (${esc(diff.toUpperCase())})</span>
                    <span>เหรียญทองพื้นฐาน +${goldGain.toLocaleString()}</span>
                  </div>
                  <div class="pb-sec-val pb-val-green">+${repGain.toLocaleString()}</div>
                </div>
              </div>
            </div>

            <div class="pb-total-bar">
              <div class="pb-total-label">รวมยอด</div>
              <div class="pb-total-nums">
                <div><span>ค่าEXPรวม</span> <strong class="pb-num-red">+${totalExp.toLocaleString()}</strong></div>
                <div><span>ค่าชื่อเสียงรวม</span> <strong class="pb-num-green">+${repGain.toLocaleString()}</strong></div>
              </div>
            </div>

            <div class="pb-stage1-footer">
              <span class="pb-auto-hint">เข้าสู่หน้าเปิดการ์ดอัตโนมัติใน <strong id="pb-stage1-sec">5</strong> วินาที...</span>
              <button type="button" class="rpg-btn rpg-btn-gold pb-next-btn" id="pb-goto-stage2-btn">
                ${isWin ? 'เปิดการ์ดรางวัล ➔' : 'กลับสู่เมืองหลัก ➔'}
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    if (global.SpriteAnimator && typeof global.SpriteAnimator.startDomLoop === 'function') {
      global.SpriteAnimator.startDomLoop();
    }

    const goNext = () => {
      clearTimers();
      if (isWin) showPostBattleStage2();
      else closePostBattleOverlay();
    };

    const btn = document.getElementById('pb-goto-stage2-btn');
    if (btn) btn.addEventListener('click', goNext);

    let sec = 5;
    const iv = setInterval(() => {
      sec -= 1;
      const el = document.getElementById('pb-stage1-sec');
      if (el) el.textContent = String(Math.max(0, sec));
      if (sec <= 0) goNext();
    }, 1000);
    activeIntervals.push(iv);
  }

  function showPostBattleStage2() {
    clearTimers();
    const overlay = document.getElementById('post-battle-2stage-overlay');
    if (!overlay || !currentPayload) return;

    const payload = currentPayload;
    const maxPicks = (payload.vipLv > 0 || payload.difficulty === 'heroic') ? 2 : 1;
    let picksLeft = maxPicks;
    let phaseEnded = false;
    const flippedIndices = new Set();

    overlay.innerHTML = `
      <div id="post-battle-stage2" class="pb-modal-frame">
        <div class="pb-corner-gem tl"></div><div class="pb-corner-gem tr"></div>
        <div class="pb-corner-gem bl"></div><div class="pb-corner-gem br"></div>
        <div class="pb-grid-2col">
          ${buildLeftColumnHtml(payload, true)}
          <div class="pb-right-col pb-stage2-right">
            <div class="pb-cards-header">
              <span class="pb-ribbon-title">เปิดการ์ดสุ่มรางวัล (9 ใบ)</span>
              <span id="pb-picks-pill" class="pb-picks-pill">เลือกเปิดได้อีก ${picksLeft} ใบ</span>
            </div>
            <div id="pb-card-grid" class="pb-card-grid-3x3">
              ${Array.from({ length: 9 }, (_, i) => `
                <button type="button" class="pb-flip-card" data-idx="${i}">
                  <div class="pb-card-inner">
                    <div class="pb-card-front">
                      <img src="assets/ui/items/relic_07.png?v=post_battle_2stage_v1" alt="" class="pb-gift-ico">
                      <span class="pb-card-num">ใบที่ ${i + 1}</span>
                    </div>
                    <div class="pb-card-back" id="pb-card-back-${i}"></div>
                  </div>
                </button>
              `).join('')}
            </div>
            <div class="pb-stage2-footer" id="pb-stage2-footer" style="visibility:hidden;">
              <button type="button" class="rpg-btn rpg-btn-gold pb-return-btn" id="pb-return-lobby-btn">กลับสู่ห้องเตรียมรบ / เมืองหลัก</button>
            </div>
          </div>
        </div>
      </div>
    `;

    const renderCardFace = (idx, reward, ownerName, isMine) => {
      const card = overlay.querySelector(`.pb-flip-card[data-idx="${idx}"]`);
      const back = document.getElementById(`pb-card-back-${idx}`);
      if (!card || !back) return;
      const rCol = { legendary: '#facc15', epic: '#c084fc', rare: '#38bdf8', uncommon: '#4ade80', common: '#e2e8f0' }[reward.rarity] || '#e2e8f0';
      back.innerHTML = `
        <img src="${esc(reward.icon)}?v=post_battle_2stage_v1" alt="" class="pb-reward-ico">
        <div class="pb-reward-qty" style="color:${rCol};">x${Number(reward.qty || 1).toLocaleString()}</div>
        <div class="pb-reward-name">${esc(reward.name)}</div>
        ${ownerName ? `<div class="pb-card-owner ${isMine ? 'is-me' : ''}">${esc(ownerName)}</div>` : '<div class="pb-card-owner is-unclaimed">ไม่ได้เลือก</div>'}
      `;
      card.classList.add('is-flipped');
      if (isMine) card.classList.add('is-mine');
      else if (!ownerName) card.classList.add('is-dimmed');
      card.disabled = true;
    };

    const revealAllRemaining = () => {
      if (phaseEnded) return;
      phaseEnded = true;
      clearTimers();
      for (let i = 0; i < 9; i++) {
        if (!flippedIndices.has(i)) {
          flippedIndices.add(i);
          const mock = CARD_MOCK_POOL[Math.floor(Math.random() * CARD_MOCK_POOL.length)];
          renderCardFace(i, mock, '', false);
        }
      }
      const footer = document.getElementById('pb-stage2-footer');
      if (footer) footer.style.visibility = 'visible';
      const pill = document.getElementById('pb-picks-pill');
      if (pill) pill.textContent = 'รับรางวัลครบแล้ว!';
    };

    const pickCardForPlayer = async (idx) => {
      if (phaseEnded || picksLeft <= 0 || flippedIndices.has(idx)) return;
      if (global.AudioEngine && typeof global.AudioEngine.playCardFlip === 'function') {
        global.AudioEngine.playCardFlip();
      }
      flippedIndices.add(idx);
      picksLeft -= 1;
      const pill = document.getElementById('pb-picks-pill');
      if (pill) pill.textContent = picksLeft > 0 ? `เลือกเปิดได้อีก ${picksLeft} ใบ` : 'กำลังเปิดการ์ด...';

      let reward = CARD_MOCK_POOL[Math.floor(Math.random() * CARD_MOCK_POOL.length)];
      try {
        const res = await fetch('api/battle_reward.php?action=flip_card', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ difficulty: payload.difficulty, mode: payload.mode }),
        });
        const data = await res.json();
        if (data && data.ok && data.reward) reward = data.reward;
      } catch (_) {}

      renderCardFace(idx, reward, payload.me.name, true);

      if (picksLeft <= 0) {
        const t = setTimeout(revealAllRemaining, 950);
        activeTimers.push(t);
      }
    };

    overlay.querySelectorAll('.pb-flip-card').forEach((btn) => {
      btn.addEventListener('click', () => pickCardForPlayer(Number(btn.dataset.idx)));
    });

    const retBtn = document.getElementById('pb-return-lobby-btn');
    if (retBtn) retBtn.addEventListener('click', closePostBattleOverlay);

    // AI BOT teammates flip random cards realistically
    const bots = (payload.party || []).filter((p) => !p.isPlayer).slice(0, 3);
    bots.forEach((bot, bIdx) => {
      const t = setTimeout(() => {
        if (phaseEnded) return;
        const avail = [];
        for (let i = 0; i < 9; i++) if (!flippedIndices.has(i)) avail.push(i);
        if (!avail.length) return;
        const pick = avail[Math.floor(Math.random() * avail.length)];
        flippedIndices.add(pick);
        const mock = CARD_MOCK_POOL[Math.floor(Math.random() * CARD_MOCK_POOL.length)];
        renderCardFace(pick, mock, bot.name, false);
      }, 1300 + bIdx * 1100);
      activeTimers.push(t);
    });

    // 10s countdown -> auto-pick 1 card if player hasn't picked
    let sec = 10;
    const iv = setInterval(() => {
      sec -= 1;
      const el = document.getElementById('pb-stage2-sec');
      if (el) el.textContent = String(Math.max(0, sec));
      if (sec <= 0) {
        clearInterval(iv);
        if (!phaseEnded) {
          if (picksLeft > 0) {
            const avail = [];
            for (let i = 0; i < 9; i++) if (!flippedIndices.has(i)) avail.push(i);
            if (avail.length) {
              picksLeft = 1;
              pickCardForPlayer(avail[Math.floor(Math.random() * avail.length)]);
            } else {
              revealAllRemaining();
            }
          } else {
            revealAllRemaining();
          }
        }
      }
    }, 1000);
    activeIntervals.push(iv);
  }

  global.showPostBattleStage1 = showPostBattleStage1;
  global.showPostBattleStage2 = showPostBattleStage2;
  global.closePostBattleOverlay = closePostBattleOverlay;
})(typeof window !== 'undefined' ? window : globalThis);
