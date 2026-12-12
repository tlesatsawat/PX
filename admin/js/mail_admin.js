/**
 * Pixel Legends Online - Admin Panel Mail Broadcast Module
 * Single-player gift/compensation or Server-wide All-Player Broadcast with Gold/Diamond/Items (+Enhance).
 */
(function (global) {
  'use strict';

  const State = {
    mails: [],
    characters: [],
    items: [],
    targetType: 'ALL',
    attachedItems: [], // max 5 rows: { item_id, qty, enhance_level }
    sending: false,
  };

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  async function init() {
    await loadAndRender();
  }

  async function loadAndRender() {
    const host = document.getElementById('mailAdminMount');
    if (!host) return;
    host.innerHTML = '<div class="card" style="padding:20px; text-align:center;">กำลังโหลดระบบส่งจดหมาย...</div>';
    try {
      const res = await fetch('api/mail.php?action=list', { credentials: 'same-origin' });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      State.mails = Array.isArray(data.mails) ? data.mails : [];
      State.characters = Array.isArray(data.characters) ? data.characters : [];
      State.items = Array.isArray(data.items) ? data.items : [];
      render();
    } catch (err) {
      host.innerHTML = `<div class="card" style="padding:20px; color:#f87171;">โหลดระบบจดหมายไม่สำเร็จ: ${esc(err.message)}</div>`;
    }
  }

  function setTargetType(type) {
    State.targetType = type === 'SINGLE' ? 'SINGLE' : 'ALL';
    const wrap = document.getElementById('mail-admin-recipient-wrap');
    if (wrap) {
      wrap.style.display = State.targetType === 'SINGLE' ? 'block' : 'none';
    }
  }

  function addAttachmentRow() {
    if (State.attachedItems.length >= 5) {
      alert('แนบไอเทมได้สูงสุด 5 รายการต่อจดหมาย 1 ฉบับ (เพื่อให้พอดีช่องแสดงผลในเกม)');
      return;
    }
    const firstItemId = State.items.length > 0 ? Number(State.items[0].id) : 0;
    State.attachedItems.push({ item_id: firstItemId, qty: 1, enhance_level: 0 });
    renderAttachmentRows();
  }

  function removeAttachmentRow(idx) {
    State.attachedItems.splice(idx, 1);
    renderAttachmentRows();
  }

  function updateAttachmentRow(idx, key, val) {
    const row = State.attachedItems[idx];
    if (!row) return;
    if (key === 'qty') row.qty = Math.max(1, Math.min(999, Number(val || 1)));
    else if (key === 'enhance_level') row.enhance_level = Math.max(0, Math.min(15, Number(val || 0)));
    else row[key] = Number(val || 0);
  }

  function renderAttachmentRows() {
    const box = document.getElementById('mail-admin-items-box');
    if (!box) return;
    if (State.attachedItems.length === 0) {
      box.innerHTML = '<div style="font-size:12px; color:var(--text-muted); padding:8px 0;">ยังไม่ได้แนบไอเทม (สามารถส่งเฉพาะข้อความ หรือ Gold / Diamond ได้)</div>';
      return;
    }

    const enhOptions = (cur) => {
      const opts = [];
      for (let i = 0; i <= 15; i += 1) {
        opts.push(`<option value="${i}" ${Number(cur) === i ? 'selected' : ''}>+${i}</option>`);
      }
      return opts.join('');
    };

    box.innerHTML = State.attachedItems.map((row, idx) => `
      <div style="display:grid; grid-template-columns:1fr 90px 100px auto; gap:8px; align-items:center; margin-top:6px;">
        <select onchange="MailAdminPanel.updateAttachmentRow(${idx}, 'item_id', this.value)">
          ${State.items.map((it) => `<option value="${it.id}" ${Number(row.item_id) === Number(it.id) ? 'selected' : ''}>[#${it.id}] ${esc(it.name)} (${esc(it.rarity)})</option>`).join('')}
        </select>
        <input type="number" min="1" max="999" value="${Number(row.qty || 1)}" title="จำนวนชิ้น" onchange="MailAdminPanel.updateAttachmentRow(${idx}, 'qty', this.value)" placeholder="จำนวน">
        <select title="ระดับตีบวก" onchange="MailAdminPanel.updateAttachmentRow(${idx}, 'enhance_level', this.value)">
          ${enhOptions(row.enhance_level)}
        </select>
        <button type="button" class="btn btn-danger btn-sm" onclick="MailAdminPanel.removeAttachmentRow(${idx})">ลบ</button>
      </div>
    `).join('');
  }

  async function sendMail(ev) {
    if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
    if (State.sending) return;

    const recipientName = String((document.getElementById('mail-admin-recipient') || {}).value || '').trim();
    const senderName = String((document.getElementById('mail-admin-sender') || {}).value || 'Admin').trim();
    const title = String((document.getElementById('mail-admin-title') || {}).value || '').trim();
    const content = String((document.getElementById('mail-admin-content') || {}).value || '').trim();
    const gold = Math.max(0, Number((document.getElementById('mail-admin-gold') || {}).value || 0));
    const diamond = Math.max(0, Number((document.getElementById('mail-admin-diamond') || {}).value || 0));
    const expireDays = Math.max(1, Math.min(90, Number((document.getElementById('mail-admin-days') || {}).value || 30)));

    if (!title) {
      alert('กรุณาระบุหัวข้อจดหมาย');
      return;
    }
    if (State.targetType === 'SINGLE' && !recipientName) {
      alert('กรุณาระบุชื่อตัวละครผู้รับ');
      return;
    }

    State.sending = true;
    const btn = document.getElementById('mail-admin-submit-btn');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'กำลังส่งจดหมาย...';
    }
    try {
      const csrf = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
      const headers = { 'Content-Type': 'application/json' };
      if (csrf) headers['X-CSRF-Token'] = csrf;
      const res = await fetch('api/mail.php', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: JSON.stringify({
          action: 'send',
          target_type: State.targetType,
          recipient_name: recipientName,
          sender_name: senderName || 'Admin',
          title,
          content,
          gold,
          diamond,
          expire_days: expireDays,
          items: State.attachedItems,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'ส่งจดหมายไม่สำเร็จ');
      }
      alert(data.message || 'ส่งจดหมายสำเร็จ!');
      State.attachedItems = [];
      await loadAndRender();
    } catch (err) {
      alert('เกิดข้อผิดพลาด: ' + err.message);
    } finally {
      State.sending = false;
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'ส่งจดหมาย & แจกของรางวัลทันที';
      }
    }
  }

  async function deleteHistory(id) {
    if (!confirm(`ยืนยันลบประวัติจดหมาย #${id} (ผู้เล่นที่ยังไม่กดรับจะไม่สามารถรับฉบับนี้ได้อีก)?`)) return;
    try {
      const csrf = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
      const headers = { 'Content-Type': 'application/json' };
      if (csrf) headers['X-CSRF-Token'] = csrf;
      const res = await fetch('api/mail.php', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: JSON.stringify({ action: 'delete', id: Number(id) }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'ลบไม่สำเร็จ');
      await loadAndRender();
    } catch (err) {
      alert('ลบไม่สำเร็จ: ' + err.message);
    }
  }

  function render() {
    const host = document.getElementById('mailAdminMount');
    if (!host) return;

    const charDatalist = State.characters.map((c) =>
      `<option value="${esc(c.name)}">${esc(c.name)} (Lv.${Number(c.level || 1)})</option>`
    ).join('');

    const historyRows = State.mails.length === 0
      ? '<tr><td colspan="6" style="text-align:center; padding:24px; color:var(--text-muted);">ยังไม่มีประวัติการส่งจดหมายในระบบ</td></tr>'
      : State.mails.map((m) => {
          const att = m.attachments || { gold: 0, diamond: 0, items: [] };
          const parts = [];
          if (att.gold > 0) parts.push(`<span style="color:#facc15;">${Number(att.gold).toLocaleString()} Gold</span>`);
          if (att.diamond > 0) parts.push(`<span style="color:#38bdf8;">${Number(att.diamond).toLocaleString()} Diamond</span>`);
          (att.items || []).forEach((it) => {
            const spr = it.pixel_sprite
              ? `<img src="../${esc(String(it.pixel_sprite).replace(/^\/+/, ''))}" style="width:18px;height:18px;vertical-align:middle;image-rendering:pixelated;margin-right:3px;">`
              : '';
            const enh = Number(it.enhance_level || 0) > 0 ? ` <strong style="color:#fbbf24;">+${it.enhance_level}</strong>` : '';
            parts.push(`${spr}${esc(it.name)}${enh} x${it.qty}`);
          });
          const isBroad = Number(m.recipient_id) === 0;
          return `
            <tr>
              <td>#${m.id}<div style="font-size:11px;color:var(--text-muted);">${esc(String(m.created_at || '').slice(0, 16))}</div></td>
              <td>
                <span style="font-weight:700; color:${isBroad ? '#a855f7' : '#38bdf8'};">${esc(m.recipient_label)}</span>
              </td>
              <td>
                <div style="font-weight:700; color:#f8fafc;">${esc(m.title)}</div>
                <div style="font-size:11px; color:var(--text-muted); max-width:280px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">จาก: ${esc(m.sender_name)} • ${esc(m.content)}</div>
              </td>
              <td style="font-size:12px;">${parts.join(' • ') || '<span style="color:var(--text-muted);">ไม่มีของแนบ</span>'}</td>
              <td style="font-size:11px; color:var(--text-muted);">${esc(String(m.expires_at || '').slice(0, 10))}</td>
              <td>
                <button type="button" class="btn btn-danger btn-sm" onclick="MailAdminPanel.deleteHistory(${m.id})">ลบ</button>
              </td>
            </tr>
          `;
        }).join('');

    host.innerHTML = `
      <div class="card" style="padding:18px; margin-bottom:16px;">
        <h3 style="margin-top:0; color:#facc15;">ส่งจดหมาย &amp; แจกของรางวัล (Mail Broadcast)</h3>
        <form onsubmit="MailAdminPanel.sendMail(event)">
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:12px;">
            <div class="form-group">
              <label>กลุ่มผู้รับจดหมาย</label>
              <select id="mail-admin-target-type" onchange="MailAdminPanel.setTargetType(this.value)">
                <option value="ALL" ${State.targetType === 'ALL' ? 'selected' : ''}>ผู้เล่นทุกคนทั้งเซิร์ฟเวอร์ (All Players)</option>
                <option value="SINGLE" ${State.targetType === 'SINGLE' ? 'selected' : ''}>ระบุชื่อตัวละคร (Single Player)</option>
              </select>
            </div>
            <div class="form-group" id="mail-admin-recipient-wrap" style="display:${State.targetType === 'SINGLE' ? 'block' : 'none'};">
              <label>ชื่อตัวละครผู้รับ (เลือกหรือพิมพ์ชื่อ)</label>
              <input id="mail-admin-recipient" list="mailAdminCharDatalist" type="text" placeholder="ระบุชื่อตัวละคร...">
              <datalist id="mailAdminCharDatalist">${charDatalist}</datalist>
            </div>
            <div class="form-group">
              <label>ชื่อผู้ส่งที่แสดง (Sender)</label>
              <input id="mail-admin-sender" type="text" value="Admin" placeholder="เช่น Admin หรือ ระบบชดเชย">
            </div>
            <div class="form-group">
              <label>อายุจดหมาย (วัน)</label>
              <input id="mail-admin-days" type="number" min="1" max="90" value="30">
            </div>
          </div>

          <div class="form-group">
            <label>หัวข้อจดหมาย (Title)</label>
            <input id="mail-admin-title" type="text" placeholder="เช่น รางวัลชดเชยปิดปรับปรุงเซิร์ฟเวอร์ หรือ ของขวัญต้อนรับผู้กล้า" required>
          </div>
          <div class="form-group">
            <label>ข้อความเนื้อหา (Content)</label>
            <textarea id="mail-admin-content" rows="3" placeholder="รายละเอียดข้อความถึงผู้เล่น..."></textarea>
          </div>

          <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
            <div class="form-group">
              <label>แนบเหรียญทอง (Gold)</label>
              <input id="mail-admin-gold" type="number" min="0" value="0">
            </div>
            <div class="form-group">
              <label>แนบเพชร (Diamond / Gem)</label>
              <input id="mail-admin-diamond" type="number" min="0" value="0">
            </div>
          </div>

          <div class="card" style="padding:12px; background:rgba(15,23,42,0.55); border:1px solid var(--border); margin-bottom:14px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <strong style="font-size:13px; color:#facc15;">แนบไอเทมจากคลังระบบ (สูงสุด 5 รายการ — ระบุจำนวน &amp; ระดับตีบวกได้)</strong>
              <button type="button" class="btn btn-outline btn-sm" onclick="MailAdminPanel.addAttachmentRow()">+ เพิ่มไอเทมแนบ</button>
            </div>
            <div id="mail-admin-items-box" style="margin-top:8px;"></div>
          </div>

          <div style="display:flex; justify-content:flex-end; gap:10px;">
            <button type="button" class="btn btn-outline" onclick="MailAdminPanel.loadAndRender()">รีเฟรชข้อมูล</button>
            <button type="submit" id="mail-admin-submit-btn" class="btn btn-primary">ส่งจดหมาย &amp; แจกของรางวัลทันที</button>
          </div>
        </form>
      </div>

      <div class="card" style="padding:16px;">
        <h3 style="margin-top:0;">ประวัติการส่งจดหมายของแอดมิน (ล่าสุด 60 ฉบับ)</h3>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>รหัส / วันที่</th>
                <th>ผู้รับ</th>
                <th>หัวข้อ &amp; เนื้อหา</th>
                <th>ของรางวัลที่แนบ</th>
                <th>หมดอายุ</th>
                <th>จัดการ</th>
              </tr>
            </thead>
            <tbody>${historyRows}</tbody>
          </table>
        </div>
      </div>
    `;
    renderAttachmentRows();
  }

  global.MailAdminPanel = {
    init,
    loadAndRender,
    setTargetType,
    addAttachmentRow,
    removeAttachmentRow,
    updateAttachmentRow,
    sendMail,
    deleteHistory,
  };
})(window);
