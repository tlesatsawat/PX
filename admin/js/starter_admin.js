/**
 * Pixel Legends Online - Admin Starter Character Configuration Controller
 * Zero Unicode Emoji (Hi-Bit PNG icons only) & Zero Native Browser Dialogs.
 */
(function (global) {
  'use strict';

  const State = {
    loaded: false,
    saving: false,
    items: [],
    itemsMap: new Map(),
    pets: [],
    config: null,
    bagSearch: '',
  };

  const EQUIP_SLOTS = [
    { key: 'weapon', label: 'อาวุธ (Weapon)', icon: '../assets/ui/icons/ic_stat_atk_64.png', cats: ['weapon'] },
    { key: 'cloth', label: 'เสื้อผ้า / เกราะ (Cloth)', icon: '../assets/ui/icons/ic_stat_def_64.png', cats: ['cloth', 'armor'] },
    { key: 'hat', label: 'หมวก (Hat)', icon: '../assets/ui/icons/ic_crown_64.png', cats: ['hat', 'helmet'] },
    { key: 'accessory', label: 'เครื่องประดับ (Accessory)', icon: '../assets/ui/icons/ic_stat_luk_64.png', cats: ['ring', 'necklace', 'bracelet', 'eye', 'face'] },
    { key: 'wing', label: 'ปีก (Wings)', icon: '../assets/ui/icons/ic_stat_agi_64.png', cats: ['wing', 'wings'] },
  ];

  const RARITY_COLORS = {
    common: '#94a3b8',
    uncommon: '#4ade80',
    rare: '#38bdf8',
    epic: '#c084fc',
    legendary: '#fbbf24',
    ancient: '#fb7185',
  };

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmt(n) {
    return Number(n || 0).toLocaleString('th-TH');
  }

  function getCsrfHeaders(isJson = true) {
    const headers = {};
    if (isJson) headers['Content-Type'] = 'application/json';
    const csrf = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
    if (csrf) headers['X-CSRF-Token'] = csrf;
    return headers;
  }

  function resolveSprite(src) {
    const s = String(src || '').trim();
    if (!s) return '../assets/ui/icons/ic_bag_64.png';
    if (s.startsWith('data:') || s.startsWith('http') || s.startsWith('../') || s.startsWith('/')) return s;
    return '../' + s;
  }

  function notifyToast(msg, type = 'info') {
    if (typeof global.AdminToast === 'function') {
      global.AdminToast(msg, type);
    }
  }

  async function notifyModal(title, msg, type = 'info') {
    if (typeof global.showGameAlert === 'function') {
      await global.showGameAlert(title, msg, type);
    } else {
      notifyToast(msg, type);
    }
  }

  function buildEnhanceOptions(selectedVal) {
    const sel = Number(selectedVal || 0);
    let html = '';
    for (let i = 0; i <= 15; i++) {
      html += `<option value="${i}" ${i === sel ? 'selected' : ''}>+${i}</option>`;
    }
    return html;
  }

  function buildVipOptions(selectedVal) {
    const sel = Number(selectedVal || 0);
    let html = `<option value="0" ${sel === 0 ? 'selected' : ''}>VIP 0 (ไม่มี VIP)</option>`;
    for (let i = 1; i <= 12; i++) {
      html += `<option value="${i}" ${i === sel ? 'selected' : ''}>VIP ${i}</option>`;
    }
    return html;
  }

  function buildSlotItemOptions(slotDef, selectedId) {
    const sel = Number(selectedId || 0);
    const matching = State.items.filter((it) => slotDef.cats.includes(String(it.category || '').toLowerCase()));
    const others = State.items.filter((it) => !slotDef.cats.includes(String(it.category || '').toLowerCase()));
    let html = `<option value="0">-- ไม่สวมใส่เริ่มต้น --</option>`;
    if (matching.length > 0) {
      html += `<optgroup label="ไอเทมตรงหมวดหมู่ (${matching.length})">`;
      matching.forEach((it) => {
        html += `<option value="${it.id}" ${Number(it.id) === sel ? 'selected' : ''}>#${it.id} [${String(it.rarity || 'common').toUpperCase()}] ${esc(it.name)}</option>`;
      });
      html += `</optgroup>`;
    }
    // Include currently selected item if it came from another category
    if (sel > 0 && !matching.some((it) => Number(it.id) === sel)) {
      const cur = others.find((it) => Number(it.id) === sel);
      if (cur) {
        html += `<option value="${cur.id}" selected>#${cur.id} [${String(cur.rarity || 'common').toUpperCase()}] ${esc(cur.name)}</option>`;
      }
    }
    return html;
  }

  function buildAllItemOptions(filterText = '') {
    const q = String(filterText || '').trim().toLowerCase();
    const list = q
      ? State.items.filter((it) =>
          String(it.name || '').toLowerCase().includes(q) ||
          String(it.code || '').toLowerCase().includes(q) ||
          String(it.category || '').toLowerCase().includes(q) ||
          String(it.id) === q
        )
      : State.items;

    if (list.length === 0) {
      return '<option value="0">-- ไม่พบไอเทมที่ค้นหา --</option>';
    }
    return list.map((it) =>
      `<option value="${it.id}">#${it.id} [${esc(it.category)}] ${esc(it.name)} (${esc(it.rarity)})</option>`
    ).join('');
  }

  function buildPetOptions(selectedPetId) {
    const sel = Number(selectedPetId || 0);
    let html = `<option value="0">-- ไม่มีสัตว์เลี้ยงเริ่มต้น --</option>`;
    State.pets.forEach((p) => {
      html += `<option value="${p.id}" ${Number(p.id) === sel ? 'selected' : ''}>#${p.id} ${esc(p.name)} (${esc(p.element || 'neutral')})</option>`;
    });
    return html;
  }

  function renderSummaryStrip() {
    const el = document.getElementById('starterSummaryStrip');
    if (!el || !State.config) return;
    const c = State.config;
    const eqCount = EQUIP_SLOTS.filter((s) => Number(c.starter_equipment?.[s.key]?.item_id || 0) > 0).length;
    const bagCount = Array.isArray(c.starter_bag_items) ? c.starter_bag_items.length : 0;
    const petObj = State.pets.find((p) => Number(p.id) === Number(c.starter_pet_id || 0));

    el.innerHTML = `
      <div class="starter-pill"><img src="../assets/ui/icons/ic_fc_power_64.png" class="adm-ico" alt=""> Lv.${fmt(c.starter_level)}</div>
      <div class="starter-pill"><img src="../assets/ui/icons/ic_crown_64.png" class="adm-ico" alt=""> VIP ${fmt(c.starter_vip_level)}</div>
      <div class="starter-pill"><img src="../assets/ui/icons/ic_gold.png" class="adm-ico" alt=""> ${fmt(c.starter_gold)} Gold</div>
      <div class="starter-pill"><img src="../assets/ui/icons/ic_diamond.png" class="adm-ico" alt=""> ${fmt(c.starter_diamonds)} เพชร</div>
      <div class="starter-pill"><img src="../assets/ui/icons/ic_potion_64.png" class="adm-ico" alt=""> พลังงาน ${fmt(c.starter_stamina)}</div>
      <div class="starter-pill"><img src="../assets/ui/icons/ic_anvil_64.png" class="adm-ico" alt=""> สวมใส่ ${eqCount}/5 ช่อง</div>
      <div class="starter-pill"><img src="../assets/ui/icons/ic_bag_64.png" class="adm-ico" alt=""> ในกระเป๋า ${bagCount} รายการ</div>
      <div class="starter-pill"><img src="../assets/ui/icons/ic_pet_64.png" class="adm-ico" alt=""> สัตว์เลี้ยง: ${petObj ? esc(petObj.name) : 'ไม่มี'}</div>
    `;
  }

  function renderBagTable() {
    const tbody = document.getElementById('starterBagTableBody');
    if (!tbody || !State.config) return;
    const rows = Array.isArray(State.config.starter_bag_items) ? State.config.starter_bag_items : [];
    if (rows.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="5" style="text-align:center;color:var(--text-muted);padding:18px;">
            ยังไม่มีไอเทมในกระเป๋าเริ่มต้น — เลือกไอเทมด้านบนแล้วกดปุ่ม "เพิ่มไอเทม"
          </td>
        </tr>
      `;
      renderSummaryStrip();
      return;
    }

    tbody.innerHTML = rows.map((row, idx) => {
      const item = State.itemsMap.get(Number(row.item_id));
      const rarity = String(item?.rarity || 'common').toLowerCase();
      const color = RARITY_COLORS[rarity] || '#94a3b8';
      const iconSrc = resolveSprite(item?.pixel_sprite);
      return `
        <tr>
          <td>
            <div style="display:flex;align-items:center;gap:10px;">
              <img src="${esc(iconSrc)}" onerror="this.src='../assets/ui/icons/ic_bag_64.png'" alt="" style="width:28px;height:28px;object-fit:contain;image-rendering:pixelated;background:rgba(15,23,42,0.85);border:1px solid ${color};border-radius:6px;padding:2px;">
              <div>
                <div style="font-weight:700;color:${color};">${esc(item ? item.name : ('Item #' + row.item_id))}</div>
                <div style="font-size:11px;color:var(--text-muted);">#${Number(row.item_id)} • ${esc(item?.category || 'item')}</div>
              </div>
            </div>
          </td>
          <td style="width:110px;">
            <input type="number" class="starter-bag-qty" data-idx="${idx}" min="1" max="9999" value="${Number(row.qty || 1)}" style="padding:5px 8px;">
          </td>
          <td style="width:105px;">
            <select class="starter-bag-enh" data-idx="${idx}" style="padding:5px 8px;">
              ${buildEnhanceOptions(row.enhance || 0)}
            </select>
          </td>
          <td style="width:90px;">
            <span class="badge" style="border:1px solid ${color};color:${color};background:rgba(15,23,42,0.6);">${esc(rarity.toUpperCase())}</span>
          </td>
          <td style="width:74px;text-align:right;">
            <button type="button" class="btn btn-danger btn-sm starter-bag-del" data-idx="${idx}" title="ลบรายการนี้">
              <img src="../assets/ui/icons/ic_admin_trash_64.png" class="adm-ico" alt="">
            </button>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('.starter-bag-qty').forEach((inp) => {
      inp.addEventListener('change', () => {
        const idx = Number(inp.dataset.idx);
        if (State.config.starter_bag_items[idx]) {
          State.config.starter_bag_items[idx].qty = Math.max(1, Math.min(9999, parseInt(inp.value, 10) || 1));
          inp.value = State.config.starter_bag_items[idx].qty;
        }
      });
    });

    tbody.querySelectorAll('.starter-bag-enh').forEach((sel) => {
      sel.addEventListener('change', () => {
        const idx = Number(sel.dataset.idx);
        if (State.config.starter_bag_items[idx]) {
          State.config.starter_bag_items[idx].enhance = Math.max(0, Math.min(15, parseInt(sel.value, 10) || 0));
        }
      });
    });

    tbody.querySelectorAll('.starter-bag-del').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.idx);
        State.config.starter_bag_items.splice(idx, 1);
        renderBagTable();
      });
    });

    renderSummaryStrip();
  }

  function syncFormToState() {
    if (!State.config) return;
    const num = (id, def, min, max) => {
      const el = document.getElementById(id);
      const val = parseInt(el ? el.value : def, 10);
      const safe = Number.isFinite(val) ? val : def;
      return Math.max(min, Math.min(max, safe));
    };

    State.config.starter_level = num('stLevel', 1, 1, 99);
    State.config.starter_exp = num('stExp', 0, 0, 99999999);
    State.config.starter_vip_level = num('stVipLevel', 0, 0, 12);
    State.config.starter_gold = num('stGold', 50000, 0, 2000000000);
    State.config.starter_diamonds = num('stDiamonds', 1000, 0, 2000000000);
    State.config.starter_stamina = num('stStamina', 100, 1, 999);
    State.config.starter_pet_id = num('stPetId', 0, 0, 999999);

    if (!State.config.starter_equipment) State.config.starter_equipment = {};
    EQUIP_SLOTS.forEach((slot) => {
      const itemSel = document.getElementById(`stEquipItem_${slot.key}`);
      const enhSel = document.getElementById(`stEquipEnh_${slot.key}`);
      State.config.starter_equipment[slot.key] = {
        item_id: Math.max(0, parseInt(itemSel ? itemSel.value : '0', 10) || 0),
        enhance: Math.max(0, Math.min(15, parseInt(enhSel ? enhSel.value : '0', 10) || 0)),
      };
    });

    const titleEl = document.getElementById('stMailTitle');
    const bodyEl = document.getElementById('stMailBody');
    State.config.starter_mail_title = titleEl ? titleEl.value.trim() : '';
    State.config.starter_mail_body = bodyEl ? bodyEl.value.trim() : '';

    renderSummaryStrip();
  }

  function renderUI() {
    const mount = document.getElementById('starterAdminMount');
    if (!mount || !State.config) return;
    const c = State.config;

    mount.innerHTML = `
      <style>
        .starter-summary-bar {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          padding: 12px 14px;
          margin-bottom: 18px;
          background: linear-gradient(135deg, rgba(42, 24, 72, 0.92), rgba(20, 25, 48, 0.95));
          border: 2px solid #d4af37;
          border-radius: 10px;
          box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35);
        }
        .starter-pill {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 5px 10px;
          background: rgba(13, 19, 34, 0.85);
          border: 1px solid rgba(212, 175, 55, 0.45);
          border-radius: 8px;
          font-size: 12.5px;
          font-weight: 700;
          color: #fde68a;
        }
        .starter-section-card {
          background: var(--bg-card);
          border: 1px solid rgba(212, 175, 55, 0.35);
          border-radius: 12px;
          padding: 18px;
          margin-bottom: 18px;
          box-shadow: 0 6px 22px rgba(0, 0, 0, 0.28);
        }
        .starter-section-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding-bottom: 10px;
          margin-bottom: 14px;
          border-bottom: 1px solid rgba(212, 175, 55, 0.22);
        }
        .starter-section-title {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          font-size: 15px;
          font-weight: 700;
          color: #fcd34d;
        }
        .starter-field-label {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 12px;
          font-weight: 600;
          color: var(--text-secondary);
          margin-bottom: 5px;
        }
        .starter-equip-row {
          display: grid;
          grid-template-columns: 180px 1fr 110px;
          gap: 10px;
          align-items: center;
          padding: 8px 10px;
          background: rgba(13, 19, 34, 0.72);
          border: 1px solid var(--border);
          border-radius: 8px;
          margin-bottom: 8px;
        }
        .starter-bag-add-bar {
          display: grid;
          grid-template-columns: 180px 1fr 90px 95px auto;
          gap: 8px;
          align-items: end;
          padding: 12px;
          background: rgba(13, 19, 34, 0.75);
          border: 1px solid var(--border);
          border-radius: 10px;
          margin-bottom: 12px;
        }
        .starter-action-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 10px;
          padding: 14px 18px;
          background: linear-gradient(90deg, rgba(35, 22, 62, 0.95), rgba(18, 26, 48, 0.95));
          border: 2px solid #d4af37;
          border-radius: 12px;
          position: sticky;
          bottom: 12px;
          z-index: 20;
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.55);
        }
        @media (max-width: 900px) {
          .starter-equip-row { grid-template-columns: 1fr; }
          .starter-bag-add-bar { grid-template-columns: 1fr 1fr; }
        }
      </style>

      <div id="starterSummaryStrip" class="starter-summary-bar"></div>

      <!-- 1. Stats, VIP & Currencies -->
      <div class="starter-section-card">
        <div class="starter-section-head">
          <div class="starter-section-title">
            <img src="../assets/ui/icons/ic_crown_64.png" class="adm-ico" alt="">
            1. ค่าสถานะ ระดับ VIP และทรัพยากรเริ่มต้น (Stats, VIP &amp; Currencies)
          </div>
          <span style="font-size:12px;color:var(--text-muted);">มีผลกับทั้งการสมัครสมาชิกใหม่และ Guest Play</span>
        </div>

        <div class="grid-3">
          <div class="form-group">
            <label class="starter-field-label" for="stLevel">
              <img src="../assets/ui/icons/ic_fc_power_64.png" class="adm-ico" alt=""> เลเวลเริ่มต้น (Level 1-99)
            </label>
            <input type="number" id="stLevel" min="1" max="99" value="${Number(c.starter_level || 1)}">
          </div>
          <div class="form-group">
            <label class="starter-field-label" for="stExp">
              <img src="../assets/ui/icons/ic_stat_agi_64.png" class="adm-ico" alt=""> ค่าประสบการณ์เริ่มต้น (EXP)
            </label>
            <input type="number" id="stExp" min="0" value="${Number(c.starter_exp || 0)}">
          </div>
          <div class="form-group">
            <label class="starter-field-label" for="stVipLevel">
              <img src="../assets/ui/icons/ic_crown_64.png" class="adm-ico" alt=""> ระดับ VIP เริ่มต้น (0-12)
            </label>
            <select id="stVipLevel">${buildVipOptions(c.starter_vip_level || 0)}</select>
          </div>
          <div class="form-group">
            <label class="starter-field-label" for="stGold">
              <img src="../assets/ui/icons/ic_gold.png" class="adm-ico" alt=""> เหรียญทองเริ่มต้น (Gold)
            </label>
            <input type="number" id="stGold" min="0" value="${Number(c.starter_gold || 0)}">
          </div>
          <div class="form-group">
            <label class="starter-field-label" for="stDiamonds">
              <img src="../assets/ui/icons/ic_diamond.png" class="adm-ico" alt=""> เพชรเริ่มต้น (Diamonds / Gems)
            </label>
            <input type="number" id="stDiamonds" min="0" value="${Number(c.starter_diamonds || 0)}">
          </div>
          <div class="form-group">
            <label class="starter-field-label" for="stStamina">
              <img src="../assets/ui/icons/ic_potion_64.png" class="adm-ico" alt=""> พลังงานเริ่มต้น (Stamina / Energy)
            </label>
            <input type="number" id="stStamina" min="1" max="999" value="${Number(c.starter_stamina || 100)}">
          </div>
        </div>
      </div>

      <!-- 2. Equipped Gear (5 Slots) & Starter Pet -->
      <div class="starter-section-card">
        <div class="starter-section-head">
          <div class="starter-section-title">
            <img src="../assets/ui/icons/ic_anvil_64.png" class="adm-ico" alt="">
            2. อุปกรณ์สวมใส่เริ่มต้น 5 ช่อง &amp; สัตว์เลี้ยงคู่ใจ (Equipped Gear &amp; Pet)
          </div>
          <span style="font-size:12px;color:var(--text-muted);">สวมใส่ให้ตัวละครอัตโนมัติทันทีที่สร้าง</span>
        </div>

        ${EQUIP_SLOTS.map((slot) => {
          const cur = c.starter_equipment?.[slot.key] || { item_id: 0, enhance: 0 };
          return `
            <div class="starter-equip-row">
              <div style="display:flex;align-items:center;gap:8px;font-weight:700;font-size:13px;">
                <img src="${slot.icon}" class="adm-ico" alt=""> ${esc(slot.label)}
              </div>
              <select id="stEquipItem_${slot.key}" class="st-live-sync">
                ${buildSlotItemOptions(slot, cur.item_id)}
              </select>
              <select id="stEquipEnh_${slot.key}" class="st-live-sync" title="ระดับตีบวกเริ่มต้น">
                ${buildEnhanceOptions(cur.enhance)}
              </select>
            </div>
          `;
        }).join('')}

        <div class="starter-equip-row" style="margin-top:12px;border-color:rgba(168,85,247,0.45);background:rgba(46,16,101,0.28);">
          <div style="display:flex;align-items:center;gap:8px;font-weight:700;font-size:13px;color:#e9d5ff;">
            <img src="../assets/ui/icons/ic_pet_64.png" class="adm-ico" alt=""> สัตว์เลี้ยงเริ่มต้น (Pet)
          </div>
          <select id="stPetId" class="st-live-sync" style="grid-column:span 2;">
            ${buildPetOptions(c.starter_pet_id)}
          </select>
        </div>
      </div>

      <!-- 3. Starter Bag Items -->
      <div class="starter-section-card">
        <div class="starter-section-head">
          <div class="starter-section-title">
            <img src="../assets/ui/icons/ic_bag_64.png" class="adm-ico" alt="">
            3. ไอเทมในกระเป๋าเริ่มต้น (Starter Bag Items)
          </div>
          <span style="font-size:12px;color:var(--text-muted);">เพิ่มได้หลายรายการ เช่น หินตีบวก ยาฟื้นพลัง หรือชุดแฟชั่น</span>
        </div>

        <div class="starter-bag-add-bar">
          <div>
            <label for="stBagSearch">ค้นหาชื่อ/รหัสไอเทม</label>
            <input type="text" id="stBagSearch" placeholder="พิมพ์ค้นหา..." value="${esc(State.bagSearch)}">
          </div>
          <div>
            <label for="stBagItemSelect">เลือกไอเทม</label>
            <select id="stBagItemSelect">${buildAllItemOptions(State.bagSearch)}</select>
          </div>
          <div>
            <label for="stBagQty">จำนวน (Qty)</label>
            <input type="number" id="stBagQty" min="1" max="9999" value="10">
          </div>
          <div>
            <label for="stBagEnh">ตีบวก (+)</label>
            <select id="stBagEnh">${buildEnhanceOptions(0)}</select>
          </div>
          <button type="button" id="stBagAddBtn" class="btn btn-success" style="height:37px;">
            <img src="../assets/ui/icons/ic_admin_plus_64.png" class="adm-ico" alt=""> เพิ่มไอเทม
          </button>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ไอเทม (Item)</th>
                <th>จำนวน (Qty)</th>
                <th>ระดับตีบวก</th>
                <th>ระดับความหายาก</th>
                <th style="text-align:right;">ลบ</th>
              </tr>
            </thead>
            <tbody id="starterBagTableBody"></tbody>
          </table>
        </div>
      </div>

      <!-- 4. Welcome Mail -->
      <div class="starter-section-card">
        <div class="starter-section-head">
          <div class="starter-section-title">
            <img src="../assets/ui/icons/ic_mail_64.png" class="adm-ico" alt="">
            4. จดหมายต้อนรับอัตโนมัติ (Welcome Mail)
          </div>
          <span style="font-size:12px;color:var(--text-muted);">เว้นหัวข้อว่างไว้หากไม่ต้องการส่งจดหมายต้อนรับ</span>
        </div>

        <div class="form-group">
          <label for="stMailTitle">หัวข้อจดหมายต้อนรับ (Mail Title)</label>
          <input type="text" id="stMailTitle" maxlength="140" value="${esc(c.starter_mail_title || '')}" placeholder="เช่น ยินดีต้อนรับสู่ Pixel Legends Online!">
        </div>
        <div class="form-group" style="margin-bottom:0;">
          <label for="stMailBody">เนื้อหาจดหมายต้อนรับ (Mail Body)</label>
          <textarea id="stMailBody" rows="3" maxlength="1000" placeholder="ข้อความต้อนรับผู้เล่นใหม่...">${esc(c.starter_mail_body || '')}</textarea>
        </div>
      </div>

      <!-- Sticky Save Bar -->
      <div class="starter-action-bar">
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" id="stReloadBtn" class="btn btn-outline">
            <img src="../assets/ui/icons/ic_settings_64.png" class="adm-ico" alt=""> โหลดค่าล่าสุดจากฐานข้อมูล
          </button>
          <button type="button" id="stResetDefaultBtn" class="btn btn-warning">
            <img src="../assets/ui/icons/ic_admin_trash_64.png" class="adm-ico" alt=""> คืนค่าเริ่มต้นมาตรฐาน
          </button>
        </div>
        <button type="button" id="stSaveConfigBtn" class="btn btn-success" style="padding:10px 22px;font-size:14px;">
          <img src="../assets/ui/icons/ic_check_64.png" class="adm-ico" alt=""> บันทึกการตั้งค่าตัวละครเริ่มต้น (Save Config)
        </button>
      </div>
    `;

    // Bind live sync inputs
    ['stLevel', 'stExp', 'stVipLevel', 'stGold', 'stDiamonds', 'stStamina', 'stPetId', 'stMailTitle', 'stMailBody'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', syncFormToState);
        el.addEventListener('change', syncFormToState);
      }
    });
    mount.querySelectorAll('.st-live-sync').forEach((el) => {
      el.addEventListener('change', syncFormToState);
    });

    // Bag item search filter
    const searchEl = document.getElementById('stBagSearch');
    const selectEl = document.getElementById('stBagItemSelect');
    if (searchEl && selectEl) {
      searchEl.addEventListener('input', () => {
        State.bagSearch = searchEl.value;
        selectEl.innerHTML = buildAllItemOptions(State.bagSearch);
      });
    }

    // Add item to starter bag
    const addBtn = document.getElementById('stBagAddBtn');
    if (addBtn) {
      addBtn.addEventListener('click', async () => {
        const itemId = parseInt(document.getElementById('stBagItemSelect')?.value || '0', 10);
        const qty = Math.max(1, Math.min(9999, parseInt(document.getElementById('stBagQty')?.value || '1', 10) || 1));
        const enhance = Math.max(0, Math.min(15, parseInt(document.getElementById('stBagEnh')?.value || '0', 10) || 0));
        if (!itemId) {
          await notifyModal('เลือกไอเทมก่อนเพิ่ม', 'กรุณาเลือกไอเทมจากรายการก่อนกดเพิ่ม', 'warning');
          return;
        }
        if (!Array.isArray(State.config.starter_bag_items)) State.config.starter_bag_items = [];
        // Merge if exact same item_id + enhance already exists
        const existing = State.config.starter_bag_items.find((b) => Number(b.item_id) === itemId && Number(b.enhance || 0) === enhance);
        if (existing) {
          existing.qty = Math.min(9999, Number(existing.qty || 0) + qty);
        } else {
          State.config.starter_bag_items.push({ item_id: itemId, qty, enhance });
        }
        renderBagTable();
        notifyToast('เพิ่มไอเทมเข้าชุดกระเป๋าเริ่มต้นแล้ว (อย่าลืมกดบันทึก)', 'info');
      });
    }

    // Reload button
    document.getElementById('stReloadBtn')?.addEventListener('click', () => loadConfig(true));

    // Reset to safe baseline defaults
    document.getElementById('stResetDefaultBtn')?.addEventListener('click', async () => {
      const ok = typeof global.showGameConfirm === 'function'
        ? await global.showGameConfirm('คืนค่าเริ่มต้นมาตรฐาน', 'ต้องการรีเซ็ตฟอร์มเป็นค่าเริ่มต้นมาตรฐาน (Lv.1, ทอง 50,000, เพชร 1,000, VIP 0) หรือไม่? (ยังไม่บันทึกจนกว่าจะกดบันทึก)')
        : false;
      if (!ok) return;
      State.config = {
        starter_level: 1,
        starter_exp: 0,
        starter_vip_level: 0,
        starter_gold: 50000,
        starter_diamonds: 1000,
        starter_stamina: 100,
        starter_equipment: {
          weapon: { item_id: 0, enhance: 0 },
          cloth: { item_id: 0, enhance: 0 },
          hat: { item_id: 0, enhance: 0 },
          accessory: { item_id: 0, enhance: 0 },
          wing: { item_id: 0, enhance: 0 },
        },
        starter_bag_items: [],
        starter_pet_id: 0,
        starter_mail_title: 'ยินดีต้อนรับสู่ Pixel Legends Online!',
        starter_mail_body: 'ขอต้อนรับนักรบหน้าใหม่! ของขวัญและอุปกรณ์เริ่มต้นพร้อมใช้งานแล้ว ขอให้สนุกกับการผจญภัย!',
      };
      renderUI();
      notifyToast('รีเซ็ตฟอร์มเรียบร้อย กดบันทึกเพื่อนำค่าไปใช้จริง', 'info');
    });

    // Save button
    document.getElementById('stSaveConfigBtn')?.addEventListener('click', saveConfig);

    renderBagTable();
  }

  async function loadConfig(force = false) {
    const mount = document.getElementById('starterAdminMount');
    if (!mount) return;
    if (!force && State.loaded && State.config) {
      renderUI();
      return;
    }

    mount.innerHTML = `<div class="card" style="text-align:center;padding:30px;color:var(--text-secondary);">กำลังโหลดการตั้งค่าตัวละครเริ่มต้น...</div>`;
    try {
      const res = await fetch('api/system.php?action=get_starter_config', {
        method: 'GET',
        credentials: 'same-origin',
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error((data && data.error) || `HTTP ${res.status}`);
      }
      State.items = Array.isArray(data.items) ? data.items : [];
      State.itemsMap.clear();
      State.items.forEach((it) => State.itemsMap.set(Number(it.id), it));
      State.pets = Array.isArray(data.pets) ? data.pets : [];
      State.config = data.config || {};
      State.loaded = true;
      renderUI();
    } catch (err) {
      mount.innerHTML = `<div class="card" style="color:#fda4af;padding:24px;">โหลดข้อมูลไม่สำเร็จ: ${esc(err.message)}</div>`;
      await notifyModal('โหลดข้อมูลไม่สำเร็จ', err.message, 'error');
    }
  }

  async function saveConfig() {
    if (State.saving) return;
    syncFormToState();
    const btn = document.getElementById('stSaveConfigBtn');
    State.saving = true;
    if (btn) btn.disabled = true;

    try {
      const res = await fetch('api/system.php?action=save_starter_config', {
        method: 'POST',
        headers: getCsrfHeaders(true),
        credentials: 'same-origin',
        body: JSON.stringify({ config: State.config }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error((data && data.error) || `HTTP ${res.status}`);
      }
      if (data.config) {
        State.config = data.config;
      }
      renderSummaryStrip();
      notifyToast(data.message || 'บันทึกการตั้งค่าตัวละครเริ่มต้นเรียบร้อยแล้ว', 'success');
      await notifyModal('บันทึกสำเร็จ', data.message || 'บันทึกการตั้งค่าตัวละครเริ่มต้นเรียบร้อยแล้ว ตัวละครใหม่ทุกคนจะได้รับค่านี้ทันที', 'success');
    } catch (err) {
      notifyToast(err.message, 'error');
      await notifyModal('บันทึกไม่สำเร็จ', err.message, 'error');
    } finally {
      State.saving = false;
      if (btn) btn.disabled = false;
    }
  }

  global.StarterAdminPanel = {
    init() {
      loadConfig(false);
    },
    reload() {
      loadConfig(true);
    },
  };
})(window);
