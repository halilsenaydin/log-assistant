/**
 * Wires a <dialog> to its trigger buttons: opens on `[data-open-*]`, closes on
 * `[data-close-modal]`, Escape and backdrop clicks.
 * @param {string} dialogId Id of the dialog element.
 * @param {string} openSelector Selector for the buttons that open it.
 * @param {function(HTMLElement, HTMLDialogElement): void} [onOpen] Runs after the dialog opens,
 *   receiving the trigger button and the dialog.
 * @returns {HTMLDialogElement|null} The dialog, or null when it is not on this page.
 */
window.initModal = function (dialogId, openSelector, onOpen) {
  var dialog = document.getElementById(dialogId);
  if (!dialog) return null;

  document.querySelectorAll(openSelector).forEach(function (trigger) {
    trigger.addEventListener('click', function () {
      dialog.showModal();
      if (onOpen) onOpen(trigger, dialog);
    });
  });

  dialog.querySelectorAll('[data-close-modal]').forEach(function (button) {
    button.addEventListener('click', function () {
      dialog.close();
    });
  });

  dialog.addEventListener('click', function (event) {
    if (event.target === dialog) dialog.close();
  });

  return dialog;
};
