(function () {
  /**
   * Wires the quick duration chips and the live AI gain preview of one entry form.
   * @param {HTMLFormElement} form An entry form.
   * @returns {void}
   */
  function setupForm(form) {
    var hoursInput = form.querySelector('#duration_hours');
    var minutesInput = form.querySelector('#duration_minutes');
    var aiUsed = form.querySelector('#ai_used');
    var aiFields = form.querySelector('#ai-fields');
    var aiHours = form.querySelector('#ai_without_hours');
    var aiMinutes = form.querySelector('#ai_without_minutes');
    var preview = form.querySelector('#ai-gain-preview');

    /**
     * Writes the gain between the logged duration and the no-AI estimate, and
     * blocks saving an AI entry that gained nothing.
     * @returns {void}
     */
    function updatePreview() {
      aiHours.setCustomValidity('');
      preview.classList.remove('is-over');
      if (!aiUsed.checked) {
        preview.textContent = '';
        return;
      }
      var lang = document.documentElement.lang === 'en' ? 'en' : 'tr';
      var duration = window.timeUtils.parseHoursMinutesToMinutes(hoursInput.value, minutesInput.value);
      var withoutAi = window.timeUtils.parseHoursMinutesToMinutes(aiHours.value, aiMinutes.value);
      var gain = withoutAi - duration;

      if (gain > 0) {
        preview.textContent = aiFields
          .getAttribute('data-gain-prefix')
          .replace('{{duration}}', window.timeUtils.minutesToLabel(gain, lang));
      } else {
        var message = aiFields.getAttribute('data-gain-none');
        aiHours.setCustomValidity(message);
        preview.classList.add('is-over');
        preview.textContent = message;
      }
    }

    /**
     * Shows the no-AI fields only while the AI checkbox is ticked.
     * @returns {void}
     */
    function updateAiVisibility() {
      aiFields.classList.toggle('is-hidden', !aiUsed.checked);
      updatePreview();
    }

    form.querySelectorAll('[data-set-duration]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        var total = parseInt(chip.getAttribute('data-set-duration'), 10) || 0;
        var split = window.timeUtils.splitMinutes(total);
        hoursInput.value = split.hours;
        minutesInput.value = split.minutes;
        updatePreview();
      });
    });

    [hoursInput, minutesInput, aiHours, aiMinutes].forEach(function (input) {
      input.addEventListener('input', updatePreview);
    });
    aiUsed.addEventListener('change', updateAiVisibility);
    // The fields only hold their reset values once the event has finished.
    form.addEventListener('reset', function () {
      setTimeout(updateAiVisibility);
    });

    updateAiVisibility();
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.entry-form').forEach(setupForm);
  });
})();
