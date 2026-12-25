const tabList = document.querySelector('.deck-tabs');
const tabs = Array.from(tabList.querySelectorAll('button'));
const slides = tabs.map((tab) => document.getElementById(tab.getAttribute('aria-controls')));

function selectSlide(index, moveFocus = false) {
  tabs.forEach((tab, tabIndex) => {
    const selected = tabIndex === index;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    slides[tabIndex].hidden = !selected;
    for (const video of slides[tabIndex].querySelectorAll('video')) {
      if (selected) {
        video.play().catch(() => {
          // Native controls remain available if the browser blocks autoplay.
        });
      } else {
        video.pause();
      }
    }
  });

  if (moveFocus) tabs[index].focus();
}

tabList.setAttribute('role', 'tablist');
tabList.setAttribute('aria-label', 'Study plan');
tabs.forEach((tab, index) => {
  tab.setAttribute('role', 'tab');
  slides[index].setAttribute('role', 'tabpanel');
  slides[index].setAttribute('aria-labelledby', tab.id);
  slides[index].tabIndex = 0;
  tab.addEventListener('click', () => selectSlide(index));
});

tabList.addEventListener('keydown', (event) => {
  const index = tabs.indexOf(event.target);
  if (index < 0) return;

  const destinations = {
    ArrowLeft: (index + tabs.length - 1) % tabs.length,
    ArrowRight: (index + 1) % tabs.length,
    Home: 0,
    End: tabs.length - 1,
  };

  if (!Object.hasOwn(destinations, event.key)) return;
  event.preventDefault();
  selectSlide(destinations[event.key], true);
});

selectSlide(0);
tabList.hidden = false;
