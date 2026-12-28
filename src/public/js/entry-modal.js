(function () {
  document.addEventListener('DOMContentLoaded', function () {
    var selects = null;

    /**
     * Clears the modal form so a reopened dialog never shows the previous entry.
     * @param {HTMLFormElement} form The entry form inside the dialog.
     * @returns {void}
     */
    function resetForm(form) {
      form.reset();
      form.querySelector('#entry_date').value = new Date().toISOString().slice(0, 10);
      form.querySelector('#duration_hours').value = 0;
      form.querySelector('#duration_minutes').value = 0;
      form.querySelector('#ai_used').checked = false;
      form.querySelector('#ai-fields').classList.add('is-hidden');
      form.querySelector('#ai-gain-preview').textContent = '';
    }

    window.initModal('entry-modal', '[data-open-entry-modal]', function (trigger, dialog) {
      var form = dialog.querySelector('.entry-form');
      resetForm(form);
      if (!selects) selects = window.initEntryFormSelects(form);
      selects.kindChoices.setChoiceByValue('work');
      selects.syncTask();
      selects.taskChoices.setChoiceByValue(String(trigger.getAttribute('data-task-id') || ''));
    });
  });
})();
