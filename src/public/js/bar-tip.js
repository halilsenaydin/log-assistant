/**
 * Names the part of a bar under the pointer. The parts of a `.bar-hit` element
 * carry their values as `data-tip-label` and `data-tip-value`; an empty stretch
 * shows nothing.
 */
(function () {
  var OFFSET = 16;
  var MARGIN = 8;
  // Markers are 2px wide, too thin to hit without some slack.
  var MARKER_SLACK = 4;

  var tip = document.createElement('div');
  tip.className = 'bar-tip';
  tip.hidden = true;
  tip.setAttribute('aria-hidden', 'true');
  var label = tip.appendChild(document.createElement('span'));
  var value = tip.appendChild(document.createElement('span'));
  value.className = 'num';
  document.body.appendChild(tip);

  /**
   * Finds what the pointer is on, the topmost part first.
   * @param {HTMLElement} bar The `.bar-hit` element.
   * @param {number} x Pointer position in the viewport.
   * @returns {HTMLElement|null} The part, the bar itself when it is a single part, or null over an empty stretch.
   */
  function partAt(bar, x) {
    var parts = bar.querySelectorAll('[data-tip-label]');
    for (var i = parts.length - 1; i >= 0; i--) {
      var rect = parts[i].getBoundingClientRect();
      var slack = parts[i].classList.contains('meter__cap') ? MARKER_SLACK : 0;
      if (rect.width > 0 && x >= rect.left - slack && x <= rect.right + slack) return parts[i];
    }
    return bar.hasAttribute('data-tip-label') ? bar : null;
  }

  /**
   * Hides the tooltip.
   * @returns {void}
   */
  function hide() {
    tip.hidden = true;
  }

  document.addEventListener('mousemove', function (event) {
    var bar = event.target.closest('.bar-hit');
    var part = bar && partAt(bar, event.clientX);
    if (!part) return hide();

    label.textContent = part.getAttribute('data-tip-label');
    value.textContent = part.getAttribute('data-tip-value');
    tip.classList.toggle('bar-tip--gain', part.matches('.meter__gain, .ribbon__bar--gain'));
    tip.hidden = false;

    var maxLeft = document.documentElement.clientWidth - tip.offsetWidth - MARGIN;
    var top = event.clientY + OFFSET;
    if (top + tip.offsetHeight + MARGIN > window.innerHeight) top = event.clientY - tip.offsetHeight - OFFSET;
    tip.style.left = Math.max(MARGIN, Math.min(event.clientX - tip.offsetWidth / 2, maxLeft)) + 'px';
    tip.style.top = top + 'px';
  });

  document.documentElement.addEventListener('mouseleave', hide);
  window.addEventListener('scroll', hide, { passive: true });
})();
