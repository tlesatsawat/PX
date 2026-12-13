/**
 * Pixel Legends Online - Admin Panel Dungeon & Boss CMS Module
 */
(function (global) {
  'use strict';

  const State = {
    activeSubTab: 'bosses',
    selectedBossId: null,
    selectedDungeonId: null,
  };

  function resolveAdminImg(path) {
    if (!path) return '../assets/sprites/dungeons/boss_king_slime.png';
    if (/^(https?:|data:|\.\.\/)/.test(path)) return path;
    return '../' + path.replace(/^\/+/, '');
  }

  async function syncFromAdminApi() {
    const ds = global.DungeonDataStore;
    if (!ds) return;
    try {
      const res = await fetch('api/dungeons.php?action=cms_get', { credentials: 'include' });
      const json = await res.json();
      if (json && json.cms && json.cms.bosses && Array.isArray(json.cms.dungeons)) {
        ds.save(json.cms, false);
      }
    } catch (_) {}
  }

  async function saveToAdminApi(data) {
    try {
      const res = await fetch('api/dungeons.php?action=cms_save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ cms: data }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        await showGameAlert('บันทึกไม่สำเร็จ', json.error || 'บันทึกไม่สำเร็จ', 'error');
      }
    } catch (err) {
      await showGameAlert('เกิดข้อผิดพลาด', 'เชื่อมต่อ API ไม่ได้: ' + err.message, 'error');
    }
  }

  function renderAdminDungeonsTab() {
    const host = document.getElementById('dungeonAdminMount');
    const ds = global.DungeonDataStore;
    if (!host || !ds) return;

    const bosses = ds.getBosses();
    const dungeons = ds.getDungeons(true);
    if (!State.selectedBossId && bosses.length) State.selectedBossId = bosses[0].id;
    if (!State.selectedDungeonId && dungeons.length) State.selectedDungeonId = dungeons[0].id;

    host.innerHTML = `
      <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:10px; margin-bottom:14px;">
        <div style="display:flex; gap:8px;">
          <button type="button" class="btn ${State.activeSubTab === 'bosses' ? 'btn-primary' : 'btn-outline'}" onclick="DungeonAdminPanel.setSubTab('bosses')">จัดการบอส (Boss Editor)</button>
          <button type="button" class="btn ${State.activeSubTab === 'dungeons' ? 'btn-primary' : 'btn-outline'}" onclick="DungeonAdminPanel.setSubTab('dungeons')">จัดการดันเจี้ยน (Dungeon Builder)</button>
        </div>
        <div style="display:flex; gap:8px;">
          <button type="button" class="btn btn-outline btn-sm" onclick="DungeonAdminPanel.exportJson()">Export JSON</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="DungeonAdminPanel.importJson()">Import JSON</button>
          <button type="button" class="btn btn-danger btn-sm" onclick="DungeonAdminPanel.resetAll()">Reset Default</button>
        </div>
      </div>
      <div id="dungeonAdminBody"></div>
    `;

    const body = document.getElementById('dungeonAdminBody');
    if (State.activeSubTab === 'bosses') renderBossEditor(body, bosses, ds);
    else renderDungeonBuilder(body, dungeons, bosses, ds);
  }

  function renderBossEditor(body, bosses, ds) {
    const cur = ds.getBoss(State.selectedBossId) || bosses[0];
    if (!cur) return;

    const spriteChoices = [
      'assets/sprites/dungeons/boss_king_slime.png',
      'assets/sprites/dungeons/boss_phoenix_griffin.png',
      'assets/sprites/dungeons/boss_leviathan_fish.png',
      'assets/sprites/dungeons/boss_lava_demon.png',
      'assets/pve_stages/boss_crystal_golem.png',
      'assets/pve_stages/boss_pirate_captain.png',
      'assets/pve_stages/boss_clockwork_knight.png',
      'assets/pve_stages/boss_anubis_pharaoh.png',
      'assets/pve_stages/boss_night_witch.png',
      'assets/pve_stages/boss_frost_yeti.png',
      'assets/pve_stages/boss_ignis_dragon.png',
      'assets/pve_stages/boss_elder_treant.png',
      'assets/pve_stages/boss_demon_lucifer.png',
      'assets/pve_stages/boss_god_chronos.png',
    ];

    const diffRows = ds.DIFFICULTY_ORDER.map((diffKey) => {
      const st = (cur.stats && cur.stats[diffKey]) || { maxHP: 1500, baseATK: 100, DEF: 30, accuracy: 70 };
      const meta = ds.DIFFICULTY_META[diffKey];
      return `
        <tr>
          <td style="font-weight:700; color:${meta.color};">${meta.label} (${meta.th})</td>
          <td><input type="number" id="adm-b-hp-${diffKey}" value="${st.maxHP}" min="100" style="width:95px;"></td>
          <td><input type="number" id="adm-b-atk-${diffKey}" value="${st.baseATK}" min="10" style="width:85px;"></td>
          <td><input type="number" id="adm-b-def-${diffKey}" value="${st.DEF}" min="0" style="width:75px;"></td>
          <td><input type="number" id="adm-b-acc-${diffKey}" value="${st.accuracy}" min="0" max="100" style="width:70px;"></td>
        </tr>
      `;
    }).join('');

    const skillDefs = [
      ['spread3', 'ยิงกระจาย 3 ทาง'],
      ['stickySlime', 'พ่นเมือกเหนียวลดการเดิน 50%'],
      ['summonSlimes', 'เรียกลูกสมุนเมื่อ HP < 50%'],
      ['galeWind', 'พายุคลั่งเปลี่ยนทิศลม'],
      ['feather5', 'ยิงกระจาย 5 ทิศทาง'],
      ['tsunamiKnockback', 'คลื่นสึนามิผลักกระเด็น'],
      ['enrageDouble', 'โหมดคลั่ง (ยิงเบิ้ล 2 ครั้ง)'],
    ];

    body.innerHTML = `
      <div style="display:grid; grid-template-columns:250px 1fr; gap:14px;">
        <div class="card" style="padding:12px; max-height:540px; overflow:auto;">
          <div style="font-weight:700; margin-bottom:8px;">รายชื่อบอส (${bosses.length})</div>
          <div style="display:flex; flex-direction:column; gap:6px;">
            ${bosses.map((b) => `
              <button type="button" class="btn ${b.id === cur.id ? 'btn-primary' : 'btn-outline'}" style="justify-content:flex-start; gap:8px; padding:6px 8px;" onclick="DungeonAdminPanel.selectBoss('${b.id}')">
                <img src="${resolveAdminImg(b.sprite)}" style="width:28px;height:28px;image-rendering:pixelated;">
                <span style="font-size:12px; text-align:left;">${b.name}</span>
              </button>
            `).join('')}
          </div>
          <button type="button" class="btn btn-success btn-sm" style="width:100%; margin-top:10px;" onclick="DungeonAdminPanel.createNewBoss()">+ สร้างบอสใหม่</button>
        </div>

        <div class="card" style="padding:14px;">
          <div style="display:flex; gap:14px; align-items:center; margin-bottom:12px;">
            <img id="adm-boss-preview" src="${resolveAdminImg(cur.sprite)}" style="width:76px;height:76px;image-rendering:pixelated;background:#0f172a;border-radius:8px;border:1px solid #334155;padding:4px;">
            <div style="flex:1; display:grid; grid-template-columns:1fr 1fr; gap:10px;">
              <div class="form-group" style="margin:0;">
                <label>ชื่อบอส (Boss Name)</label>
                <input type="text" id="adm-boss-name" value="${cur.name}">
              </div>
              <div class="form-group" style="margin:0;">
                <label>รูปภาพ Sprite</label>
                <select id="adm-boss-sprite" onchange="document.getElementById('adm-boss-preview').src=DungeonAdminPanel.resolveAdminImg(this.value)">
                  ${spriteChoices.map((s) => `<option value="${s}" ${cur.sprite === s ? 'selected' : ''}>${s.split('/').pop()}</option>`).join('')}
                </select>
              </div>
            </div>
          </div>

          <div class="table-wrap" style="margin-bottom:12px;">
            <table>
              <thead><tr><th>ความยาก</th><th>Max HP</th><th>Base ATK</th><th>DEF</th><th>Accuracy %</th></tr></thead>
              <tbody>${diffRows}</tbody>
            </table>
          </div>

          <div style="font-weight:700; margin-bottom:6px;">สกิลประจำตัวของบอส</div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-bottom:12px;">
            ${skillDefs.map(([k, lbl]) => `
              <label style="display:flex; align-items:center; gap:6px; font-size:12px;">
                <input type="checkbox" id="adm-b-sk-${k}" ${(cur.skills && cur.skills[k]) ? 'checked' : ''}> ${lbl}
              </label>
            `).join('')}
          </div>

          <div style="display:flex; justify-content:space-between; align-items:center;">
            <label style="display:flex; align-items:center; gap:6px; font-size:12px;">
              <input type="checkbox" id="adm-boss-flying" ${cur.flying ? 'checked' : ''}> บินลอยกลางอากาศ (Flying)
            </label>
            <button type="button" class="btn btn-primary" onclick="DungeonAdminPanel.saveCurrentBoss()">บันทึกค่าพลังบอส</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderDungeonBuilder(body, dungeons, bosses, ds) {
    const cur = ds.getDungeon(State.selectedDungeonId) || dungeons[0];
    if (!cur) return;

    const themeOpts = Object.values(ds.TERRAIN_THEMES).map((t) => `<option value="${t.id}" ${cur.theme === t.id ? 'selected' : ''}>${t.name}</option>`).join('');
    const bossOpts = bosses.map((b) => `<option value="${b.id}" ${cur.bossId === b.id ? 'selected' : ''}>${b.name}</option>`).join('');
    const minionOpts = Object.values(ds.MONSTER_TEMPLATES).map((m) => `<option value="${m.id}">${m.name}</option>`).join('');

    const wavesHtml = (cur.waves || []).map((w, idx) => {
      const rows = (w.enemies || []).map((e, eIdx) => `
        <div style="display:flex; gap:6px; align-items:center; margin-top:4px;">
          <select id="adm-w-${idx}-kind-${eIdx}" style="width:95px;">
            <option value="minion" ${e.kind === 'minion' ? 'selected' : ''}>ลูกสมุน</option>
            <option value="boss" ${e.kind === 'boss' ? 'selected' : ''}>บอส</option>
          </select>
          <select id="adm-w-${idx}-id-${eIdx}" style="flex:1;">
            ${e.kind === 'boss'
              ? bosses.map((b) => `<option value="${b.id}" ${e.id === b.id ? 'selected' : ''}>${b.name}</option>`).join('')
              : Object.values(ds.MONSTER_TEMPLATES).map((m) => `<option value="${m.id}" ${e.id === m.id ? 'selected' : ''}>${m.name}</option>`).join('')}
          </select>
          <input type="number" id="adm-w-${idx}-cnt-${eIdx}" value="${e.count || 1}" min="1" max="5" style="width:55px;">
        </div>
      `).join('');
      return `
        <div style="padding:8px; border:1px solid #334155; border-radius:6px; margin-bottom:8px;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <strong>Wave ${idx + 1}</strong>
            <button type="button" class="btn btn-outline btn-sm" onclick="DungeonAdminPanel.addWaveEnemy(${idx})">+ เพิ่มศัตรู</button>
          </div>
          ${rows}
        </div>
      `;
    }).join('');

    body.innerHTML = `
      <div style="display:grid; grid-template-columns:250px 1fr; gap:14px;">
        <div class="card" style="padding:12px; max-height:580px; overflow:auto;">
          <div style="font-weight:700; margin-bottom:8px;">ด่านทั้งหมด (${dungeons.length})</div>
          <div style="display:flex; flex-direction:column; gap:6px;">
            ${dungeons.map((d) => `
              <button type="button" class="btn ${d.id === cur.id ? 'btn-primary' : 'btn-outline'}" style="justify-content:flex-start; text-align:left; font-size:12px;" onclick="DungeonAdminPanel.selectDungeon('${d.id}')">
                ${d.visible === false ? '[ซ่อน] ' : ''}${d.name}
              </button>
            `).join('')}
          </div>
          <button type="button" class="btn btn-success btn-sm" style="width:100%; margin-top:10px;" onclick="DungeonAdminPanel.createSpecialDungeon()">+ สร้างดันเจี้ยนใหม่</button>
        </div>

        <div class="card" style="padding:14px;">
          <div style="display:grid; grid-template-columns:1fr 140px 150px; gap:10px; margin-bottom:10px;">
            <div class="form-group" style="margin:0;"><label>ชื่อด่าน</label><input type="text" id="adm-d-name" value="${cur.name}"></div>
            <div class="form-group" style="margin:0;"><label>ป้ายกำกับ</label><input type="text" id="adm-d-badge" value="${cur.badge || 'EVENT'}"></div>
            <div class="form-group" style="margin:0;"><label>ความยากเริ่มต้น</label>
              <select id="adm-d-mindiff">
                ${ds.DIFFICULTY_ORDER.map((dk) => `<option value="${dk}" ${cur.minDifficulty === dk ? 'selected' : ''}>${dk.toUpperCase()}</option>`).join('')}
              </select>
            </div>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:10px;">
            <div class="form-group" style="margin:0;"><label>ฉากหลัง (Theme)</label><select id="adm-d-theme">${themeOpts}</select></div>
            <div class="form-group" style="margin:0;"><label>บอสประจำด่าน</label><select id="adm-d-boss">${bossOpts}</select></div>
          </div>
          <div class="form-group" style="margin-bottom:10px;"><label>คำอธิบาย</label><input type="text" id="adm-d-desc" value="${cur.desc || ''}"></div>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <label style="display:flex; gap:6px; align-items:center;"><input type="checkbox" id="adm-d-visible" ${cur.visible !== false ? 'checked' : ''}> แสดงใน Lobby / ห้อง</label>
            <div style="display:flex; gap:6px;">
              <button type="button" class="btn btn-outline btn-sm" onclick="DungeonAdminPanel.addWave()">+ เพิ่ม Wave</button>
              <button type="button" class="btn btn-outline btn-sm" onclick="DungeonAdminPanel.removeLastWave()">- ลบ Wave</button>
            </div>
          </div>
          ${wavesHtml}
          <div style="display:flex; justify-content:space-between; margin-top:12px;">
            ${!cur.isCore ? `<button type="button" class="btn btn-danger btn-sm" onclick="DungeonAdminPanel.deleteDungeon('${cur.id}')">ลบด่านนี้</button>` : '<span></span>'}
            <button type="button" class="btn btn-primary" onclick="DungeonAdminPanel.saveCurrentDungeon()">บันทึกด่านดันเจี้ยน</button>
          </div>
        </div>
      </div>
    `;
  }

  global.DungeonAdminPanel = {
    resolveAdminImg,
    init() {
      syncFromAdminApi().then(renderAdminDungeonsTab);
    },
    setSubTab(t) { State.activeSubTab = t; renderAdminDungeonsTab(); },
    selectBoss(id) { State.selectedBossId = id; renderAdminDungeonsTab(); },
    selectDungeon(id) { State.selectedDungeonId = id; renderAdminDungeonsTab(); },
    createNewBoss() {
      const ds = global.DungeonDataStore;
      const id = 'boss_custom_' + Date.now();
      const b = {
        id, name: 'บอสใหม่ (Custom Boss)', sprite: 'assets/sprites/dungeons/boss_lava_demon.png',
        flying: false, enrageThreshold: 40,
        skills: { spread3: true, stickySlime: false, summonSlimes: false, galeWind: false, feather5: false, tsunamiKnockback: false, enrageDouble: true },
        stats: { easy: { maxHP: 1800, baseATK: 110, DEF: 35, accuracy: 65 }, normal: { maxHP: 2600, baseATK: 150, DEF: 48, accuracy: 75 }, hard: { maxHP: 3800, baseATK: 210, DEF: 65, accuracy: 86 }, heroic: { maxHP: 5400, baseATK: 280, DEF: 88, accuracy: 94 } },
      };
      const data = ds.load();
      data.bosses[id] = b;
      ds.save(data, false);
      saveToAdminApi(data);
      State.selectedBossId = id;
      renderAdminDungeonsTab();
    },
    saveCurrentBoss() {
      const ds = global.DungeonDataStore;
      const cur = ds.getBoss(State.selectedBossId);
      if (!cur) return;
      cur.name = (document.getElementById('adm-boss-name')?.value || cur.name).trim();
      cur.sprite = document.getElementById('adm-boss-sprite')?.value || cur.sprite;
      cur.flying = Boolean(document.getElementById('adm-boss-flying')?.checked);
      ds.DIFFICULTY_ORDER.forEach((dk) => {
        cur.stats[dk] = {
          maxHP: Math.max(100, Number(document.getElementById(`adm-b-hp-${dk}`)?.value || 1500)),
          baseATK: Math.max(10, Number(document.getElementById(`adm-b-atk-${dk}`)?.value || 100)),
          DEF: Math.max(0, Number(document.getElementById(`adm-b-def-${dk}`)?.value || 25)),
          accuracy: Math.max(0, Math.min(100, Number(document.getElementById(`adm-b-acc-${dk}`)?.value || 70))),
        };
      });
      ['spread3', 'stickySlime', 'summonSlimes', 'galeWind', 'feather5', 'tsunamiKnockback', 'enrageDouble'].forEach((k) => {
        cur.skills[k] = Boolean(document.getElementById(`adm-b-sk-${k}`)?.checked);
      });
      const data = ds.load();
      data.bosses[cur.id] = cur;
      ds.save(data, false);
      saveToAdminApi(data);
      showGameAlert('บันทึกสำเร็จ', 'บันทึกค่าพลังบอสเรียบร้อยแล้ว!', 'success');
    },
    createSpecialDungeon() {
      const ds = global.DungeonDataStore;
      const id = 'dungeon_event_' + Date.now();
      const d = {
        id, name: 'ด่านกิจกรรมพิเศษ (Event Stage)', desc: 'ด่านพิเศษที่สร้างจาก Admin Panel',
        badge: 'EVENT', theme: 'volcano', stageBg: 'assets/pve_stages/stage_10_bg.png',
        minDifficulty: 'normal', enabledDifficulties: ['normal', 'hard', 'heroic'],
        bossId: 'boss_lava_demon', visible: true, isCore: false,
        waves: [{ wave: 1, enemies: [{ kind: 'minion', id: 'magma_imp', count: 2 }] }, { wave: 2, enemies: [{ kind: 'boss', id: 'boss_lava_demon', count: 1 }] }],
        lootTable: {
          easy: { goldMin: 300, goldMax: 500, stoneLv: 1, stoneQty: 2, drops: [] },
          normal: { goldMin: 600, goldMax: 900, stoneLv: 2, stoneQty: 3, drops: ['ดาบเพลิงอเวจี'] },
          hard: { goldMin: 1200, goldMax: 1800, stoneLv: 3, stoneQty: 4, drops: ['ปีกเพลิงสุริยัน'] },
          heroic: { goldMin: 2800, goldMax: 4500, stoneLv: 4, stoneQty: 6, drops: ['ขวานศึกยักษ์'] },
        },
      };
      const data = ds.load();
      data.dungeons.push(d);
      ds.save(data, false);
      saveToAdminApi(data);
      State.selectedDungeonId = id;
      renderAdminDungeonsTab();
    },
    addWave() {
      const ds = global.DungeonDataStore;
      const cur = ds.getDungeon(State.selectedDungeonId);
      if (!cur || (cur.waves || []).length >= 5) return;
      cur.waves.push({ wave: cur.waves.length + 1, enemies: [{ kind: 'minion', id: 'slime_green', count: 1 }] });
      ds.save(ds.load(), false);
      renderAdminDungeonsTab();
    },
    removeLastWave() {
      const ds = global.DungeonDataStore;
      const cur = ds.getDungeon(State.selectedDungeonId);
      if (!cur || (cur.waves || []).length <= 1) return;
      cur.waves.pop();
      ds.save(ds.load(), false);
      renderAdminDungeonsTab();
    },
    addWaveEnemy(wIdx) {
      const ds = global.DungeonDataStore;
      const cur = ds.getDungeon(State.selectedDungeonId);
      if (!cur || !cur.waves[wIdx]) return;
      cur.waves[wIdx].enemies.push({ kind: 'minion', id: 'slime_green', count: 1 });
      ds.save(ds.load(), false);
      renderAdminDungeonsTab();
    },
    saveCurrentDungeon() {
      const ds = global.DungeonDataStore;
      const cur = ds.getDungeon(State.selectedDungeonId);
      if (!cur) return;
      cur.name = (document.getElementById('adm-d-name')?.value || cur.name).trim();
      cur.badge = (document.getElementById('adm-d-badge')?.value || 'EVENT').trim();
      cur.minDifficulty = document.getElementById('adm-d-mindiff')?.value || 'easy';
      cur.enabledDifficulties = ds.DIFFICULTY_ORDER.slice(ds.DIFFICULTY_ORDER.indexOf(cur.minDifficulty));
      cur.theme = document.getElementById('adm-d-theme')?.value || 'forest';
      cur.bossId = document.getElementById('adm-d-boss')?.value || cur.bossId;
      cur.desc = document.getElementById('adm-d-desc')?.value || '';
      cur.visible = Boolean(document.getElementById('adm-d-visible')?.checked);
      cur.waves = (cur.waves || []).map((w, idx) => ({
        wave: idx + 1,
        enemies: (w.enemies || []).map((e, eIdx) => ({
          kind: document.getElementById(`adm-w-${idx}-kind-${eIdx}`)?.value || e.kind,
          id: document.getElementById(`adm-w-${idx}-id-${eIdx}`)?.value || e.id,
          count: Math.max(1, Number(document.getElementById(`adm-w-${idx}-cnt-${eIdx}`)?.value || e.count || 1)),
        })),
      }));
      const data = ds.load();
      const idx = data.dungeons.findIndex((x) => x.id === cur.id);
      if (idx >= 0) data.dungeons[idx] = cur;
      ds.save(data, false);
      saveToAdminApi(data);
      showGameAlert('บันทึกสำเร็จ', 'บันทึกด่านดันเจี้ยนเรียบร้อยแล้ว!', 'success');
    },
    async deleteDungeon(id) {
      if (!(await showGameConfirm('ยืนยันการลบ', 'ต้องการลบด่านนี้ใช่หรือไม่?'))) return;
      const ds = global.DungeonDataStore;
      const data = ds.load();
      data.dungeons = data.dungeons.filter((x) => x.id !== id);
      ds.save(data, false);
      saveToAdminApi(data);
      State.selectedDungeonId = data.dungeons[0] ? data.dungeons[0].id : null;
      renderAdminDungeonsTab();
    },
    async exportJson() {
      const json = global.DungeonDataStore.exportJson();
      await showGamePrompt('สำรองข้อมูล JSON', 'คัดลอก JSON สำรองข้อมูล:', json);
    },
    async importJson() {
      const raw = await showGamePrompt('นำเข้าข้อมูล JSON', 'วาง JSON ที่ต้องการนำเข้า:', '');
      if (!raw) return;
      try {
        const parsed = global.DungeonDataStore.importJson(raw);
        saveToAdminApi(parsed);
        renderAdminDungeonsTab();
        await showGameAlert('นำเข้าสำเร็จ', 'นำเข้าข้อมูลสำเร็จ!', 'success');
      } catch (e) {
        await showGameAlert('เกิดข้อผิดพลาด', 'JSON ไม่ถูกต้อง: ' + e.message, 'error');
      }
    },
    async resetAll() {
      if (!(await showGameConfirm('รีเซ็ตค่าเริ่มต้น', 'คืนค่าเริ่มต้นทั้งหมดของดันเจี้ยนและบอส?'))) return;
      const def = global.DungeonDataStore.resetDefault();
      await fetch('api/dungeons.php?action=cms_reset', { method: 'POST', credentials: 'include' }).catch(() => {});
      saveToAdminApi(def);
      State.selectedBossId = null;
      State.selectedDungeonId = null;
      renderAdminDungeonsTab();
    },
  };
})(window);
