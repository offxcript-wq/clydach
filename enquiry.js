(() => {
  const topics = {
    general: 'General enquiry',
    school: 'School transport',
    council: 'Council and school contracts',
    private: 'Private hire',
    other: 'Something else'
  };

  let dialog;
  let opener;

  function createDialog() {
    const panel = document.createElement('dialog');
    panel.className = 'cmt-enquiry';
    panel.setAttribute('aria-labelledby', 'cmt-enquiry-title');
    panel.setAttribute('aria-describedby', 'cmt-enquiry-note');

    panel.innerHTML = `
      <div class="cmt-enquiry-shell">
        <div class="cmt-enquiry-heading">
          <h2 id="cmt-enquiry-title" tabindex="-1">Make an enquiry</h2>
          <button class="cmt-enquiry-close" type="button" aria-label="Close enquiry">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
          </button>
        </div>
        <p class="cmt-enquiry-note" id="cmt-enquiry-note"><strong>Preview only.</strong> You can review and download a draft. Closing this form clears your details.</p>
        <form class="cmt-enquiry-form" autocomplete="off">
          <label class="cmt-enquiry-field">What is your enquiry about?
            <select name="topic">${Object.entries(topics).map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}</select>
          </label>
          <div class="cmt-enquiry-pair">
            <label class="cmt-enquiry-field">Your name
              <input name="name" type="text" maxlength="120" required>
            </label>
            <label class="cmt-enquiry-field">Email address
              <input name="email" type="email" maxlength="254" required>
            </label>
          </div>
          <label class="cmt-enquiry-field">Your message
            <textarea name="message" rows="4" maxlength="4000" required></textarea>
          </label>
          <div class="cmt-enquiry-actions">
            <button class="cmt-enquiry-primary" type="submit">Review draft <span aria-hidden="true">→</span></button>
          </div>
        </form>
        <div class="cmt-enquiry-review" hidden>
          <dl>
            <div><dt>Enquiry type</dt><dd data-review="topic"></dd></div>
            <div><dt>Your name</dt><dd data-review="name"></dd></div>
            <div><dt>Email address</dt><dd data-review="email"></dd></div>
            <div><dt>Message</dt><dd data-review="message"></dd></div>
          </dl>
          <div class="cmt-enquiry-actions">
            <button class="cmt-enquiry-secondary" type="button" data-edit>Edit details</button>
            <button class="cmt-enquiry-primary" type="button" data-download>Download draft <span aria-hidden="true">↓</span></button>
          </div>
        </div>
      </div>`;

    document.body.append(panel);
    const form = panel.querySelector('form');
    const review = panel.querySelector('.cmt-enquiry-review');
    const title = panel.querySelector('h2');
    const field = (name) => form.elements.namedItem(name);

    function showForm() {
      form.hidden = false;
      review.hidden = true;
      title.textContent = 'Make an enquiry';
    }

    function readDraft() {
      return {
        topic: topics[field('topic').value],
        name: field('name').value.trim(),
        email: field('email').value.trim(),
        message: field('message').value.trim()
      };
    }

    form.addEventListener('input', (event) => {
      if (event.target.setCustomValidity) event.target.setCustomValidity('');
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const draft = readDraft();
      if (!draft.name) field('name').setCustomValidity('Enter your name.');
      if (!draft.message) field('message').setCustomValidity('Enter a message.');
      if (!form.reportValidity()) return;

      for (const entry of review.querySelectorAll('[data-review]')) {
        entry.textContent = draft[entry.dataset.review];
      }
      form.hidden = true;
      review.hidden = false;
      title.textContent = 'Review your draft';
      title.focus();
    });

    panel.querySelector('[data-edit]').addEventListener('click', () => {
      showForm();
      field('topic').focus();
    });

    panel.querySelector('[data-download]').addEventListener('click', () => {
      const draft = readDraft();
      const contents = [
        'Clydach Mini Travel — enquiry draft',
        '',
        'Enquiry type: ' + draft.topic,
        'Name: ' + draft.name,
        'Email: ' + draft.email,
        '',
        draft.message,
        '',
        'Prepared in the website preview. This enquiry has not been sent.'
      ].join('\n');
      const url = URL.createObjectURL(new Blob([contents], { type: 'text/plain;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'clydach-enquiry-draft.txt';
      panel.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    panel.querySelector('.cmt-enquiry-close').addEventListener('click', () => panel.close());
    let pressedBackdrop = false;
    panel.addEventListener('pointerdown', (event) => {
      pressedBackdrop = event.target === panel;
    });
    panel.addEventListener('click', (event) => {
      if (pressedBackdrop && event.target === panel) panel.close();
      pressedBackdrop = false;
    });

    panel.addEventListener('close', () => {
      form.reset();
      for (const input of form.querySelectorAll('input, textarea')) input.setCustomValidity('');
      for (const entry of review.querySelectorAll('[data-review]')) entry.textContent = '';
      showForm();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
      opener = undefined;
    });

    return panel;
  }

  document.addEventListener('click', (event) => {
    const button = event.target.closest?.('[data-enquiry]');
    if (!button) return;
    event.preventDefault();
    if (!dialog) dialog = createDialog();
    if (dialog.open) return;
    opener = button;
    const topic = button.dataset.enquiry;
    dialog.querySelector('select').value = Object.hasOwn(topics, topic) ? topic : 'general';
    dialog.showModal();
    dialog.querySelector('h2').focus();
  });
})();
