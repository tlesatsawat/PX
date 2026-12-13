/**
 * Pixel Legends Online - Admin Panel Dynamic Quest Manager Module
 */
(function (global) {
  'use strict';

  const State = {
    categoryFilter: 'ALL',
    quests: [],
    items: [],
    draft: null,
  };

  const CONDITION_LABELS = {
    KILL_BOSS:       'สังหารบอสเจาะจงตัว (KILL_BOSS)',
    CLEAR_DUNGEON:   'ผ่านด่านดันเจี้ยน / บทเนื้อเรื่อง (CLEAR_DUNGEON)',
    KILL_MONSTER:    'กำจัดมอนสเตอร์ลูกสมุนครบ X ตัว (KILL_MONSTER)',
    DAILY_LOGIN:     'ล็อกอินเข้าเกมประจำวัน (DAILY_LOGIN)',
    WIN_PVP:         'ชนะโหมดประลอง PvP ครบ X ครั้ง (WIN_PVP)',
    ENHANCE_ATTEMPT: 'กดตีบวกที่โรงตีเหล็กครบ X ครั้ง (ENHANCE_ATTEMPT)',
    REACH_ENHANCE:   'ตีบวกอุปกรณ์ให้ถึง +X (REACH_ENHANCE)',
    FEED_PET:        'ให้อาหารสัตว์เลี้ยงครบ X ครั้ง (FEED_PET)',
    SPEND_GOLD:      'ซื้อของ/ประมูลครบ X ครั้ง (SPEND_GOLD)',
    REACH_LEVEL:     'ถึงเลเวลตัวละคร X (REACH_LEVEL)',
    REACH_FC:        'พลังรบ FC ถึง X (REACH_FC)',
    TOTAL_WINS:      'สะสมชัยชนะรวม X ครั้ง (TOTAL_WINS)',
    REACH_VIP:       'ระดับ VIP ถึง X (REACH_VIP)',
  };

  function getDungeonStageList() {
    if (global.DungeonDataStore && typeof global.DungeonDataStore.getDungeons === 'function') {
      return global.DungeonDataStore.getDungeons(true);
    }
    return [
      { id: 'slime_forest', name: 'ป่าเยลลี่มรกต (ราชาสไลม์)' },
      { id: 'sky_sanctuary', name: 'วิหารเวหาพญานก' },
      { id: 'ocean_palace', name: 'วังบาดาลจ้าวสมุทร (เลวีอาธาน)' },
    ];
  }

  async function loadAndRender() {
    const host = document.getElementById('questAdminMount');
    if (!host) return;
    host.innerHTML = '<div class="card" style="padding:20px; text-align:center;">กำลังโหลดรายการภารกิจ...</div>';
    try {
      const res = await fetch(`api/quests.php?action=list&category=${encodeURIComponent(State.categoryFilter)}`, { credentials: 'include' });
      const data = await res.json();
      State.quests = data.quests || [];
      State.items = data.items || [];
      render();
    } catch (err) {
      host.innerHTML = `<div class="card" style="padding:20px; color:#f87171;">โหลดภารกิจไม่สำเร็จ: ${err.message}</div>`;
    }
  }

  function render() {
    const host = document.getElementById('questAdminMount');
    if (!host) return;

    const filterBtns = [
      ['ALL', 'ทั้งหมด'],
      ['MAIN', 'เนื้อเรื่องหลัก (MAIN)'],
      ['DAILY', 'รายวัน (DAILY)'],
      ['BOUNTY', 'ล่าค่าหัวบอส (BOUNTY)'],
      ['ACHIEVEMENT', 'ความสำเร็จ (ACHIEVEMENT)'],
      ['EVENT', 'กิจกรรม (EVENT)'],
    ].map(([k, lbl]) => `
      <button type="button" class="btn ${State.categoryFilter === k ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="QuestAdminPanel.setFilter('${k}')">${lbl}</button>
    `).join('');

    const rowsHtml = State.quests.length === 0
      ? '<tr><td colspan="6" style="text-align:center; color:var(--text-muted); padding:24px;">ยังไม่มีภารกิจในหมวดนี้ — กด "สร้างภารกิจเริ่มต้น" หรือ "+ สร้างภารกิจใหม่" ได้เลยครับ</td></tr>'
      : State.quests.map((q) => {
          const rwParts = [];
          if (q.rewards.gold > 0) rwParts.push(`Gold x${Number(q.rewards.gold).toLocaleString()}`);
          if (q.rewards.diamond > 0) rwParts.push(`Diamond x${Number(q.rewards.diamond).toLocaleString()}`);
          if (q.rewards.exp > 0) rwParts.push(`EXP +${Number(q.rewards.exp).toLocaleString()}`);
          (q.rewards.items || []).forEach((it) => {
            const spr = it.pixel_sprite ? `<img src="../${it.pixel_sprite.replace(/^\/+/, '')}" style="width:18px;height:18px;vertical-align:middle;image-rendering:pixelated;margin-right:3px;">` : '';
            rwParts.push(`${spr}${it.name} x${it.qty}`);
          });
          const catColor = q.category === 'DAILY' ? '#38bdf8' : (q.category === 'EVENT' ? '#f43f5e' : '#facc15');
          const tgtSuffix = q.target_id ? ` <span style="color:#38bdf8;">[${q.target_id}]</span>` : '';
          return `
            <tr>
              <td>
                <div style="font-weight:700; color:#f8fafc;">${q.title}</div>
                <div style="font-size:11px; color:var(--text-muted);">${q.description}</div>
              </td>
              <td><span style="font-size:11px; font-weight:800; color:${catColor};">${q.category}</span></td>
              <td style="font-size:12px;"><code>${q.condition_type}</code> x${q.target_count}${tgtSuffix}</td>
              <td style="font-size:12px;">${rwParts.join(' • ') || '-'}</td>
              <td>
                <button type="button" class="btn btn-sm ${q.is_active ? 'btn-success' : 'btn-outline'}" onclick="QuestAdminPanel.toggleActive(${q.id})">
                  ${q.is_active ? 'เปิดใช้งาน' : 'ซ่อนอยู่'}
                </button>
              </td>
              <td style="white-space:nowrap;">
                <button type="button" class="btn btn-outline btn-sm" onclick="QuestAdminPanel.openForm(${q.id})">แก้ไข</button>
                <button type="button" class="btn btn-danger btn-sm" onclick="QuestAdminPanel.removeQuest(${q.id})">ลบ</button>
              </td>
            </tr>
          `;
        }).join('');

    host.innerHTML = `
      <div class="card" style="padding:14px; margin-bottom:14px;">
        <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:10px;">
          <div style="display:flex; gap:6px; flex-wrap:wrap;">${filterBtns}</div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm" onclick="QuestAdminPanel.seedDefaults()">สร้างภารกิจเริ่มต้น (Seed Default)</button>
            <button type="button" class="btn btn-primary btn-sm" onclick="QuestAdminPanel.openForm(0)">+ สร้างภารกิจใหม่</button>
          </div>
        </div>
      </div>

      <div class="card" style="padding:14px;">
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ชื่อภารกิจ / คำอธิบาย</th>
                <th>หมวดหมู่</th>
                <th>เงื่อนไข &amp; เป้าหมาย</th>
                <th>ของรางวัล</th>
                <th>สถานะ</th>
                <th>จัดการ</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>

      <div id="questFormModalWrap" class="modal-backdrop hidden">
        <div class="modal" style="max-width:640px;">
          <div class="modal-header">
            <h3 id="qModalTitle">สร้าง / แก้ไขภารกิจ</h3>
            <button type="button" class="modal-close" onclick="QuestAdminPanel.closeForm()">&times;</button>
          </div>
          <div class="modal-body" id="questFormModalBody" style="max-height:74vh; overflow:auto;"></div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline" onclick="QuestAdminPanel.closeForm()">ยกเลิก</button>
            <button type="button" class="btn btn-primary" onclick="QuestAdminPanel.saveForm()">บันทึกภารกิจ</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderFormModal() {
    const body = document.getElementById('questFormModalBody');
    const titleEl = document.getElementById('qModalTitle');
    const d = State.draft;
    if (!body || !d) return;
    if (titleEl) titleEl.textContent = d.id > 0 ? `แก้ไขภารกิจ #${d.id}` : 'สร้างภารกิจใหม่';

    const condOpts = Object.entries(CONDITION_LABELS).map(([k, lbl]) =>
      `<option value="${k}" ${d.condition_type === k ? 'selected' : ''}>${lbl}</option>`
    ).join('');
    const stages = getDungeonStageList();
    const bosses = (global.DungeonDataStore && typeof global.DungeonDataStore.getBosses === 'function')
      ? global.DungeonDataStore.getBosses()
      : [];
    const targetList = d.condition_type === 'KILL_BOSS' ? bosses : stages;
    const stageOpts = [`<option value="">ทุกด่าน / บอส (ไม่เจาะจง)</option>`]
      .concat(targetList.map((s) => `<option value="${s.id}" ${d.target_id === s.id ? 'selected' : ''}>${s.name}</option>`)).join('');

    const itemOpts = State.items.map((it) =>
      `<option value="${it.id}">[#${it.id}] ${it.name} (${it.rarity})</option>`
    ).join('');

    const rewardItemsHtml = (d.rewards.items || []).map((ri, idx) => `
      <div style="display:flex; gap:6px; align-items:center; margin-top:6px;">
        <select id="q-ri-id-${idx}" style="flex:1;" onchange="QuestAdminPanel.updateDraftItem(${idx}, 'item_id', this.value)">
          ${State.items.map((it) => `<option value="${it.id}" ${Number(ri.item_id) === Number(it.id) ? 'selected' : ''}>[#${it.id}] ${it.name} (${it.rarity})</option>`).join('')}
        </select>
        <input type="number" min="1" value="${ri.qty || 1}" style="width:72px;" onchange="QuestAdminPanel.updateDraftItem(${idx}, 'qty', this.value)">
        <button type="button" class="btn btn-danger btn-sm" onclick="QuestAdminPanel.removeDraftItem(${idx})">ลบ</button>
      </div>
    `).join('');

    body.innerHTML = `
      <div class="form-group">
        <label>ชื่อภารกิจ</label>
        <input type="text" id="q-title" value="${d.title || ''}" placeholder="เช่น นักล่าสไลม์มือใหม่">
      </div>
      <div class="form-group">
        <label>คำอธิบายเงื่อนไข</label>
        <input type="text" id="q-desc" value="${d.description || ''}" placeholder="อธิบายสิ่งที่ผู้เล่นต้องทำ">
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
        <div class="form-group">
          <label>หมวดหมู่ (Category)</label>
          <select id="q-category">
            <option value="MAIN" ${d.category === 'MAIN' ? 'selected' : ''}>MAIN (ภารกิจเนื้อเรื่องหลัก)</option>
            <option value="DAILY" ${d.category === 'DAILY' ? 'selected' : ''}>DAILY (รายวัน รีเซ็ตเที่ยงคืน)</option>
            <option value="BOUNTY" ${d.category === 'BOUNTY' ? 'selected' : ''}>BOUNTY (ล่าค่าหัวบอส)</option>
            <option value="ACHIEVEMENT" ${d.category === 'ACHIEVEMENT' ? 'selected' : ''}>ACHIEVEMENT (ความสำเร็จ)</option>
            <option value="EVENT" ${d.category === 'EVENT' ? 'selected' : ''}>EVENT (กิจกรรมพิเศษ)</option>
          </select>
        </div>
        <div class="form-group">
          <label>สถานะ</label>
          <select id="q-active">
            <option value="1" ${d.is_active ? 'selected' : ''}>เปิดใช้งาน (แสดงในเกม)</option>
            <option value="0" ${!d.is_active ? 'selected' : ''}>ซ่อนชั่วคราว</option>
          </select>
        </div>
      </div>

      <div style="display:grid; grid-template-columns:1fr 120px; gap:10px;">
        <div class="form-group">
          <label>เงื่อนไขภารกิจ (Condition Type)</label>
          <select id="q-cond" onchange="QuestAdminPanel.onConditionChange(this.value)">${condOpts}</select>
        </div>
        <div class="form-group">
          <label>จำนวนเป้าหมาย</label>
          <input type="number" id="q-target-cnt" min="1" value="${d.target_count || 1}">
        </div>
      </div>

      <div class="form-group" id="q-target-stage-wrap" style="display:${(d.condition_type === 'CLEAR_DUNGEON' || d.condition_type === 'KILL_BOSS') ? 'block' : 'none'};">
        <label>เจาะจงด่าน / บอส (Optional)</label>
        <select id="q-target-id">${stageOpts}</select>
      </div>

      <div style="border-top:1px solid #334155; padding-top:10px; margin-top:8px;">
        <div style="font-weight:700; margin-bottom:8px;">ของรางวัลภารกิจ (Reward Picker)</div>
        <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:10px; margin-bottom:8px;">
          <div class="form-group" style="margin:0;"><label>Gold</label><input type="number" id="q-r-gold" min="0" value="${d.rewards.gold || 0}"></div>
          <div class="form-group" style="margin:0;"><label>Diamond</label><input type="number" id="q-r-dia" min="0" value="${d.rewards.diamond || 0}"></div>
          <div class="form-group" style="margin:0;"><label>EXP</label><input type="number" id="q-r-exp" min="0" value="${d.rewards.exp || 0}"></div>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-top:8px;">
          <span style="font-size:12px; font-weight:700;">ไอเทมรางวัลในกระเป๋า</span>
          <button type="button" class="btn btn-success btn-sm" onclick="QuestAdminPanel.addDraftItem()" ${!itemOpts ? 'disabled' : ''}>+ เพิ่มไอเทมรางวัล</button>
        </div>
        <div>${rewardItemsHtml || '<div style="font-size:12px; color:var(--text-muted); margin-top:4px;">ไม่มีไอเทมเพิ่มเติม</div>'}</div>
      </div>
    `;
  }

  global.QuestAdminPanel = {
    init() { loadAndRender(); },
    setFilter(cat) { State.categoryFilter = cat; loadAndRender(); },
    openForm(id) {
      if (id > 0) {
        const found = State.quests.find((q) => Number(q.id) === Number(id));
        if (!found) return;
        State.draft = JSON.parse(JSON.stringify(found));
      } else {
        State.draft = {
          id: 0, title: '', description: '', category: 'DAILY',
          condition_type: 'KILL_MONSTER', target_count: 5, target_id: '', is_active: 1,
          rewards: { gold: 300, diamond: 15, exp: 150, items: [] },
        };
      }
      const wrap = document.getElementById('questFormModalWrap');
      if (wrap) wrap.classList.remove('hidden');
      renderFormModal();
    },
    closeForm() {
      const wrap = document.getElementById('questFormModalWrap');
      if (wrap) wrap.classList.add('hidden');
    },
    onConditionChange(val) {
      this.syncDraftInputs();
      if (State.draft) {
        State.draft.condition_type = val;
        State.draft.target_id = '';
      }
      renderFormModal();
    },
    addDraftItem() {
      if (!State.draft || !State.items.length) return;
      State.draft.rewards.items.push({ item_id: Number(State.items[0].id), qty: 1 });
      this.syncDraftInputs();
      renderFormModal();
    },
    updateDraftItem(idx, key, val) {
      if (!State.draft || !State.draft.rewards.items[idx]) return;
      State.draft.rewards.items[idx][key] = Math.max(1, Number(val || 1));
    },
    removeDraftItem(idx) {
      if (!State.draft) return;
      State.draft.rewards.items.splice(idx, 1);
      this.syncDraftInputs();
      renderFormModal();
    },
    syncDraftInputs() {
      if (!State.draft) return;
      State.draft.title = document.getElementById('q-title')?.value ?? State.draft.title;
      State.draft.description = document.getElementById('q-desc')?.value ?? State.draft.description;
      State.draft.category = document.getElementById('q-category')?.value ?? State.draft.category;
      State.draft.condition_type = document.getElementById('q-cond')?.value ?? State.draft.condition_type;
      State.draft.target_count = Math.max(1, Number(document.getElementById('q-target-cnt')?.value || 1));
      State.draft.target_id = document.getElementById('q-target-id')?.value || '';
      State.draft.is_active = Number(document.getElementById('q-active')?.value ?? 1);
      State.draft.rewards.gold = Math.max(0, Number(document.getElementById('q-r-gold')?.value || 0));
      State.draft.rewards.diamond = Math.max(0, Number(document.getElementById('q-r-dia')?.value || 0));
      State.draft.rewards.exp = Math.max(0, Number(document.getElementById('q-r-exp')?.value || 0));
    },
    async saveForm() {
      this.syncDraftInputs();
      try {
        const res = await fetch('api/quests.php?action=save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(State.draft),
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.error || 'บันทึกไม่สำเร็จ');
        this.closeForm();
        await loadAndRender();
        await showGameAlert('บันทึกสำเร็จ', data.message || 'บันทึกภารกิจเรียบร้อย', 'success');
      } catch (e) {
        await showGameAlert('เกิดข้อผิดพลาด', e.message, 'error');
      }
    },
    async toggleActive(id) {
      await fetch('api/quests.php?action=toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ id }),
      });
      loadAndRender();
    },
    async removeQuest(id) {
      if (!(await showGameConfirm('ยืนยันการลบภารกิจ', 'ต้องการลบภารกิจนี้ใช่หรือไม่?'))) return;
      await fetch('api/quests.php?action=delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ id }),
      });
      loadAndRender();
    },
    async seedDefaults() {
      const res = await fetch('api/quests.php?action=seed', { method: 'POST', credentials: 'include' });
      const data = await res.json();
      await loadAndRender();
      await showGameAlert('สำเร็จ', data.message || 'สร้างภารกิจเริ่มต้นแล้ว', 'success');
    },
  };
})(window);
