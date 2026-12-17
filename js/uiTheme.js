(function (global) {
  'use strict';

  function getModalRoot() {
    let root = document.getElementById('modal-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'modal-root';
      document.body.appendChild(root);
    }
    return root;
  }

  function playClick() {
    if (global.SoundManager) global.SoundManager.play('click');
  }

  function createModalShell(title, bodyText, buttons) {
    const root = getModalRoot();
    root.innerHTML = '';

    const backdrop = document.createElement('div');
    backdrop.className = 'fui-modal-backdrop';

    const box = document.createElement('div');
    box.className = 'fui-panel fui-modal-box';

    const header = document.createElement('div');
    header.className = 'fui-modal-header';

    const titleEl = document.createElement('div');
    titleEl.className = 'fui-modal-title';
    titleEl.textContent = title || 'แจ้งเตือน';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'fui-btn-close';
    closeBtn.setAttribute('aria-label', 'ปิดหน้าต่าง');

    header.appendChild(titleEl);
    header.appendChild(closeBtn);

    const bodyEl = document.createElement('div');
    bodyEl.className = 'fui-modal-body';
    bodyEl.textContent = bodyText || '';

    const actions = document.createElement('div');
    actions.className = 'fui-modal-actions';

    function closeModal() {
      root.innerHTML = '';
    }

    closeBtn.addEventListener('click', () => {
      playClick();
      closeModal();
      if (buttons && buttons[0] && buttons[0].onClose) {
        buttons[0].onClose();
      }
    });

    buttons.forEach((btnDef) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'fui-btn';
      btn.textContent = btnDef.label;
      btn.addEventListener('click', () => {
        playClick();
        closeModal();
        if (typeof btnDef.onClick === 'function') btnDef.onClick();
      });
      actions.appendChild(btn);
    });

    box.appendChild(header);
    box.appendChild(bodyEl);
    box.appendChild(actions);
    backdrop.appendChild(box);
    root.appendChild(backdrop);

    return { closeModal, box, bodyEl };
  }

  function showGameAlert(title, message, onOk) {
    createModalShell(title, message, [
      {
        label: 'ตกลง',
        onClick: onOk,
        onClose: onOk
      }
    ]);
  }

  function showGameConfirm(title, message, onConfirm, onCancel) {
    createModalShell(title, message, [
      {
        label: 'ยกเลิก',
        onClick: onCancel,
        onClose: onCancel
      },
      {
        label: 'ยืนยัน',
        onClick: onConfirm
      }
    ]);
  }

  function renderPaginator(container, currentPage, totalPages, onChange) {
    if (!container) return;
    const safeTotal = Math.max(1, totalPages);
    const safePage = Math.max(1, Math.min(safeTotal, currentPage));
    container.innerHTML = '';
    container.className = 'paginator-bar';

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'fui-btn-sm';
    prevBtn.textContent = '◀';
    prevBtn.disabled = safePage <= 1;
    prevBtn.addEventListener('click', () => {
      if (safePage > 1) {
        playClick();
        onChange(safePage - 1);
      }
    });

    const label = document.createElement('span');
    label.className = 'paginator-label';
    label.textContent = `หน้า ${safePage} / ${safeTotal}`;

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'fui-btn-sm';
    nextBtn.textContent = '▶';
    nextBtn.disabled = safePage >= safeTotal;
    nextBtn.addEventListener('click', () => {
      if (safePage < safeTotal) {
        playClick();
        onChange(safePage + 1);
      }
    });

    container.appendChild(prevBtn);
    container.appendChild(label);
    container.appendChild(nextBtn);
  }

  global.UITheme = {
    showGameAlert,
    showGameConfirm,
    renderPaginator
  };
})(window);
