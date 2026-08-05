(function () {
  var VISIBLE_MS = 2500;
  var stack = null;

  /**
   * Returns the live region every toast is appended to, creating it once.
   * @returns {HTMLElement} The toast container.
   */
  function getStack() {
    if (!stack) {
      stack = document.createElement('div');
      stack.className = 'toast-stack';
      stack.setAttribute('role', 'status');
      stack.setAttribute('aria-live', 'polite');
      document.body.appendChild(stack);
    }
    return stack;
  }

  /**
   * Shows a short confirmation message in the corner of the screen.
   * @param {string} message Text to announce.
   * @param {string} [tone] Either `error` for failures or nothing for confirmations.
   * @returns {void}
   */
  window.showToast = function (message, tone) {
    var toast = document.createElement('div');
    toast.className = tone === 'error' ? 'toast toast--error' : 'toast';
    toast.textContent = message;
    getStack().appendChild(toast);

    window.setTimeout(function () {
      toast.classList.add('is-leaving');
      toast.addEventListener('animationend', function () {
        toast.remove();
      });
      // Animations are disabled under prefers-reduced-motion, so drop it either way.
      window.setTimeout(function () {
        toast.remove();
      }, 300);
    }, VISIBLE_MS);
  };
})();
