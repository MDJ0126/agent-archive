(() => {
  const board = document.querySelector('.relations-board');
  const nodes = new Map([...board.querySelectorAll('[data-node]')].map(node => [node.dataset.node, node]));
  const dialog = document.querySelector('.relations-dialog');
  const article = dialog.querySelector('.relations-document');
  const sourceLink = dialog.querySelector('.relations-source');
  const documents = new Map([...nodes.values()].flatMap(node => [
    [new URL(node.dataset.preview, location.href).href, node],
    [node.dataset.source, node],
  ]));


  const canvas = board.querySelector('canvas');
  const context = canvas.getContext('2d');
  const branches = new Map();
  for (const edge of document.querySelector('#relations-edges').content.children) {
    const {from, to, kind} = edge.dataset;
    const branch = branches.get(from) ?? {kind, targets: []};
    branch.targets.push(nodes.get(to));
    branches.set(from, branch);
  }

  function draw() {
    const bounds = board.getBoundingClientRect();
    const scale = window.devicePixelRatio || 1;
    canvas.width = Math.ceil(bounds.width * scale);
    canvas.height = Math.ceil(bounds.height * scale);
    context.scale(scale, scale);
    context.lineWidth = 1.5;
    const box = node => {
      const rect = node.getBoundingClientRect();
      return {left: rect.left - bounds.left, center: rect.left + rect.width / 2 - bounds.left,
        top: rect.top - bounds.top, bottom: rect.bottom - bounds.top, mid: rect.top + rect.height / 2 - bounds.top};
    };
    for (const [parent, {kind, targets}] of branches) {
      const start = box(nodes.get(parent));
      const ends = targets.map(box);
      const required = kind === 'required';
      context.strokeStyle = context.fillStyle = required ? '#d4c08b' : '#8193ad';
      context.setLineDash(required ? [] : [5, 5]);
      context.beginPath();
      if (targets[0].parentElement.classList.contains('relations-exceptions')) {
        const trunk = ends[0].left - 12;
        context.moveTo(trunk, start.bottom);
        context.lineTo(trunk, ends.at(-1).mid);
        for (const end of ends) {
          context.moveTo(trunk, end.mid);
          context.lineTo(end.left - 7, end.mid);
        }
        context.stroke();
        for (const end of ends) arrow(end.left - 3, end.mid, true);
        continue;
      }
      const bus = (start.bottom + Math.min(...ends.map(end => end.top))) / 2;
      const xs = [start.center, ...ends.map(end => end.center)];
      context.moveTo(start.center, start.bottom);
      context.lineTo(start.center, bus);
      context.moveTo(Math.min(...xs), bus);
      context.lineTo(Math.max(...xs), bus);
      for (const end of ends) {
        context.moveTo(end.center, bus);
        context.lineTo(end.center, end.top - 7);
      }
      context.stroke();
      for (const end of ends) arrow(end.center, end.top - 3, false);
    }
  }

  function arrow(x, y, right) {
    context.beginPath();
    context.moveTo(x, y);
    if (right) {
      context.lineTo(x - 6, y - 3);
      context.lineTo(x - 6, y + 3);
    } else {
      context.lineTo(x - 3, y - 6);
      context.lineTo(x + 3, y - 6);
    }
    context.closePath();
    context.fill();
  }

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
  const viewport = board.closest('.relations-scroll');
  viewport.scrollLeft = (viewport.scrollWidth - viewport.clientWidth) / 2;
  new ResizeObserver(draw).observe(board);
})();
