/**
 * Pixel Legends Online - Story Campaign (Chapters 1-6) & 128-Bit Cutscene Dialogue Overlay
 * Zero Unicode Emoji & Zero Native Browser Dialogs.
 */
(function (global) {
  'use strict';

  const V = 'boss_story_quest_v1';
  const NPC_LYRA = {
    name: 'ผู้บัญชาการ ไลร่า (Commander Lyra)',
    portrait: `assets/sprites/bosses/npc_commander_lyra.png?v=${V}`,
    side: 'left',
  };

  const STORY_CHAPTERS = {
    1: {
      chapter: 1,
      dungeonId: 'story_ch1_ant_nest',
      bossId: 'boss_queen_ant',
      title: 'บทที่ 1: วิกฤตรังมดใต้พิภพ',
      bossName: 'จักรพรรดิมดเพลิง คาร์มิน',
      bossPortrait: `assets/sprites/bosses/boss_queen_ant.png?v=${V}`,
      intro: [
        { speaker: NPC_LYRA.name, portrait: NPC_LYRA.portrait, side: 'left', text: 'นักรบ! หมู่บ้านชายแดนกำลังถูกฝูงมดเพลิงกลายพันธุ์บุกโจมตี พวกมันโผล่ขึ้นมาจากรังใต้พิภพ!' },
        { speaker: 'จักรพรรดิมดเพลิง คาร์มิน', portrait: `assets/sprites/bosses/boss_queen_ant.png?v=${V}`, side: 'right', sfx: 'queen_ant_screech', text: 'กรี๊ดดด! พวกมนุษย์โง่เขลา กล้าดีอย่างไรบุกรุกรังราชินี! กรดเพลิงของข้าจะหลอมละลายพวกเจ้าให้สิ้นซาก!' },
        { speaker: NPC_LYRA.name, portrait: NPC_LYRA.portrait, side: 'left', text: 'ระวังกรดพิษที่ขุดหลุมลึกและฝูงมดงานของมันด้วย เล็งมุมยิงให้แม่นยำแล้วโค่นราชินีคาร์มินให้ได้!' },
      ],
      outro: [
        { speaker: 'จักรพรรดิมดเพลิง คาร์มิน', portrait: `assets/sprites/bosses/boss_queen_ant.png?v=${V}`, side: 'right', sfx: 'queen_ant_acid', text: 'ไม่จริง... รังของข้า... พลังมืดจากมหาสมุทรกำลังจะกลืนกินพวกเจ้าอยู่ดี...' },
        { speaker: NPC_LYRA.name, portrait: NPC_LYRA.portrait, side: 'left', text: 'ยอดเยี่ยมมาก! เราปกป้องหมู่บ้านไว้ได้แล้ว แต่เศษแผนที่ศิลาแห่งแสงถูกขโมยไปยังอ่าวเรืออับปาง — เตรียมพร้อมสำหรับบทที่ 2!' },
      ],
    },
    2: {
      chapter: 2,
      dungeonId: 'story_ch2_sunken_bay',
      bossId: 'boss_pirate_king',
      title: 'บทที่ 2: ขุมทรัพย์อ่าวเรืออับปาง',
      bossName: 'ราชันย์โจรสลัดกระดูกเหล็ก บาร์บอสซ่า',
      bossPortrait: `assets/sprites/bosses/boss_pirate_king.png?v=${V}`,
      intro: [
        { speaker: NPC_LYRA.name, portrait: NPC_LYRA.portrait, side: 'left', text: 'เบื้องหน้าคืออ่าวเรืออับปาง ราชันย์โจรสลัดกระดูกเหล็ก บาร์บอสซ่า ยึดแผนที่ศิลาแห่งแสงเอาไว้บนเรือของมัน!' },
        { speaker: 'ราชันย์โจรสลัด บาร์บอสซ่า', portrait: `assets/sprites/bosses/boss_pirate_king.png?v=${V}`, side: 'right', sfx: 'pirate_laugh', text: 'ฮ่าๆๆๆ! อยากได้แผนที่งั้นรึ? ลองรับปืนใหญ่สามลำกล้องกับถังดินปืนของข้าไปกินก่อนเถอะเจ้าหนู!' },
        { speaker: NPC_LYRA.name, portrait: NPC_LYRA.portrait, side: 'left', text: 'เมื่อเลือดมันต่ำกว่า 40% บาร์บอสซ่าจะเข้าสู่โหมดคลั่ง พลังโจมตีพุ่ง +40% รีบปิดเกมให้ไว!' },
      ],
      outro: [
        { speaker: 'ราชันย์โจรสลัด บาร์บอสซ่า', portrait: `assets/sprites/bosses/boss_pirate_king.png?v=${V}`, side: 'right', sfx: 'pirate_cannon_blast', text: 'อ๊ากก! กระดูกเหล็กของข้าพ่ายแพ้ให้เจ้าแล้วรึนี่... เอาแผนที่ไปซะ!' },
        { speaker: NPC_LYRA.name, portrait: NPC_LYRA.portrait, side: 'left', text: 'เราได้แผนที่ศิลาแห่งแสงคืนมาแล้ว! ร่องรอยคำสาปชี้ตรงไปยังป่าต้องห้ามเอลเดอร์ — มุ่งหน้าสู่บทที่ 3!' },
      ],
    },
    3: {
      chapter: 3,
      dungeonId: 'story_ch3_elder_forest',
      bossId: 'boss_forest_queen',
      title: 'บทที่ 3: เสียงกระซิบแห่งป่าต้องห้าม',
      bossName: 'ราชินีภูตพฤกษา ซิลวาเนีย',
      bossPortrait: `assets/sprites/bosses/boss_forest_queen.png?v=${V}`,
      intro: [
        { speaker: NPC_LYRA.name, portrait: NPC_LYRA.portrait, side: 'left', text: 'ป่าต้องห้ามเอลเดอร์กำลังถูกคำสาปความมืดกัดกิน ราชินีภูต ซิลวาเนีย สูญเสียสติและโจมตีทุกคนที่เข้ามา!' },
        { speaker: 'ราชินีภูต ซิลวาเนีย', portrait: `assets/sprites/bosses/boss_forest_queen.png?v=${V}`, side: 'right', sfx: 'sylphina_wind', text: 'สายลมและพงไพรเอ๋ย... จงพันธนาการผู้บุกรุกและฉีกกระชากด้วยพายุใบไม้มีด!' },
        { speaker: NPC_LYRA.name, portrait: NPC_LYRA.portrait, side: 'left', text: 'ระวังเถาวัลย์พันธนาการที่ทำให้เคลื่อนที่ไม่ได้และเกราะพฤกษาของนาง เราต้องทำลายคำสาปเพื่อปลดปล่อยนาง!' },
      ],
      outro: [
        { speaker: 'ราชินีภูต ซิลวาเนีย', portrait: `assets/sprites/bosses/boss_forest_queen.png?v=${V}`, side: 'right', sfx: 'sylphina_wind', text: 'ขอบคุณ... พลังมืดสลายไปแล้ว หอคอยจักรกลบนฟากฟ้าถูกปลุกตื่นขึ้น จงรีบไปหยุดยั้งโอเมก้าไททัน!' },
        { speaker: NPC_LYRA.name, portrait: NPC_LYRA.portrait, side: 'left', text: 'ป่าต้องห้ามกลับมาสงบสุขอีกครั้ง! เป้าหมายต่อไปคือหอคอยจักรกลลอยฟ้าในบทที่ 4!' },
      ],
    },
    4: {
      chapter: 4,
      dungeonId: 'story_ch4_sky_citadel',
      bossId: 'boss_mecha_titan',
      title: 'บทที่ 4: กบฏหอคอยจักรกลลอยฟ้า',
      bossName: 'จักรกลสังหาร โอเมก้าไททัน',
      bossPortrait: `assets/sprites/bosses/boss_mecha_titan.png?v=${V}`,
      intro: [
        { speaker: NPC_LYRA.name, portrait: NPC_LYRA.portrait, side: 'left', text: 'เราขึ้นมาถึงยอดหอคอยจักรกลลอยฟ้าแล้ว! แกนพลังงานโบราณถูกแฮ็กโดยจอมมาร และโอเมก้าไททันกำลังเดินเครื่อง!' },
        { speaker: 'จักรกลสังหาร โอเมก้าไททัน', portrait: `assets/sprites/bosses/boss_mecha_titan.png?v=${V}`, side: 'right', sfx: 'mecha_stomp', text: '[ระบบโอเมก้าทำงาน] ตรวจพบผู้บุกรุก... เปิดใช้ปืนใหญ่เลเซอร์ทะลุสิ่งกีดขวางและโล่สะท้อนพลังงาน!' },
        { speaker: NPC_LYRA.name, portrait: NPC_LYRA.portrait, side: 'left', text: 'จับตาดูโล่สะท้อนดาเมจสีฟ้าของมันไว้ให้ดี แล้วเล็งยิงทำลายแกนพลังงานกลางอกของมัน!' },
      ],
      outro: [
        { speaker: 'จักรกลสังหาร โอเมก้าไททัน', portrait: `assets/sprites/bosses/boss_mecha_titan.png?v=${V}`, side: 'right', sfx: 'mecha_laser', text: '[คำเตือน: แกนพลังงานล่มสลาย... ระบบหยุดทำงาน...]' },
        { speaker: NPC_LYRA.name, portrait: NPC_LYRA.portrait, side: 'left', text: 'ยอดเยี่ยมมาก! ท้องฟ้ากำลังเปลี่ยนเป็นสีแดงฉาน — จอมมารมัลคอร์เริ่มพิธีกรรมที่วิหารจันทราสีเลือดแล้ว รีบไปบทที่ 5!' },
      ],
    },
    5: {
      chapter: 5,
      dungeonId: 'story_ch5_blood_temple',
      bossId: 'boss_shadow_lord',
      title: 'บทที่ 5: พิธีกรรมจันทราสีเลือด',
      bossName: 'จอมมารเงาจันทรา มัลคอร์',
      bossPortrait: `assets/sprites/bosses/boss_shadow_lord.png?v=${V}`,
      intro: [
        { speaker: NPC_LYRA.name, portrait: NPC_LYRA.portrait, side: 'left', text: 'วิหารจันทราสีเลือด! จอมมารมัลคอร์กำลังใช้พลังพระจันทร์สีเลือดปลดผนึกเทพมังกรบรรพกาล!' },
        { speaker: 'จอมมารเงาจันทรา มัลคอร์', portrait: `assets/sprites/bosses/boss_shadow_lord.png?v=${V}`, side: 'right', sfx: 'malakor_teleport', text: 'ช้าไปแล้วเหล่านักรบ! ข้าจะบิดเบือนแรงลมและถล่มพวกเจ้าด้วยอุกกาบาตความมืดแห่งรัตติกาล!' },
        { speaker: NPC_LYRA.name, portrait: NPC_LYRA.portrait, side: 'left', text: 'มัลคอร์สามารถเทเลพอร์ตข้ามฝั่งสนามและสลับทิศแรงลมได้ตลอดเวลา อย่าเสียสมาธิ!' },
      ],
      outro: [
        { speaker: 'จอมมารเงาจันทรา มัลคอร์', portrait: `assets/sprites/bosses/boss_shadow_lord.png?v=${V}`, side: 'right', sfx: 'malakor_meteor', text: 'ฮึๆๆ... ถึงเจ้าจะโค่นข้าได้ แต่ผนึกแห่งสวรรค์แตกออกแล้ว! เทพมังกรบาฮามุทตื่นขึ้นแล้ว!' },
        { speaker: NPC_LYRA.name, portrait: NPC_LYRA.portrait, side: 'left', text: 'ประตูสู่บัลลังก์สวรรค์ล่มสลายเปิดออกแล้ว นี่คือศึกตัดสินสุดท้ายในบทที่ 6 เตรียมตัวให้พร้อมที่สุด!' },
      ],
    },
    6: {
      chapter: 6,
      dungeonId: 'story_ch6_celestial_throne',
      bossId: 'boss_bahamut',
      title: 'บทที่ 6: มหาสงครามบัลลังก์บรรพกาล',
      bossName: 'เทพมังกรบรรพกาล บาฮามุท',
      bossPortrait: `assets/sprites/bosses/boss_bahamut.png?v=${V}`,
      intro: [
        { speaker: NPC_LYRA.name, portrait: NPC_LYRA.portrait, side: 'left', text: 'นี่คือบัลลังก์สวรรค์ล่มสลาย... เทพมังกรบรรพกาล บาฮามุท ผู้คุมพลังสุริยันและสายฟ้าอยู่ตรงหน้าเราแล้ว!' },
        { speaker: 'เทพมังกรบรรพกาล บาฮามุท', portrait: `assets/sprites/bosses/boss_bahamut.png?v=${V}`, side: 'right', sfx: 'bahamut_roar', text: 'โฮกกกก! มนุษย์ตัวจ้อยจงคุกเข่าต่อหน้าเปลวสุริยันบรรพกาล! พิสูจน์ให้ข้าเห็นว่าเจ้าคู่ควรจะปกป้องโลกนี้!' },
        { speaker: NPC_LYRA.name, portrait: NPC_LYRA.portrait, side: 'left', text: 'ระวังลมหายใจสุริยัน คริสตัลสายฟ้า และพลังปลุกร่างที่ 2 เมื่อเลือดหลอดแรกหมด ลุยให้สุดกำลังเพื่ออาณาจักรของเรา!' },
      ],
      outro: [
        { speaker: 'เทพมังกรบรรพกาล บาฮามุท', portrait: `assets/sprites/bosses/boss_bahamut.png?v=${V}`, side: 'right', sfx: 'bahamut_nova', text: 'ช่างน่าทึ่ง... จิตวิญญาณของเจ้าสว่างไสวยิ่งกว่าดวงสุริยัน ข้าขอยอมรับในฐานะผู้พิทักษ์แห่ง Pixel Legends!' },
        { speaker: NPC_LYRA.name, portrait: NPC_LYRA.portrait, side: 'left', text: 'เราทำสำเร็จแล้ว! ความสงบสุขกลับคืนสู่อาณาจักร ชื่อของเจ้าจะถูกจารึกไว้ในหอเกียรติยศตลอดกาล!' },
      ],
    },
  };

  function getChapterByDungeonId(dungeonId) {
    return Object.values(STORY_CHAPTERS).find((c) => c.dungeonId === dungeonId) || null;
  }

  function playCutscene(chapterNum, phase = 'intro', onComplete) {
    const ch = STORY_CHAPTERS[Number(chapterNum)];
    const lines = ch && ch[phase];
    if (!lines || lines.length === 0) {
      if (typeof onComplete === 'function') onComplete();
      return;
    }

    const old = document.getElementById('story-cutscene-overlay');
    if (old) old.remove();

    const overlay = document.createElement('div');
    overlay.id = 'story-cutscene-overlay';
    overlay.className = 'story-cutscene-backdrop';
    overlay.innerHTML = `
      <div class="story-cutscene-stage">
        <div class="story-chapter-ribbon">
          <img src="assets/ui/icons/ic_crown_64.png" alt="">
          <span>${ch.title}</span>
        </div>
        <div class="story-dialogue-box">
          <div class="story-portrait-frame" id="story-portrait-wrap">
            <img id="story-portrait-img" src="" alt="">
          </div>
          <div class="story-text-col">
            <div class="story-speaker-name" id="story-speaker-name"></div>
            <div class="story-dialogue-text" id="story-dialogue-text"></div>
            <div class="story-actions-row">
              <span class="story-step-indicator" id="story-step-indicator">1 / ${lines.length}</span>
              <div class="story-btn-group">
                <button type="button" class="story-btn-skip" id="story-btn-skip">ข้ามเนื้อเรื่อง (Skip)</button>
                <button type="button" class="story-btn-next" id="story-btn-next">ถัดไป (Next)</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);

    let idx = 0;
    const renderLine = () => {
      const line = lines[idx];
      const pWrap = overlay.querySelector('#story-portrait-wrap');
      const pImg = overlay.querySelector('#story-portrait-img');
      const nameEl = overlay.querySelector('#story-speaker-name');
      const textEl = overlay.querySelector('#story-dialogue-text');
      const stepEl = overlay.querySelector('#story-step-indicator');
      const nextBtn = overlay.querySelector('#story-btn-next');

      if (pImg) pImg.src = line.portrait;
      if (pWrap) pWrap.className = `story-portrait-frame side-${line.side || 'left'}`;
      if (nameEl) nameEl.textContent = line.speaker;
      if (textEl) textEl.textContent = line.text;
      if (stepEl) stepEl.textContent = `${idx + 1} / ${lines.length}`;
      if (nextBtn) nextBtn.textContent = idx === lines.length - 1
        ? (phase === 'intro' ? 'เข้าสู่การต่อสู้ (Battle!)' : 'เสร็จสิ้น (Finish)')
        : 'ถัดไป (Next)';

      if (line.sfx && typeof global.playMonsterSFX === 'function') {
        global.playMonsterSFX(line.sfx, 'roar');
      }
    };

    const close = () => {
      overlay.remove();
      if (typeof onComplete === 'function') onComplete();
    };

    overlay.querySelector('#story-btn-skip').addEventListener('click', close);
    overlay.querySelector('#story-btn-next').addEventListener('click', () => {
      idx++;
      if (idx >= lines.length) {
        close();
      } else {
        renderLine();
      }
    });

    renderLine();
  }

  global.StoryCampaignUI = {
    STORY_CHAPTERS,
    getChapterByDungeonId,
    playCutscene,
  };
})(typeof window !== 'undefined' ? window : globalThis);
