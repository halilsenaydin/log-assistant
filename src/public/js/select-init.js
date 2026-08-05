/**
 * Upgrades the kind and task selects of an entry form to searchable Choices.js
 * dropdowns. Safe to call repeatedly: the instances are cached on the form.
 * @param {HTMLFormElement} formEl An entry form.
 * @returns {{kindChoices: Choices, taskChoices: Choices}|null} The instances, or null without a form.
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

  return formEl.choicesInstances;
};
