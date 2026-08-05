(function () {
  document.addEventListener('DOMContentLoaded', function () {
    window.initModal('task-modal', '[data-open-task-modal]', function (trigger, dialog) {
      dialog.querySelector('form').reset();
    });
  });
})();
