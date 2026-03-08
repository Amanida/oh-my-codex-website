class SidebarSpy {
  constructor(options = {}) {
    this.sidebarSelector = options.sidebar || '.docs-sidebar';
    this.linkSelector = options.links || '.sidebar-link';
    this.activeClass = options.activeClass || 'active';
    this.collapsibleClass = options.collapsibleClass || 'collapsible';
    this.collapsedClass = options.collapsedClass || 'collapsed';

    this.sidebar = null;
    this.links = [];
    this.targets = [];
    this.currentActive = null;
    this.rafId = null;
    this.scrollLockUntil = 0;

    this.handleScroll = this.handleScroll.bind(this);
    this.handleHashChange = this.handleHashChange.bind(this);

    this.init();
  }

  init() {
    this.sidebar = document.querySelector(this.sidebarSelector);
    if (!this.sidebar) return;

    this.links = Array.from(this.sidebar.querySelectorAll(this.linkSelector));
    this.collectTargets();
    this.setupCollapsible();
    this.setupEventListeners();

    if (window.location.hash) {
      const id = decodeURIComponent(window.location.hash.slice(1));
      this.scrollLockUntil = performance.now() + 1000;
      this.setActiveSection(id, false);
      window.requestAnimationFrame(() => this.scrollToSection(id, false));
    } else {
      this.updateActiveFromScroll();
    }
  }

  collectTargets() {
    const seen = new Set();

    this.targets = this.links
      .map((link) => {
        const href = link.getAttribute('href') || '';
        if (!href.startsWith('#')) return null;

        const id = decodeURIComponent(href.slice(1));
        if (!id || seen.has(id)) return null;

        const element = document.getElementById(id);
        if (!element) return null;

        seen.add(id);
        return { id, element };
      })
      .filter(Boolean)
      .sort((a, b) => {
        if (a.element === b.element) return 0;
        return a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
      });
  }

  setupEventListeners() {
    this.links.forEach((link) => {
      link.addEventListener('click', (event) => {
        const href = link.getAttribute('href') || '';
        if (!href.startsWith('#')) return;

        const id = decodeURIComponent(href.slice(1));
        if (!document.getElementById(id)) return;

        event.preventDefault();
        this.scrollToSection(id);
      });
    });

    window.addEventListener('scroll', this.handleScroll, { passive: true });
    window.addEventListener('resize', this.handleScroll, { passive: true });
    window.addEventListener('hashchange', this.handleHashChange);
  }

  setupCollapsible() {
    this.sidebar.querySelectorAll(`.${this.collapsibleClass}`).forEach((collapsible) => {
      const toggle = collapsible.querySelector('.collapsible-toggle');
      const submenu = collapsible.querySelector('.submenu');
      if (!toggle || !submenu) return;

      const sync = () => {
        const collapsed = collapsible.classList.contains(this.collapsedClass);
        toggle.setAttribute('aria-expanded', String(!collapsed));
        submenu.setAttribute('aria-hidden', String(collapsed));
      };

      toggle.addEventListener('click', () => {
        collapsible.classList.toggle(this.collapsedClass);
        sync();
      });

      sync();
    });
  }

  handleHashChange() {
    if (!window.location.hash) return;
    const id = decodeURIComponent(window.location.hash.slice(1));
    this.scrollLockUntil = performance.now() + 1000;
    this.setActiveSection(id, false);
    this.scrollToSection(id, false);
  }

  handleScroll() {
    if (performance.now() < this.scrollLockUntil) return;
    if (this.rafId) return;

    this.rafId = window.requestAnimationFrame(() => {
      this.rafId = null;
      this.updateActiveFromScroll();
    });
  }

  updateActiveFromScroll() {
    if (!this.targets.length) return;

    const offset = window.innerWidth <= 1024 ? 96 : 120;
    let current = this.targets[0].id;

    for (const target of this.targets) {
      if (target.element.getBoundingClientRect().top - offset <= 0) {
        current = target.id;
      } else {
        break;
      }
    }

    this.setActiveSection(current, false);
  }

  setActiveSection(sectionId, updateUrl = true) {
    if (!sectionId || this.currentActive === sectionId) return;
    this.currentActive = sectionId;

    this.links.forEach((link) => {
      const active = (link.getAttribute('href') || '') === `#${sectionId}`;
      link.classList.toggle(this.activeClass, active);

      if (active) {
        link.setAttribute('aria-current', 'true');
        this.ensureLinkVisible(link);

        const collapsible = link.closest(`.${this.collapsibleClass}`);
        if (collapsible) {
          collapsible.classList.remove(this.collapsedClass);
          collapsible.querySelector('.collapsible-toggle')?.setAttribute('aria-expanded', 'true');
          collapsible.querySelector('.submenu')?.setAttribute('aria-hidden', 'false');
        }
      } else {
        link.removeAttribute('aria-current');
      }
    });

    if (updateUrl && history.replaceState) {
      history.replaceState(null, '', `#${sectionId}`);
    }
  }

  scrollToSection(sectionId, updateHistory = true) {
    const target = document.getElementById(sectionId);
    if (!target) return;

    const offset = window.innerWidth <= 1024 ? 80 : 32;
    const top = Math.max(0, target.getBoundingClientRect().top + window.scrollY - offset);

    this.scrollLockUntil = performance.now() + 800;

    window.scrollTo({
      top,
      behavior: updateHistory ? 'smooth' : 'auto'
    });

    this.setActiveSection(sectionId, updateHistory);

    window.setTimeout(() => {
      this.scrollLockUntil = 0;
      this.updateActiveFromScroll();
    }, 850);
  }

  refresh() {
    this.collectTargets();
    this.updateActiveFromScroll();
  }

  ensureLinkVisible(link) {
    if (!this.sidebar || !link) return;

    const sidebarRect = this.sidebar.getBoundingClientRect();
    const linkRect = link.getBoundingClientRect();
    const topPadding = 12;
    const bottomPadding = 12;

    if (linkRect.top < sidebarRect.top + topPadding) {
      this.sidebar.scrollTop -= (sidebarRect.top + topPadding - linkRect.top);
    } else if (linkRect.bottom > sidebarRect.bottom - bottomPadding) {
      this.sidebar.scrollTop += (linkRect.bottom - (sidebarRect.bottom - bottomPadding));
    }
  }

  destroy() {
    window.removeEventListener('scroll', this.handleScroll);
    window.removeEventListener('resize', this.handleScroll);
    window.removeEventListener('hashchange', this.handleHashChange);
  }
}

export { SidebarSpy };
export default SidebarSpy;
