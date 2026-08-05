(function () {
  /**
   * Copies text through a hidden textarea, for browsers or windows where the
   * clipboard API is unavailable or refuses the write.
   * @param {string} text Text to place on the clipboard.
   * @returns {Promise<void>} Resolves once the text is copied.
   */
  function copyWithTextarea(text) {
    return new Promise(function (resolve, reject) {
      var field = document.createElement('textarea');
      field.value = text;
      field.setAttribute('readonly', '');
      field.style.position = 'fixed';
      field.style.opacity = '0';
      document.body.appendChild(field);
      field.select();
      var copied = document.execCommand('copy');
      field.remove();
      if (copied) resolve();
      else reject(new Error('copy command rejected'));
    });
  }

  /**
   * Copies text, preferring the clipboard API. It rejects on an unfocused
   * document, so the textarea path stays as a fallback.
   * @param {string} text Text to place on the clipboard.
   * @returns {Promise<void>} Resolves once the text is copied.
   */
  function copyText(text) {
    if (!navigator.clipboard || !window.isSecureContext) {
      return copyWithTextarea(text);
    }
    return navigator.clipboard.writeText(text).catch(function () {
      return copyWithTextarea(text);
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('[data-copy-text]').forEach(function (button) {
      button.addEventListener('click', function () {
        copyText(button.getAttribute('data-copy-text')).then(
          function () {
            window.showToast(button.getAttribute('data-copy-message'));
          },
          function () {
            window.showToast(button.getAttribute('data-copy-error'), 'error');
          }
        );
      });
    });
  });
})();
