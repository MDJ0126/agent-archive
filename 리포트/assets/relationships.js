(() => {
  const board = document.querySelector('.relations-panel');
  const nodes = new Map([...board.querySelectorAll('[data-node]')].map(node => [node.dataset.node, node]));
  const dialog = document.querySelector('.relations-dialog');
  const article = dialog.querySelector('.relations-document');
  const sourceLink = dialog.querySelector('.relations-source');
  const documents = new Map([...nodes.values()].flatMap(node => [
    [new URL(node.dataset.preview, location.href).href, node],
    [node.dataset.source, node],
  ]));

  function showDocument(node) {
    const { preview, title } = node.dataset;
    const base = new URL(preview, location.href);
    const content = document.getElementById(`preview-${node.dataset.node}`).content.cloneNode(true);
    for (const element of content.querySelectorAll('[href], [src]')) {
      const attribute = element.hasAttribute('href') ? 'href' : 'src';
      const value = element.getAttribute(attribute);
      if (value.startsWith('#')) continue;
      element.setAttribute(attribute, new URL(value, base).href);
    }
    dialog.querySelector('#relations-title').textContent = title;
    dialog.querySelector('#relations-location').textContent = node.querySelector('small').textContent;
    sourceLink.href = base.href;
    article.replaceChildren(content);
    if (!dialog.open) dialog.showModal();
    article.scrollTop = 0;
  }
board.addEventListener('click', event => {
    const expand = event.target.closest('.relations-expand');
    if (expand) {
      const opening = expand.getAttribute('aria-expanded') === 'false';
      for (const control of board.querySelectorAll('.relations-expand')) {
        const selected = control === expand && opening;
        control.setAttribute('aria-expanded', String(selected));
        document.getElementById(control.getAttribute('aria-controls')).hidden = !selected;
      }
      return;
    }
    const node = event.target.closest('button[data-preview]');
    if (node) showDocument(node);
  });
  dialog.addEventListener('click', event => {
    if (event.target === dialog) {
      const bounds = dialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX >= bounds.right ||
          event.clientY < bounds.top || event.clientY >= bounds.bottom) dialog.close();
      return;
    }
    const link = event.target.closest('[data-jump]');
    if (link) {
      event.preventDefault();
      const heading = article.querySelector(`#${link.dataset.jump}`);
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
      heading.scrollIntoView({ block: 'start' });
      return;
    }
    const related = event.target.closest('.relations-document a');
    const node = related && documents.get(related.href);
    if (node && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      showDocument(node);
      dialog.querySelector('button').focus();
    }
  });
})();
