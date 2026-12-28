(function () {
  document.addEventListener('DOMContentLoaded', function () {
    var startInput = document.getElementById('start_date');
    var endInput = document.getElementById('end_date');
    var capacityInput = document.getElementById('capacity_hours');
    var suggestButton = document.getElementById('capacity-suggest-btn');
    var hint = document.getElementById('capacity-hint');
    if (!startInput || !endInput || !capacityInput) return;

    var leaveInput = document.getElementById('leave_days');
    var totalHint = document.getElementById('sprint-total');
    var hoursPerWeekday = window.timeUtils.HOURS_PER_WEEKDAY;

    /**
     * Counts the working days the form currently describes.
     * @returns {number} Weekdays in the range minus the leave.
     */
    function workingDays() {
      return window.timeUtils.workingDaysBetween(startInput.value, endInput.value, parseFloat(leaveInput.value) || 0);
    }

    // Stop suggesting once the field holds a value the user chose themselves. A
    // saved capacity that still matches its dates keeps following them.
    var edited =
      capacityInput.value !== '' &&
      capacityInput.value !== '0' &&
      Number(capacityInput.value) !== workingDays() * hoursPerWeekday;

    /**
     * Shows how the working time splits between the capacity and the gap.
     * @returns {void}
     */
    function updateTotal() {
      var capacity = parseFloat(capacityInput.value) || 0;
      var total = Math.max(workingDays() * window.timeUtils.HOURS_PER_FULL_DAY, capacity);
      totalHint.textContent =
        total === 0
          ? ''
          : totalHint
              .getAttribute('data-template')
              .replace('{{total}}', total)
              .replace('{{capacity}}', capacity)
              .replace('{{gap}}', total - capacity);
    }

    /**
     * Fills the capacity field from the working days and explains the number.
     * @returns {void}
     */
    function applySuggestion() {
      var days = workingDays();
      var hours = days * hoursPerWeekday;
      capacityInput.value = hours;
      hint.textContent = hint
        .getAttribute('data-hint-template')
        .replace('{{hours}}', hours)
        .replace('{{weeks}}', days)
        .replace('{{hoursPerDay}}', hoursPerWeekday);
    }

    capacityInput.addEventListener('input', function () {
      edited = true;
      updateTotal();
    });

    [startInput, endInput, leaveInput].forEach(function (input) {
      input.addEventListener('input', function () {
        if (!edited) applySuggestion();
        updateTotal();
      });
    });

    suggestButton.addEventListener('click', function () {
      edited = false;
      applySuggestion();
      updateTotal();
    });

    updateTotal();
  });
})();
