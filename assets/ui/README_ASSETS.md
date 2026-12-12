# `assets/ui/` — Hi-Bit UI Sprite Drop-in Guide

วางไฟล์ PNG โปร่งใสสไตล์ 32-bit Hi-Bit Pixel Art (ตาม Prompt ใน `Prompt.md` หมวดที่ 8) ลงในโฟลเดอร์นี้ ระบบ `js/uiTheme.js` + `api/ui_assets.php` + `css/ui_hibit.css` จะสแกนและสลับเปิดใช้งานให้อัตโนมัติทันทีโดยไม่ต้องแก้โค้ด:

## หมวด A: กรอบหน้าต่างและเวที (Frames & Stages)
- `ui_modal_frame.png` (9-Slice Modal Frame)
- `ui_header_banner.png` (Ribbon Banner ด้านบนหน้าต่าง)
- `ui_hof_stage.png` (เวที Hall of Fame 3 ขั้นพรมแดงขอบทอง)
- `ui_anvil_pedestal.png` (แท่นตีเหล็กรูนเรืองแสง)
- `ui_gauge_bar.png` (กรอบหลอด HP / Mana / Power Bar)

## หมวด B: ปุ่มกดและแท็บ (Buttons & Tabs)
- `btn_gold_primary.png`, `btn_gold_hover.png`
- `btn_crimson_action.png`, `btn_close_x.png`
- `ui_tab_active.png`, `ui_tab_inactive.png`

## หมวด C: ช่องสล็อต, ไอคอนเมนู และสกุลเงิน (128x128 / 64x64)
- Rarity Slots (`128x128`): `slot_common.png`, `slot_rare.png`, `slot_epic.png`, `slot_legendary.png`
- 10 Menu Icons (`128x128`): `icon_bag.png`, `icon_blacksmith.png`, `icon_shop.png`, `icon_quest.png`, `icon_pet.png`, `icon_guild.png`, `icon_hof.png`, `icon_pvp.png`, `icon_dungeon.png`, `icon_settings.png`
- Currency & Ranks (`64x64`): `currency_gold.png`, `currency_diamond.png`, `currency_stamina.png`, `rank_1st.png`, `rank_2nd.png`, `rank_3rd.png`
