/**
 * Upgrades the kind and task selects of an entry form to searchable Choices.js
 * dropdowns. Safe to call repeatedly: the instances are cached on the form.
 * @param {HTMLFormElement} formEl An entry form.
 * @returns {{kindChoices: Choices, taskChoices: Choices, syncTask: function(): void}|null} The instances, or null without a form.
 */
window.initEntryFormSelects = function (formEl) {
  if (!formEl) return null;
  if (formEl.choicesInstances) return formEl.choicesInstances;

  formEl.choicesInstances = {
    kindChoices: new Choices(formEl.querySelector('#kind'), {
      searchEnabled: false,
      itemSelectText: '',
      shouldSort: false,
    }),
    taskChoices: new Choices(formEl.querySelector('#task_id'), {
      searchEnabled: true,
      itemSelectText: '',
      shouldSort: false,
      fuseOptions: { threshold: 0.3 },
    }),
  };

  var kind = formEl.querySelector('#kind');
  var taskChoices = formEl.choicesInstances.taskChoices;
  var heldTask = null;

  /**
   * Locks the task field while the entry is a ritual and gives the picked task
   * back when the kind changes again.
   * @returns {void}
   */
  function syncTask() {
    var ritual = kind.value === 'ritual';
    formEl.querySelector('#ritual-hint').hidden = !ritual;
    if (ritual && heldTask === null) {
      heldTask = taskChoices.getValue(true) || '';
      taskChoices.setChoiceByValue('');
      taskChoices.disable();
    } else if (!ritual && heldTask !== null) {
      taskChoices.enable();
      taskChoices.setChoiceByValue(String(heldTask));
      heldTask = null;
    }
  }

  formEl.choicesInstances.syncTask = syncTask;
  kind.addEventListener('change', syncTask);
  syncTask();

  return formEl.choicesInstances;
};
