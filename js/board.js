/**
 * Pixel Legends Online - Webboard Community Controller
 */
(function () {
  'use strict';

  const TOKEN_KEY = 'pl_auth_token';
  const CAT_LABELS = {
    general: 'พูดคุยทั่วไป',
    guide: 'ไกด์ & เทคนิค',
    guild: 'รับสมัครกิลด์',
    trade: 'ซื้อขาย/แลกเปลี่ยน',
    bug: 'แจ้งปัญหา',
  };

  const state = {
    category: '',
    query: '',
    page: 1,
    totalPages: 1,
    viewer: null,
    currentPost: null,
  };

  const $ = (id) => document.getElementById(id);

  function esc(str) {
    return String(str || '').replace(/[&<>"']/g, (m) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[m]));
  }

  function getToken() {
    try {
      return localStorage.getItem(TOKEN_KEY) || '';
    } catch (_) {
      return '';
    }
  }

  async function apiFetch(url, options = {}) {
    const headers = Object.assign({}, options.headers || {});
    const token = getToken();
    if (token) headers['Authorization'] = 'Bearer ' + token;

    if (options.body && typeof options.body === 'object' && !(options.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(options.body);
    }

    const res = await fetch(url, Object.assign({}, options, {
      headers,
      credentials: 'include',
    }));

    const data = await res.json();
    if (!res.ok || data.ok === false) {
      throw new Error(data.error || ('HTTP ' + res.status));
    }
    return data;
  }

  function updateViewerBar(viewer) {
    state.viewer = viewer;
    const el = $('viewerStatusText');
    if (!viewer || !viewer.authenticated) {
      el.innerHTML = 'สถานะ: ผู้เยี่ยมชม — <a href="index.html" style="color:#fbbf24; font-weight:700;">เข้าสู่ระบบ</a> เพื่อตั้งกระทู้และแสดงความคิดเห็น';
      return;
    }
    const char = viewer.character;
    const badge = char
      ? `<strong style="color:#fbbf24;">${esc(char.name)}</strong> (Lv.${Number(char.level)} ${esc(char.class_type)})`
      : `<strong style="color:#fbbf24;">${esc(viewer.username)}</strong>`;
    el.innerHTML = `เข้าสู่ระบบในชื่อ: ${badge}${viewer.is_admin ? ' <span class="badge-pin" style="margin-left:6px;">ADMIN</span>' : ''}`;
  }

  async function loadThreadList(page = 1) {
    state.page = page;
    $('boardDetailView').classList.add('hidden');
    $('boardListView').classList.remove('hidden');

    const qs = new URLSearchParams({
      action: 'list',
      category: state.category,
      q: state.query,
      page: String(page),
    });

    try {
      const data = await apiFetch('api/board.php?' + qs.toString());
      updateViewerBar(data.viewer);

      const posts = data.posts || [];
      const pag = data.pagination || { page: 1, total_pages: 1, total: 0 };
      state.totalPages = pag.total_pages || 1;

      const wrap = $('boardThreadsContainer');
      if (!posts.length) {
        wrap.innerHTML = '<div style="text-align:center; color:#9ca3af; padding:32px;">ยังไม่มีกระทู้ในหมวดหมู่นี้</div>';
      } else {
        wrap.innerHTML = posts.map((p) => {
          const catLabel = CAT_LABELS[p.category] || p.category;
          const pinned = Number(p.is_pinned) === 1;
          const locked = Number(p.is_locked) === 1;
          return `
            <div class="thread-row ${pinned ? 'pinned' : ''}" data-post-id="${Number(p.id)}">
              <div>
                <div class="thread-title">
                  ${pinned ? '<span class="badge-pin">ปักหมุด</span>' : ''}
                  ${locked ? '<span class="badge-lock">ล็อก</span>' : ''}
                  <span class="badge-cat ${esc(p.category)}">${esc(catLabel)}</span>
                  <span>${esc(p.title)}</span>
                  ${Number(p.has_image) ? '<span style="font-size:11px; color:#22d3ee;">[มีรูปภาพ]</span>' : ''}
                </div>
                <div class="thread-meta">
                  <span>โดย <strong style="color:#cbd5e1;">${esc(p.author_name)}</strong>${p.author_level ? ` (Lv.${Number(p.author_level)})` : ''}</span>
                  <span>อัปเดต: ${esc(p.updated_at || p.created_at || '')}</span>
                </div>
              </div>
              <div class="thread-stats">
                <div class="stat-box"><div>${Number(p.reply_count || 0)}</div><small style="color:#9ca3af;">ตอบกลับ</small></div>
                <div class="stat-box"><div>${Number(p.views || 0)}</div><small style="color:#9ca3af;">เข้าชม</small></div>
              </div>
            </div>
          `;
        }).join('');
      }

      $('boardPageInfo').textContent = `หน้า ${pag.page} / ${pag.total_pages} (ทั้งหมด ${pag.total} กระทู้)`;
      $('boardPrevBtn').disabled = pag.page <= 1;
      $('boardNextBtn').disabled = pag.page >= pag.total_pages;
    } catch (err) {
      $('boardThreadsContainer').innerHTML = `<div style="text-align:center; color:#fca5a5; padding:24px;">${esc(err.message)}</div>`;
    }
  }

  async function openThread(id, pushUrl = true) {
    if (pushUrl) {
      const url = new URL(window.location.href);
      url.searchParams.set('id', String(id));
      window.history.pushState({ postId: id }, '', url.toString());
    }

    $('boardListView').classList.add('hidden');
    $('boardDetailView').classList.remove('hidden');

    try {
      const data = await apiFetch('api/board.php?action=detail&id=' + encodeURIComponent(id));
      updateViewerBar(data.viewer);

      const post = data.post;
      const comments = data.comments || [];
      state.currentPost = post;

      const viewer = data.viewer || {};
      const canModify = Boolean(viewer.is_admin || (viewer.user_id && Number(viewer.user_id) === Number(post.user_id)));

      const ownerActions = $('postOwnerActions');
      const btns = [];
      if (viewer.is_admin) {
        btns.push(`<button type="button" class="pixel-btn sm" id="btnTogglePin">${Number(post.is_pinned) ? 'ยกเลิกปักหมุด' : 'ปักหมุด'}</button>`);
        btns.push(`<button type="button" class="pixel-btn sm" id="btnToggleLock">${Number(post.is_locked) ? 'ปลดล็อกกระทู้' : 'ล็อกกระทู้'}</button>`);
      }
      if (canModify) {
        btns.push('<button type="button" class="pixel-btn sm" id="btnEditPost">แก้ไข</button>');
        btns.push('<button type="button" class="pixel-btn sm danger" id="btnDeletePost">ลบกระทู้</button>');
      }
      ownerActions.innerHTML = btns.join('');

      if ($('btnTogglePin')) {
        $('btnTogglePin').onclick = async () => {
          await apiFetch('api/board.php?action=toggle_pin', { method: 'POST', body: { id: post.id } });
          openThread(post.id, false);
        };
      }
      if ($('btnToggleLock')) {
        $('btnToggleLock').onclick = async () => {
          await apiFetch('api/board.php?action=toggle_lock', { method: 'POST', body: { id: post.id } });
          openThread(post.id, false);
        };
      }
      if ($('btnEditPost')) {
        $('btnEditPost').onclick = () => openPostModal(post);
      }
      if ($('btnDeletePost')) {
        $('btnDeletePost').onclick = async () => {
          if (!(await showGameConfirm('ยืนยันการลบกระทู้', 'ยืนยันการลบกระทู้นี้ถาวร?'))) return;
          await apiFetch('api/board.php?action=delete_post', { method: 'POST', body: { id: post.id } });
          backToBoardList();
        };
      }

      const catLabel = CAT_LABELS[post.category] || post.category;
      const imgHtml = post.image_url ? `<img src="${esc(post.image_url)}" alt="" class="post-attached-img">` : '';

      $('postDetailContainer').innerHTML = `
        <div class="post-head">
          <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
            <span class="badge-cat ${esc(post.category)}">${esc(catLabel)}</span>
            ${Number(post.is_pinned) ? '<span class="badge-pin">ปักหมุด</span>' : ''}
            ${Number(post.is_locked) ? '<span class="badge-lock">ล็อก</span>' : ''}
          </div>
          <h1 class="post-detail-title">${esc(post.title)}</h1>
          <div class="thread-meta">
            <span>ผู้โพสต์: <strong style="color:#fbbf24;">${esc(post.author_name)}</strong>${post.author_level ? ` (Lv.${Number(post.author_level)})` : ''}</span>
            <span>โพสต์เมื่อ: ${esc(post.created_at || '')}</span>
            <span>เข้าชม: ${Number(post.views || 0).toLocaleString()} ครั้ง</span>
          </div>
        </div>
        ${imgHtml}
        <div class="post-body">${post.content || ''}</div>
      `;

      $('commentCountLabel').textContent = String(comments.length);
      const cList = $('commentsListContainer');
      if (!comments.length) {
        cList.innerHTML = '<div style="color:#9ca3af; font-size:13.5px; padding:10px 0;">ยังไม่มีความคิดเห็น เป็นคนแรกที่แสดงความคิดเห็นเลย!</div>';
      } else {
        cList.innerHTML = comments.map((c) => {
          const canDelComment = Boolean(
            viewer.is_admin ||
            (viewer.user_id && (Number(viewer.user_id) === Number(c.user_id) || Number(viewer.user_id) === Number(post.user_id)))
          );
          return `
            <div class="comment-card">
              <div class="comment-header">
                <span><strong style="color:#fbbf24;">${esc(c.author_name)}</strong>${c.author_level ? ` (Lv.${Number(c.author_level)})` : ''} &bull; ${esc(c.created_at || '')}</span>
                ${canDelComment ? `<button type="button" class="pixel-btn sm danger" data-del-comment="${Number(c.id)}">ลบ</button>` : ''}
              </div>
              <div class="comment-body">${c.content || ''}</div>
            </div>
          `;
        }).join('');
      }

      const locked = Number(post.is_locked) === 1 && !viewer.is_admin;
      if (viewer.authenticated && !locked) {
        $('commentFormWrap').classList.remove('hidden');
        $('commentLoginNotice').classList.add('hidden');
      } else if (locked) {
        $('commentFormWrap').classList.add('hidden');
        $('commentLoginNotice').classList.remove('hidden');
        $('commentLoginNotice').textContent = 'กระทู้นี้ถูกล็อกไม่ให้แสดงความคิดเห็นเพิ่มเติม';
      } else {
        $('commentFormWrap').classList.add('hidden');
        $('commentLoginNotice').classList.remove('hidden');
      }
    } catch (err) {
      $('postDetailContainer').innerHTML = `<div class="alert-msg">${esc(err.message)}</div>`;
    }
  }

  function backToBoardList(pushUrl = true) {
    if (pushUrl) {
      const url = new URL(window.location.href);
      url.searchParams.delete('id');
      window.history.pushState({}, '', url.toString());
    }
    state.currentPost = null;
    loadThreadList(state.page);
  }

  function htmlToEditableText(html) {
    const tmp = document.createElement('div');
    tmp.innerHTML = (html || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n');
    tmp.querySelectorAll('a').forEach((a) => {
      const href = a.getAttribute('href') || '';
      const label = a.textContent || href;
      a.replaceWith(document.createTextNode(`[${label}](${href})`));
    });
    return (tmp.textContent || '').trim();
  }

  async function openPostModal(editPost = null) {
    if (!state.viewer || !state.viewer.authenticated) {
      await showGameAlert('กรุณาเข้าสู่ระบบ', 'กรุณาเข้าสู่ระบบที่หน้าแรกก่อนตั้งกระทู้', 'info');
      window.location.href = 'index.html';
      return;
    }

    $('postModalAlert').classList.add('hidden');
    if (editPost) {
      $('postModalTitle').textContent = 'แก้ไขกระทู้';
      $('postEditId').value = String(editPost.id);
      $('postCategoryInput').value = editPost.category || 'general';
      $('postTitleInput').value = editPost.title || '';
      $('postImageInput').value = editPost.image_url || '';
      $('postContentInput').value = htmlToEditableText(editPost.content || '');
    } else {
      $('postModalTitle').textContent = 'ตั้งกระทู้ใหม่';
      $('postEditId').value = '0';
      $('postCategoryInput').value = state.category || 'general';
      $('postTitleInput').value = '';
      $('postImageInput').value = '';
      $('postContentInput').value = '';
    }
    $('postModal').classList.remove('hidden');
  }

  function closePostModal() {
    $('postModal').classList.add('hidden');
  }

  async function insertLinkMarkdown(textarea) {
    const label = await showGamePrompt('แทรกลิงก์', 'ข้อความที่ต้องการแสดงสำหรับลิงก์:', '');
    if (!label) return;
    const url = await showGamePrompt('แทรกลิงก์', 'วาง URL ลิงก์ปลายทาง (เช่น https://...):', 'https://');
    if (!url) return;
    const snippet = `[${label.trim()}](${url.trim()})`;
    const start = textarea.selectionStart || textarea.value.length;
    const end = textarea.selectionEnd || textarea.value.length;
    textarea.value = textarea.value.slice(0, start) + snippet + textarea.value.slice(end);
    textarea.focus();
  }

  function bindEvents() {
    $('boardCatTabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cat]');
      if (!btn) return;
      document.querySelectorAll('#boardCatTabs .cat-tab').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.category = btn.dataset.cat || '';
      loadThreadList(1);
    });

    $('boardSearchBtn').addEventListener('click', () => {
      state.query = $('boardSearchInput').value.trim();
      loadThreadList(1);
    });

    $('boardSearchInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        state.query = $('boardSearchInput').value.trim();
        loadThreadList(1);
      }
    });

    $('boardPrevBtn').addEventListener('click', () => {
      if (state.page > 1) loadThreadList(state.page - 1);
    });
    $('boardNextBtn').addEventListener('click', () => {
      if (state.page < state.totalPages) loadThreadList(state.page + 1);
    });

    $('boardThreadsContainer').addEventListener('click', (e) => {
      const row = e.target.closest('[data-post-id]');
      if (!row) return;
      openThread(Number(row.dataset.postId));
    });

    $('backToBoardBtn').addEventListener('click', () => backToBoardList(true));
    window.addEventListener('popstate', () => {
      const id = Number(new URLSearchParams(window.location.search).get('id') || 0);
      if (id > 0) openThread(id, false);
      else backToBoardList(false);
    });

    $('openNewPostBtn').addEventListener('click', () => openPostModal(null));
    $('closePostModalBtn').addEventListener('click', closePostModal);
    $('cancelPostModalBtn').addEventListener('click', closePostModal);

    $('postInsertLinkBtn').addEventListener('click', () => insertLinkMarkdown($('postContentInput')));
    $('commentInsertLinkBtn').addEventListener('click', () => insertLinkMarkdown($('commentInput')));

    $('postImageFileInput').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const fd = new FormData();
      fd.append('image', file);
      try {
        const res = await apiFetch('api/board.php?action=upload_image', { method: 'POST', body: fd });
        $('postImageInput').value = res.url;
      } catch (err) {
        $('postModalAlert').textContent = err.message;
        $('postModalAlert').classList.remove('hidden');
      } finally {
        e.target.value = '';
      }
    });

    $('postForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      $('postModalAlert').classList.add('hidden');
      const btn = $('savePostBtn');
      btn.disabled = true;

      const editId = Number($('postEditId').value || 0);
      const payload = {
        id: editId,
        category: $('postCategoryInput').value,
        title: $('postTitleInput').value.trim(),
        image_url: $('postImageInput').value.trim(),
        content: $('postContentInput').value.trim(),
      };

      try {
        if (editId > 0) {
          await apiFetch('api/board.php?action=update_post', { method: 'POST', body: payload });
          closePostModal();
          openThread(editId, false);
        } else {
          const res = await apiFetch('api/board.php?action=create_post', { method: 'POST', body: payload });
          closePostModal();
          openThread(res.id, true);
        }
      } catch (err) {
        $('postModalAlert').textContent = err.message;
        $('postModalAlert').classList.remove('hidden');
      } finally {
        btn.disabled = false;
      }
    });

    $('commentForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!state.currentPost) return;
      const btn = $('commentSubmitBtn');
      btn.disabled = true;
      try {
        await apiFetch('api/board.php?action=add_comment', {
          method: 'POST',
          body: {
            post_id: state.currentPost.id,
            content: $('commentInput').value.trim(),
          },
        });
        $('commentInput').value = '';
        openThread(state.currentPost.id, false);
      } catch (err) {
        await showGameAlert('เกิดข้อผิดพลาด', err.message, 'error');
      } finally {
        btn.disabled = false;
      }
    });

    $('commentsListContainer').addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-del-comment]');
      if (!btn || !state.currentPost) return;
      if (!(await showGameConfirm('ยืนยันการลบ', 'ยืนยันการลบความคิดเห็นนี้?'))) return;
      try {
        await apiFetch('api/board.php?action=delete_comment', {
          method: 'POST',
          body: { id: Number(btn.dataset.delComment) },
        });
        openThread(state.currentPost.id, false);
      } catch (err) {
        await showGameAlert('เกิดข้อผิดพลาด', err.message, 'error');
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    const id = Number(new URLSearchParams(window.location.search).get('id') || 0);
    if (id > 0) {
      openThread(id, false);
    } else {
      loadThreadList(1);
    }
  });
})();
