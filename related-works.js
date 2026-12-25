const topics = document.querySelector('.reference-grid');
const buttons = topics.querySelectorAll('button');

function selectTopic(selected) {
  for (const button of buttons) {
    const expanded = button === selected;
    button.setAttribute('aria-expanded', String(expanded));
    document.getElementById(button.getAttribute('aria-controls')).hidden = !expanded;
  }
}

selectTopic(buttons[0]);
topics.hidden = false;
topics.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (button) selectTopic(button.getAttribute('aria-expanded') === 'true' ? null : button);
});
