// 一个页卡挂载一次。内容由调用方提供，弹层只管理显示、焦点与关闭。
function mountStudyDialog(root, {title, content, onClose}) {
  const dialog = document.createElement('dialog');
  dialog.className = 'study-dialog';
  dialog.setAttribute('aria-label', title);
  dialog.innerHTML = `<div class="study-dialog-bar">
    <span></span><button type="button" class="btn ui-button" autofocus aria-label="关闭">✕</button>
  </div><div class="study-dialog-content"></div>`;
  dialog.querySelector('span').textContent = title;
  const body = dialog.querySelector('.study-dialog-content');
  body.append(content);
  root.append(dialog);

  let trigger;
  function close() {
    if (!dialog.open) return;
    onClose?.();
    dialog.close();
    if (!root.host.hidden && trigger?.isConnected) trigger.focus({preventScroll: true});
    trigger = null;
  }
  dialog.querySelector('button').onclick = close;
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) close();
  });
  root.host.addEventListener('study-cell-hide', close);
  return {
    get open() { return dialog.open; },
    show(button) {
      if (dialog.open || root.host.hidden) return;
      trigger = button;
      dialog.showModal();
      dialog.scrollTop = 0;
    },
    close
  };
}
