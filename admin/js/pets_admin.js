/**
 * Pixel Legends Online - Admin Pet & Companion Pixel Art Manager
 * Syncs with assets/sprites/pets/ so custom Hi-Bit 128x128 Pet Pixel Art
 * (e.g. from Free Buff) can be uploaded, picked, previewed alongside the hero, and sold/equipped.
 */
(function (global) {
  'use strict';

  const State = {
    pets: [],
    assets: [],
    editingId: 0,
    pixelSprite: '',
    wearSprite: '',
    saving: false,
    heroGuide: 'legend',
    guideLoaded: false,
  };

  const GuideImages = {
    legendBody: new Image(),
    legendHead: new Image(),
    classicBody: new Image(),
    classicHead: new Image(),
    classicHair: new Image(),
    petImg: new Image(),
  };

  function resolvePreviewSrc(src) {
    let s = String(src || '').trim();
    if (!s) return '';
    if (!s.startsWith('data:') && s.includes('assets/sprites/pets/') && !s.includes('?')) {
      s = `${s}?v=pet3`;
    }
    if (s.startsWith('data:') || s.startsWith('http') || s.startsWith('../') || s.startsWith('/')) {
      return s;
    }
    return '../' + s;
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getCsrfHeaders(isJson = true) {
    const headers = {};
    if (isJson) headers['Content-Type'] = 'application/json';
    const csrf = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
    if (csrf) headers['X-CSRF-Token'] = csrf;
    return headers;
  }

  function initGuideSprites() {
    if (State.guideLoaded) return;
    State.guideLoaded = true;
    const onLoad = () => renderHeroCompanionPreview();
    [
      [GuideImages.legendBody, '../assets/sprites/body/body_legend_boy.png'],
      [GuideImages.legendHead, '../assets/sprites/head/head_legend_boy.png'],
      [GuideImages.classicBody, '../assets/sprites/body/body_villager.png'],
      [GuideImages.classicHead, '../assets/sprites/head/head_base_m.png'],
      [GuideImages.classicHair, '../assets/sprites/hair/hair_1.png'],
    ].forEach(([img, src]) => {
      img.onload = onLoad;
      img.src = src;
    });
    GuideImages.petImg.onload = onLoad;
  }

  function setPetPreviewImage(src) {
    const resolved = resolvePreviewSrc(src);
    if (!resolved) {
      GuideImages.petImg.removeAttribute('src');
      renderHeroCompanionPreview();
      return;
    }
    GuideImages.petImg.src = resolved;
  }

  function renderHeroCompanionPreview() {
    const canvas = document.getElementById('petHeroPreviewCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = false;

    // Subtle dark pixel studio backdrop + 128x128 guide lines
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 32; x < w; x += 32) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 32; y < h; y += 32) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    // Ground platform under hero and companion
    ctx.fillStyle = 'rgba(2, 6, 23, 0.65)';
    ctx.beginPath();
    ctx.ellipse(w * 0.56, h * 0.83, 56, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Companion shadow
    const petReady = GuideImages.petImg.complete && GuideImages.petImg.naturalWidth > 0;
    if (petReady) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.beginPath();
      ctx.ellipse(w * 0.24, h * 0.81, 28, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw sample 128x128 Hero on the right side
    const heroBoxSize = Math.round(w * 0.72);
    const heroX = Math.round(w * 0.56 - heroBoxSize * 0.5);
    const heroY = Math.round(h * 0.14);

    if (State.heroGuide === 'classic') {
      if (GuideImages.classicBody.complete && GuideImages.classicBody.naturalWidth > 0) {
        ctx.drawImage(GuideImages.classicBody, heroX, heroY, heroBoxSize, heroBoxSize);
      }
      if (GuideImages.classicHead.complete && GuideImages.classicHead.naturalWidth > 0) {
        ctx.drawImage(GuideImages.classicHead, heroX, heroY, heroBoxSize, heroBoxSize);
      }
      if (GuideImages.classicHair.complete && GuideImages.classicHair.naturalWidth > 0) {
        ctx.drawImage(GuideImages.classicHair, heroX, heroY, heroBoxSize, heroBoxSize);
      }
    } else {
      if (GuideImages.legendBody.complete && GuideImages.legendBody.naturalWidth > 0) {
        ctx.drawImage(GuideImages.legendBody, heroX, heroY, heroBoxSize, heroBoxSize);
      }
      if (GuideImages.legendHead.complete && GuideImages.legendHead.naturalWidth > 0) {
        ctx.drawImage(GuideImages.legendHead, heroX, heroY, heroBoxSize, heroBoxSize);
      }
    }

    // Draw Pet hovering cleanly behind/beside the Hero (left side of character)
    if (petReady) {
      const petSize = Math.round(w * 0.36);
      const petX = Math.round(w * 0.24 - petSize * 0.5);
      const petY = Math.round(h * 0.42);
      ctx.drawImage(GuideImages.petImg, petX, petY, petSize, petSize);
    } else {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ยังไม่มีสไปรท์สัตว์เลี้ยง', w * 0.25, h * 0.56);
    }

    const resBadge = document.getElementById('petSpriteMetaLabel');
    if (resBadge) {
      if (petReady) {
        resBadge.textContent = `${GuideImages.petImg.naturalWidth}×${GuideImages.petImg.naturalHeight} px (${State.wearSprite || State.pixelSprite ? 'พร้อมใช้งาน' : ''})`;
      } else {
        resBadge.textContent = 'แนะนำ 128×128 px PNG พื้นหลังโปร่งใส';
      }
    }
  }

  async function init() {
    initGuideSprites();
    await loadAndRender();
  }

  async function loadAndRender() {
    const host = document.getElementById('petAdminMount');
    if (!host) return;
    if (!host.dataset.mounted) {
      renderShell(host);
      host.dataset.mounted = '1';
      bindEvents();
    }
    try {
      const res = await fetch('api/pets.php?action=list', { credentials: 'same-origin' });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      State.pets = Array.isArray(data.pets) ? data.pets : [];
      State.assets = Array.isArray(data.assets) ? data.assets : [];
      renderAssetPicker();
      renderPetsTable();
      renderHeroCompanionPreview();
    } catch (err) {
      const tbody = document.getElementById('petsTableBody');
      if (tbody) {
        tbody.innerHTML = `<tr><td colspan="6" style="color:#f87171;text-align:center;">โหลดข้อมูลสัตว์เลี้ยงไม่สำเร็จ: ${esc(err.message)}</td></tr>`;
      }
    }
  }

  function renderShell(host) {
    host.innerHTML = `
      <div class="grid-2" style="align-items:start;">
        <div class="card">
          <div class="card-header">
            <div class="card-title" id="petFormTitle">เพิ่ม / แก้ไขสัตว์เลี้ยง (Pet Manager &amp; 128×128 Sprite)</div>
            <button type="button" class="btn btn-outline btn-sm" id="petResetFormBtn">+ สร้างใหม่</button>
          </div>
          <form id="petForm">
            <input type="hidden" id="petIdField" value="0">

            <div style="display:flex;gap:14px;align-items:flex-start;flex-wrap:wrap;margin-bottom:14px;padding:12px;background:rgba(15,23,42,0.55);border:1px solid rgba(148,163,184,0.22);border-radius:10px;">
              <div>
                <canvas id="petHeroPreviewCanvas" width="224" height="224" style="width:168px;height:168px;border:1px solid rgba(251,191,36,0.45);border-radius:8px;image-rendering:pixelated;display:block;"></canvas>
                <div style="display:flex;gap:6px;margin-top:6px;">
                  <button type="button" class="tool-btn active" id="petGuideLegendBtn" style="flex:1;justify-content:center;font-size:11px;padding:4px 6px;">ตัวอย่าง Hero 128px</button>
                  <button type="button" class="tool-btn" id="petGuideClassicBtn" style="flex:1;justify-content:center;font-size:11px;padding:4px 6px;">ตัวอย่าง Classic</button>
                </div>
              </div>
              <div style="flex:1;min-width:210px;display:flex;flex-direction:column;gap:8px;">
                <div style="font-size:12px;font-weight:700;color:#fbbf24;">Pixel Art สัตว์เลี้ยง (128×128 Hi-Bit PNG)</div>
                <div id="petSpriteMetaLabel" style="font-size:11px;color:#94a3b8;">แนะนำ 128×128 px PNG พื้นหลังโปร่งใส</div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <label class="tool-btn" for="petUploadPngInput" style="margin:0;cursor:pointer;">อัปโหลด PNG เข้า assets/sprites/pets/</label>
                  <input type="file" id="petUploadPngInput" accept="image/png,image/webp,image/gif" class="hidden">
                </div>
                <div class="form-group" style="margin:0;">
                  <label style="font-size:11px;">ชื่อไฟล์เวลาบันทึกเข้า Server (เฉพาะตอนอัปโหลดใหม่)</label>
                  <input type="text" id="petUploadFilename" placeholder="เช่น pet_fire_dragon (ว่างไว้ใช้ชื่อไฟล์เดิม)">
                </div>
                <div class="form-group" style="margin:0;">
                  <label style="font-size:11px;">Path / Data URL ไอคอนสัตว์เลี้ยง (pixel_sprite)</label>
                  <input type="text" id="petPixelSpriteInput" placeholder="assets/sprites/pets/pet_dragon.png">
                </div>
                <div class="form-group" style="margin:0;">
                  <label style="font-size:11px;">Path ภาพคู่หูข้างตัวละคร (wear_sprite — ว่างไว้ใช้ภาพเดียวกัน)</label>
                  <input type="text" id="petWearSpriteInput" placeholder="ใช้ภาพเดียวกับ pixel_sprite อัตโนมัติ">
                </div>
              </div>
            </div>

            <div class="form-grid">
              <div class="form-group">
                <label>รหัสสัตว์เลี้ยง (Code)</label>
                <input type="text" id="petCodeInput" placeholder="เช่น pet_fire_fox (อัตโนมัติถ้าว่าง)">
              </div>
              <div class="form-group">
                <label>ชื่อสัตว์เลี้ยง *</label>
                <input type="text" id="petNameInput" required placeholder="เช่น ลูกมังกรเพลิง (Ignis)">
              </div>
              <div class="form-group">
                <label>ธาตุ (Element)</label>
                <select id="petElementSelect">
                  <option value="fire">ไฟ (Fire)</option>
                  <option value="water">น้ำ (Water)</option>
                  <option value="earth">ดิน (Earth)</option>
                  <option value="wind">ลม (Wind)</option>
                  <option value="light">แสง (Light)</option>
                  <option value="dark">ความมืด (Dark)</option>
                </select>
              </div>
              <div class="form-group">
                <label>ระดับความหายาก (Rarity)</label>
                <select id="petRaritySelect">
                  <option value="common">Common</option>
                  <option value="uncommon">Uncommon</option>
                  <option value="rare">Rare</option>
                  <option value="epic">Epic</option>
                  <option value="legendary">Legendary</option>
                  <option value="ancient">Ancient</option>
                </select>
              </div>
            </div>

            <div style="display:grid;grid-template-columns:repeat(5, minmax(0, 1fr));gap:8px;margin-top:8px;">
              <div class="form-group"><label>+HP</label><input type="number" id="petBonusHp" min="0" value="150"></div>
              <div class="form-group"><label>+ATK</label><input type="number" id="petBonusAtk" min="0" value="12"></div>
              <div class="form-group"><label>+DEF</label><input type="number" id="petBonusDef" min="0" value="10"></div>
              <div class="form-group"><label>+AGI</label><input type="number" id="petBonusAgi" min="0" value="8"></div>
              <div class="form-group"><label>+LUK</label><input type="number" id="petBonusLuk" min="0" value="8"></div>
            </div>

            <div class="form-grid" style="margin-top:6px;">
              <div class="form-group">
                <label>ชื่อสกิลติดตัว (Skill Name)</label>
                <input type="text" id="petSkillName" value="พลังคู่ใจ">
              </div>
              <div class="form-group">
                <label>สีออร่า / ไอคอนสำรอง</label>
                <input type="color" id="petIconColor" value="#f97316" style="height:38px;padding:2px;">
              </div>
            </div>
            <div class="form-group" style="margin-top:6px;">
              <label>คำอธิบายสกิลสัตว์เลี้ยง</label>
              <textarea id="petSkillDesc" rows="2">ช่วยเพิ่มพลังต่อสู้และค่าสเตตัสให้เจ้าของ</textarea>
            </div>

            <div class="form-grid" style="margin-top:6px;">
              <div class="form-group">
                <label>ราคาซื้อในร้าน (Gold)</label>
                <input type="number" id="petBuyGold" min="0" value="5000">
              </div>
              <div class="form-group">
                <label>ราคาซื้อในร้าน (Diamond / Gems)</label>
                <input type="number" id="petBuyGems" min="0" value="0">
              </div>
            </div>

            <div style="margin-top:10px;padding:10px;border-radius:8px;background:rgba(15,23,42,0.7);border:1px solid rgba(56,189,248,0.35);">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                <strong style="font-size:12.5px;color:#38bdf8;">ขั้นวิวัฒนาการหลายขั้น (pet_evolution_stages)</strong>
                <button type="button" class="btn btn-outline btn-sm" onclick="PetAdminPanel.addEvoStage()">+ เพิ่มขั้นวิวัฒนาการ</button>
              </div>
              <div id="petEvoStagesList" style="display:flex;flex-direction:column;gap:8px;"></div>
            </div>

            <div style="display:flex;justify-content:space-between;align-items:center;margin-top:12px;">
              <label style="display:flex;align-items:center;gap:6px;cursor:pointer;font-size:12.5px;">
                <input type="checkbox" id="petIsActive" checked style="width:auto;"> เปิดใช้งานในเกมและร้านค้าสัตว์เลี้ยง
              </label>
              <button type="submit" class="btn btn-primary" id="petSaveBtn">บันทึกสัตว์เลี้ยง</button>
            </div>
          </form>
        </div>

        <div style="display:flex;flex-direction:column;gap:14px;">
          <div class="card">
            <div class="card-header">
              <div class="card-title">คลังสไปรท์สัตว์เลี้ยง (assets/sprites/pets/ — รองรับ Free Buff)</div>
              <button type="button" class="btn btn-outline btn-sm" id="petRefreshAssetsBtn">รีเฟรชคลังภาพ</button>
            </div>
            <div style="font-size:11.5px;color:var(--text-secondary);margin-bottom:8px;">
              นำไฟล์ PNG จาก Free Buff ไปวางใน <code style="color:#fbbf24;">assets/sprites/pets/</code> หรืออัปโหลดจากปุ่มฝั่งซ้าย แล้วคลิกเลือกภาพด้านล่างเพื่อผูกกับสัตว์เลี้ยงทันที
            </div>
            <div id="petAssetGrid" style="display:grid;grid-template-columns:repeat(auto-fill, minmax(76px, 1fr));gap:8px;max-height:220px;overflow-y:auto;padding:4px;"></div>
          </div>

          <div class="card">
            <div class="card-header">
              <div class="card-title">รายชื่อสัตว์เลี้ยงทั้งหมดในระบบ</div>
            </div>
            <div class="table-wrap" style="max-height:430px;overflow-y:auto;">
              <table>
                <thead>
                  <tr>
                    <th>ภาพ / ID</th>
                    <th>ชื่อ &amp; สกิล</th>
                    <th>โบนัสสเตตัส</th>
                    <th>ราคาขาย</th>
                    <th>สถานะ</th>
                    <th>จัดการ</th>
                  </tr>
                </thead>
                <tbody id="petsTableBody">
                  <tr><td colspan="6" style="text-align:center;color:var(--text-muted);">กำลังโหลด...</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function bindEvents() {
    document.getElementById('petResetFormBtn')?.addEventListener('click', resetForm);
    document.getElementById('petRefreshAssetsBtn')?.addEventListener('click', loadAndRender);
    document.getElementById('petForm')?.addEventListener('submit', savePet);

    document.getElementById('petGuideLegendBtn')?.addEventListener('click', () => {
      State.heroGuide = 'legend';
      document.getElementById('petGuideLegendBtn')?.classList.add('active');
      document.getElementById('petGuideClassicBtn')?.classList.remove('active');
      renderHeroCompanionPreview();
    });
    document.getElementById('petGuideClassicBtn')?.addEventListener('click', () => {
      State.heroGuide = 'classic';
      document.getElementById('petGuideClassicBtn')?.classList.add('active');
      document.getElementById('petGuideLegendBtn')?.classList.remove('active');
      renderHeroCompanionPreview();
    });

    const pixelInput = document.getElementById('petPixelSpriteInput');
    const wearInput = document.getElementById('petWearSpriteInput');
    pixelInput?.addEventListener('input', () => {
      State.pixelSprite = pixelInput.value.trim();
      setPetPreviewImage(State.wearSprite || State.pixelSprite);
    });
    wearInput?.addEventListener('input', () => {
      State.wearSprite = wearInput.value.trim();
      setPetPreviewImage(State.wearSprite || State.pixelSprite);
    });

    document.getElementById('petUploadPngInput')?.addEventListener('change', (ev) => {
      const file = ev.target.files?.[0];
      if (!file) return;
      uploadSpriteFileToServer(file);
      ev.target.value = '';
    });
  }

  async function uploadSpriteFileToServer(file) {
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('อ่านไฟล์ไม่สำเร็จ'));
        reader.readAsDataURL(file);
      });

      // Normalize to PNG dataURL with nearest-neighbor crisp rendering
      const pngDataUrl = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          const target = (img.naturalWidth === 128 && img.naturalHeight === 128)
            ? 128
            : (img.naturalWidth >= 96 || img.naturalHeight >= 96 ? 128 : Math.max(64, img.naturalWidth, img.naturalHeight));
          const c = document.createElement('canvas');
          c.width = target;
          c.height = target;
          const ctx = c.getContext('2d');
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(img, 0, 0, target, target);
          resolve(c.toDataURL('image/png'));
        };
        img.onerror = () => reject(new Error('ไฟล์รูปภาพไม่ถูกต้อง'));
        img.src = dataUrl;
      });

      const customName = (document.getElementById('petUploadFilename')?.value || '').trim();
      const uploadName = customName || file.name;
      const res = await fetch('api/pets.php?action=upload_asset', {
        method: 'POST',
        credentials: 'same-origin',
        headers: getCsrfHeaders(true),
        body: JSON.stringify({ filename: uploadName, data_url: pngDataUrl }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      selectAsset(data.path);
      if (typeof global.AdminToast === 'function') global.AdminToast(data.message, 'success');
      await loadAndRender();
    } catch (err) {
      await showGameAlert('อัปโหลดไม่สำเร็จ', `อัปโหลดสไปรท์ไม่สำเร็จ: ${err.message}`, 'error');
    }
  }

  function selectAsset(path) {
    State.pixelSprite = path;
    State.wearSprite = path;
    const pInp = document.getElementById('petPixelSpriteInput');
    const wInp = document.getElementById('petWearSpriteInput');
    if (pInp) pInp.value = path;
    if (wInp) wInp.value = path;
    setPetPreviewImage(path);
    renderAssetPicker();
  }

  function renderAssetPicker() {
    const grid = document.getElementById('petAssetGrid');
    if (!grid) return;
    const petAssets = State.assets.filter((a) => a.group === 'pets');
    const otherAssets = State.assets.filter((a) => a.group !== 'pets');
    const ordered = [...petAssets, ...otherAssets];
    if (ordered.length === 0) {
      grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;font-size:12px;color:var(--text-muted);padding:12px;">ยังไม่มีไฟล์ PNG ใน assets/sprites/pets/</div>';
      return;
    }
    const current = (document.getElementById('petPixelSpriteInput')?.value || State.pixelSprite || '').trim();
    grid.innerHTML = ordered.map((a) => {
      const selected = current === a.path;
      const isPetFolder = a.group === 'pets';
      return `
        <button type="button" onclick="PetAdminPanel.selectAsset('${esc(a.path)}')"
          title="${esc(a.path)}"
          style="display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px;border-radius:8px;cursor:pointer;background:${selected ? 'rgba(251,191,36,0.18)' : 'rgba(15,23,42,0.7)'};border:1px solid ${selected ? '#fbbf24' : (isPetFolder ? 'rgba(56,189,248,0.45)' : 'rgba(148,163,184,0.22)')};color:#e2e8f0;">
          <img src="${esc(resolvePreviewSrc(a.path))}" alt="${esc(a.name)}" style="width:44px;height:44px;object-fit:contain;image-rendering:pixelated;">
          <span style="font-size:9.5px;max-width:68px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:${isPetFolder ? '#7dd3fc' : '#94a3b8'};">${esc(a.name)}</span>
        </button>
      `;
    }).join('');
  }

  function renderPetsTable() {
    const tbody = document.getElementById('petsTableBody');
    if (!tbody) return;
    if (State.pets.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-muted);">ยังไม่มีสัตว์เลี้ยงในฐานข้อมูล</td></tr>';
      return;
    }
    tbody.innerHTML = State.pets.map((p) => {
      const src = resolvePreviewSrc(p.pixel_sprite || p.wear_sprite);
      const thumb = src
        ? `<img src="${esc(src)}" alt="${esc(p.name)}" style="width:40px;height:40px;object-fit:contain;image-rendering:pixelated;">`
        : `<div style="width:36px;height:36px;border-radius:6px;background:${esc(p.icon_color)};border:2px solid rgba(255,255,255,0.25);"></div>`;
      const activeBadge = Number(p.is_active) === 1
        ? '<span class="badge badge-active">เปิดขาย/ใช้งาน</span>'
        : '<span class="badge badge-banned">ซ่อนอยู่</span>';
      return `
        <tr>
          <td>
            <div style="display:flex;align-items:center;gap:8px;">
              <div class="sprite-thumb">${thumb}</div>
              <div>
                <div style="font-weight:700;">#${p.id}</div>
                <div style="font-size:10.5px;color:var(--text-muted);">${esc(p.code)}</div>
              </div>
            </div>
          </td>
          <td>
            <strong>${esc(p.name)}</strong> <span class="badge rarity-${esc(p.rarity)}">${esc(p.rarity)}</span>
            <div style="font-size:11px;color:#38bdf8;">[${esc(p.element)}] ${esc(p.skill_name)}</div>
            <div style="font-size:10.5px;color:var(--text-secondary);max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(p.skill_desc)}</div>
          </td>
          <td style="font-size:11.5px;">
            HP +${p.bonus_hp} • ATK +${p.bonus_atk}<br>
            DEF +${p.bonus_def} • AGI +${p.bonus_agi} • LUK +${p.bonus_luk}
          </td>
          <td style="font-size:11.5px;">
            <div style="color:#fde047;">${Number(p.buy_gold || 0).toLocaleString()} Gold</div>
            <div style="color:#38bdf8;">${Number(p.buy_gems || 0).toLocaleString()} Gems</div>
          </td>
          <td>
            ${activeBadge}
            <div style="font-size:10.5px;color:var(--text-muted);margin-top:3px;">เจ้าของ ${Number(p.owner_count || 0)} คน</div>
          </td>
          <td>
            <div style="display:flex;gap:5px;flex-wrap:wrap;">
              <button type="button" class="btn btn-outline btn-sm" onclick="PetAdminPanel.openEdit(${p.id})">แก้ไข</button>
              <button type="button" class="btn btn-outline btn-sm" onclick="PetAdminPanel.togglePet(${p.id})">${Number(p.is_active) === 1 ? 'ซ่อน' : 'เปิด'}</button>
              <button type="button" class="btn btn-danger btn-sm" onclick="PetAdminPanel.deletePet(${p.id}, '${esc(p.name)}')">ลบ</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  function openEdit(id) {
    const p = State.pets.find((x) => Number(x.id) === Number(id));
    if (!p) return;
    State.editingId = Number(p.id);
    State.pixelSprite = p.pixel_sprite || '';
    State.wearSprite = p.wear_sprite || p.pixel_sprite || '';

    document.getElementById('petFormTitle').textContent = `แก้ไขสัตว์เลี้ยง #${p.id}: ${p.name}`;
    document.getElementById('petIdField').value = String(p.id);
    document.getElementById('petCodeInput').value = p.code || '';
    document.getElementById('petNameInput').value = p.name || '';
    document.getElementById('petElementSelect').value = p.element || 'fire';
    document.getElementById('petRaritySelect').value = p.rarity || 'common';
    document.getElementById('petBonusHp').value = String(p.bonus_hp || 0);
    document.getElementById('petBonusAtk').value = String(p.bonus_atk || 0);
    document.getElementById('petBonusDef').value = String(p.bonus_def || 0);
    document.getElementById('petBonusAgi').value = String(p.bonus_agi || 0);
    document.getElementById('petBonusLuk').value = String(p.bonus_luk || 0);
    document.getElementById('petSkillName').value = p.skill_name || 'พลังคู่ใจ';
    document.getElementById('petSkillDesc').value = p.skill_desc || '';
    document.getElementById('petIconColor').value = p.icon_color || '#f97316';
    document.getElementById('petBuyGold').value = String(p.buy_gold || 0);
    document.getElementById('petBuyGems').value = String(p.buy_gems || 0);
    document.getElementById('petPixelSpriteInput').value = State.pixelSprite;
    document.getElementById('petWearSpriteInput').value = State.wearSprite;
    document.getElementById('petIsActive').checked = Number(p.is_active) === 1;

    setPetPreviewImage(State.wearSprite || State.pixelSprite);
    let evoList = [];
    if (Array.isArray(p.pet_evolution_stages)) evoList = p.pet_evolution_stages;
    else if (typeof p.pet_evolution_stages === 'string' && p.pet_evolution_stages.trim()) {
      try { evoList = JSON.parse(p.pet_evolution_stages) || []; } catch (_) { evoList = []; }
    }
    renderEvoStages(evoList);
    renderAssetPicker();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderEvoStages(stages) {
    const wrap = document.getElementById('petEvoStagesList');
    if (!wrap) return;
    const arr = Array.isArray(stages) ? stages : [];
    if (!arr.length) {
      wrap.innerHTML = '<div style="font-size:11px;color:var(--text-muted);">ยังไม่มีขั้นวิวัฒนาการ (กด "+ เพิ่มขั้นวิวัฒนาการ" เพื่อกำหนด Sprite Sheet 512x512 และสกิลตามเลเวล)</div>';
      return;
    }
    wrap.innerHTML = arr.map((st, idx) => `
      <div class="pet-evo-row" style="display:grid;grid-template-columns:72px 1fr 1fr auto;gap:6px;align-items:center;background:rgba(30,41,59,0.7);padding:6px;border-radius:6px;">
        <input type="number" class="evo-min-lv" min="1" value="${Number(st.min_level || (idx === 0 ? 1 : 30))}" title="เลเวลเปลี่ยนร่าง" placeholder="Lv">
        <input type="text" class="evo-sprite" value="${esc(st.sprite || '')}" placeholder="assets/sprites/pets/...png (512x512)">
        <input type="text" class="evo-skill-name" value="${esc(st.skill_name || '')}" placeholder="ชื่อสกิลประจำร่าง">
        <button type="button" class="btn btn-danger btn-sm" onclick="this.closest('.pet-evo-row').remove()">×</button>
        <input type="text" class="evo-skill-desc" value="${esc(st.skill_desc || '')}" placeholder="คำอธิบายสกิลประจำร่าง..." style="grid-column:1 / -1;">
      </div>
    `).join('');
  }

  function addEvoStage() {
    const cur = collectEvoStages();
    const nextLv = cur.length === 0 ? 1 : Math.max(...cur.map((x) => Number(x.min_level || 1))) + 20;
    cur.push({ min_level: nextLv, sprite: '', skill_name: '', skill_desc: '' });
    renderEvoStages(cur);
  }

  function collectEvoStages() {
    const rows = Array.from(document.querySelectorAll('#petEvoStagesList .pet-evo-row'));
    return rows.map((row) => ({
      min_level: Math.max(1, Number(row.querySelector('.evo-min-lv')?.value || 1)),
      sprite: (row.querySelector('.evo-sprite')?.value || '').trim(),
      skill_name: (row.querySelector('.evo-skill-name')?.value || '').trim(),
      skill_desc: (row.querySelector('.evo-skill-desc')?.value || '').trim(),
    })).filter((s) => s.sprite || s.skill_name);
  }

  function resetForm() {
    State.editingId = 0;
    State.pixelSprite = '';
    State.wearSprite = '';
    document.getElementById('petFormTitle').textContent = 'เพิ่ม / แก้ไขสัตว์เลี้ยง (Pet Manager & 128×128 Sprite)';
    document.getElementById('petIdField').value = '0';
    document.getElementById('petCodeInput').value = '';
    document.getElementById('petNameInput').value = '';
    document.getElementById('petElementSelect').value = 'fire';
    document.getElementById('petRaritySelect').value = 'common';
    document.getElementById('petBonusHp').value = '150';
    document.getElementById('petBonusAtk').value = '12';
    document.getElementById('petBonusDef').value = '10';
    document.getElementById('petBonusAgi').value = '8';
    document.getElementById('petBonusLuk').value = '8';
    document.getElementById('petSkillName').value = 'พลังคู่ใจ';
    document.getElementById('petSkillDesc').value = 'ช่วยเพิ่มพลังต่อสู้และค่าสเตตัสให้เจ้าของ';
    document.getElementById('petIconColor').value = '#f97316';
    document.getElementById('petBuyGold').value = '5000';
    document.getElementById('petBuyGems').value = '0';
    document.getElementById('petPixelSpriteInput').value = '';
    document.getElementById('petWearSpriteInput').value = '';
    document.getElementById('petIsActive').checked = true;
    setPetPreviewImage('');
    renderEvoStages([]);
    renderAssetPicker();
  }

  async function savePet(ev) {
    if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
    if (State.saving) return;
    State.saving = true;
    const btn = document.getElementById('petSaveBtn');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'กำลังบันทึก...';
    }
    try {
      const pixelVal = (document.getElementById('petPixelSpriteInput')?.value || '').trim();
      const wearVal = (document.getElementById('petWearSpriteInput')?.value || '').trim() || pixelVal;
      const payload = {
        id: Number(document.getElementById('petIdField')?.value || 0),
        code: (document.getElementById('petCodeInput')?.value || '').trim(),
        name: (document.getElementById('petNameInput')?.value || '').trim(),
        element: document.getElementById('petElementSelect')?.value || 'fire',
        rarity: document.getElementById('petRaritySelect')?.value || 'common',
        bonus_hp: Number(document.getElementById('petBonusHp')?.value || 0),
        bonus_atk: Number(document.getElementById('petBonusAtk')?.value || 0),
        bonus_def: Number(document.getElementById('petBonusDef')?.value || 0),
        bonus_agi: Number(document.getElementById('petBonusAgi')?.value || 0),
        bonus_luk: Number(document.getElementById('petBonusLuk')?.value || 0),
        skill_name: (document.getElementById('petSkillName')?.value || '').trim(),
        skill_desc: (document.getElementById('petSkillDesc')?.value || '').trim(),
        icon_color: document.getElementById('petIconColor')?.value || '#f97316',
        buy_gold: Number(document.getElementById('petBuyGold')?.value || 0),
        buy_gems: Number(document.getElementById('petBuyGems')?.value || 0),
        pixel_sprite: pixelVal,
        wear_sprite: wearVal,
        is_active: document.getElementById('petIsActive')?.checked ? 1 : 0,
        pet_evolution_stages: collectEvoStages(),
      };

      const res = await fetch('api/pets.php?action=save', {
        method: 'POST',
        credentials: 'same-origin',
        headers: getCsrfHeaders(true),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      if (typeof global.AdminToast === 'function') global.AdminToast(data.message, 'success');
      resetForm();
      await loadAndRender();
    } catch (err) {
      await showGameAlert('บันทึกไม่สำเร็จ', `บันทึกสัตว์เลี้ยงไม่สำเร็จ: ${err.message}`, 'error');
    } finally {
      State.saving = false;
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'บันทึกสัตว์เลี้ยง';
      }
    }
  }

  async function togglePet(id) {
    try {
      const res = await fetch('api/pets.php?action=toggle', {
        method: 'POST',
        credentials: 'same-origin',
        headers: getCsrfHeaders(true),
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || `HTTP ${res.status}`);
      if (typeof global.AdminToast === 'function') global.AdminToast(data.message, 'success');
      await loadAndRender();
    } catch (err) {
      await showGameAlert('เกิดข้อผิดพลาด', err.message, 'error');
    }
  }

  async function deletePet(id, name) {
    if (!(await showGameConfirm('ยืนยันการลบสัตว์เลี้ยง', `ยืนยันการลบสัตว์เลี้ยง "${name}" ออกจากระบบ?`))) return;
    try {
      const res = await fetch('api/pets.php?action=delete', {
        method: 'POST',
        credentials: 'same-origin',
        headers: getCsrfHeaders(true),
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || `HTTP ${res.status}`);
      if (typeof global.AdminToast === 'function') global.AdminToast(data.message, 'success');
      if (Number(State.editingId) === Number(id)) resetForm();
      await loadAndRender();
    } catch (err) {
      await showGameAlert('เกิดข้อผิดพลาด', err.message, 'error');
    }
  }

  global.PetAdminPanel = {
    init,
    loadAndRender,
    openEdit,
    resetForm,
    selectAsset,
    togglePet,
    deletePet,
    addEvoStage,
  };
})(window);
