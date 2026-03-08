class Accordion {
  constructor(options = {}) {
    this.selector = options.selector || 'details';
    this.groupSelector = options.groupSelector || '[data-accordion-group]';
    this.toggleSelector = options.toggleSelector || 'summary';
    this.duration = options.duration || 250;

    this.items = [];
    this.init();
  }

  init() {
    this.items = Array.from(document.querySelectorAll(this.selector))
      .filter((details) => details.querySelector(this.toggleSelector));

    this.items.forEach((details) => this.enhance(details));
  }

  enhance(details) {
    if (details.dataset.accordionBound === 'true') return;

    const summary = details.querySelector(this.toggleSelector);
    if (!summary) return;

    let wrapper = details.querySelector('.accordion-content-wrapper');
    if (!wrapper) {
      wrapper = document.createElement('div');
      wrapper.className = 'accordion-content-wrapper';

      Array.from(details.children)
        .filter((child) => child !== summary)
        .forEach((child) => wrapper.appendChild(child));

      details.appendChild(wrapper);
    }

    details.dataset.accordionBound = 'true';
    summary.setAttribute('role', 'button');
    summary.setAttribute('aria-expanded', String(details.open));

    wrapper.style.height = details.open ? 'auto' : '0px';

    summary.addEventListener('click', (event) => {
      event.preventDefault();
      this.toggle(details);
    });

    summary.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        this.toggle(details);
      }
    });
  }

  toggle(details) {
    if (details.open) {
      this.close(details);
    } else {
      this.open(details);
      this.closeOthersInGroup(details);
    }
  }

  open(details) {
    const summary = details.querySelector(this.toggleSelector);
    const wrapper = details.querySelector('.accordion-content-wrapper');
    if (!summary || !wrapper) return;

    details.open = true;
    summary.setAttribute('aria-expanded', 'true');

    wrapper.style.overflow = 'hidden';
    wrapper.style.height = '0px';
    wrapper.offsetHeight;
    wrapper.style.transition = `height ${this.duration}ms ease`;
    wrapper.style.height = `${wrapper.scrollHeight}px`;

    window.setTimeout(() => {
      wrapper.style.height = 'auto';
      wrapper.style.overflow = '';
      wrapper.style.transition = '';
    }, this.duration);
  }

  close(details) {
    const summary = details.querySelector(this.toggleSelector);
    const wrapper = details.querySelector('.accordion-content-wrapper');
    if (!summary || !wrapper) return;

    summary.setAttribute('aria-expanded', 'false');

    wrapper.style.overflow = 'hidden';
    wrapper.style.height = `${wrapper.scrollHeight}px`;
    wrapper.offsetHeight;
    wrapper.style.transition = `height ${this.duration}ms ease`;
    wrapper.style.height = '0px';

    window.setTimeout(() => {
      details.open = false;
      wrapper.style.transition = '';
      wrapper.style.overflow = '';
    }, this.duration);
  }

  closeOthersInGroup(details) {
    const group = details.closest(this.groupSelector);
    if (!group || !group.hasAttribute('data-exclusive')) return;

    group.querySelectorAll(this.selector).forEach((item) => {
      if (item !== details && item.open) this.close(item);
    });
  }

  refresh() {
    this.init();
  }
}

export { Accordion };
export default Accordion;
