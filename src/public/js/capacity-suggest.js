(function () {
  document.addEventListener('DOMContentLoaded', function () {
    var startInput = document.getElementById('start_date');
    var endInput = document.getElementById('end_date');
    var capacityInput = document.getElementById('capacity_hours');
    var suggestButton = document.getElementById('capacity-suggest-btn');
    var hint = document.getElementById('capacity-hint');
    if (!startInput || !endInput || !capacityInput) return;

    var hoursPerWeekday = window.timeUtils.HOURS_PER_WEEKDAY;
    // Stop suggesting once the field holds a value the user chose themselves.
    var edited = capacityInput.value !== '' && capacityInput.value !== '0';

    /**
     * Fills the capacity field from the selected dates and explains the number.
     * @returns {void}
     */
    function applySuggestion() {
      var weekdays = window.timeUtils.weekdayCountBetween(startInput.value, endInput.value);
      var hours = weekdays * hoursPerWeekday;
      capacityInput.value = hours;
      hint.textContent = hint
        .getAttribute('data-hint-template')
        .replace('{{hours}}', hours)
        .replace('{{weeks}}', weekdays)
        .replace('{{hoursPerDay}}', hoursPerWeekday);
    }

    capacityInput.addEventListener('input', function () {
      edited = true;
    });

    [startInput, endInput].forEach(function (input) {
      input.addEventListener('change', function () {
        if (!edited) applySuggestion();
      });
    });

    suggestButton.addEventListener('click', function () {
      edited = false;
      applySuggestion();
    });
  });
})();
