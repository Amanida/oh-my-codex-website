class SearchService {
  constructor(options = {}) {
    this.contentSelector = options.contentSelector || '.docs-content';
    this.headingSelector = options.headingSelector || 'h1, h2, h3, h4';
    this.textSelector = options.textSelector || 'p, li, td';
    this.searchInputSelector = options.searchInput || '#search-input';
    this.resultsSelector = options.results || '#search-results';
    this.overlaySelector = options.overlay || '#search-overlay';
    this.minQueryLength = options.minQueryLength || 2;
    this.maxResults = options.maxResults || 8;
    this.debounceMs = options.debounceMs || 120;

    this.index = [];
    this.debounceTimer = null;
    this.selectedIndex = -1;
    this.isOpen = false;

    this.searchInput = null;
    this.resultsContainer = null;
    this.overlay = null;

    this.handleDocumentClick = this.handleDocumentClick.bind(this);
    this.handleKeydown = this.handleKeydown.bind(this);

    this.init();
  }

  init() {
    this.searchInput = document.querySelector(this.searchInputSelector);
    this.resultsContainer = document.querySelector(this.resultsSelector);
    this.overlay = document.querySelector(this.overlaySelector);

    if (!this.searchInput || !this.resultsContainer) return;

    this.buildIndex();
    this.setupEventListeners();
  }

  buildIndex() {
    const content = document.querySelector(this.contentSelector);
    if (!content) return;

    const headings = Array.from(content.querySelectorAll(this.headingSelector));
    const entries = [];

    headings.forEach((heading) => {
      if (!heading.id) return;
      entries.push({
        id: heading.id,
        type: 'heading',
        text: this.cleanText(heading.textContent),
        context: this.findSectionHeadingText(heading),
        weight: Math.max(1, 6 - Number(heading.tagName.slice(1)))
      });
    });

    Array.from(content.querySelectorAll(this.textSelector)).forEach((node) => {
      const text = this.cleanText(node.textContent);
      if (text.length < 24) return;

      const anchor = this.findAnchorForNode(node);
      if (!anchor?.id) return;

      entries.push({
        id: anchor.id,
        type: 'content',
        text: text.slice(0, 180),
        context: this.cleanText(anchor.textContent),
        weight: 1
      });
    });

    this.index = entries;
  }

  setupEventListeners() {
    this.searchInput.addEventListener('input', (event) => {
      clearTimeout(this.debounceTimer);
      const query = event.target.value;
      this.debounceTimer = window.setTimeout(() => this.performSearch(query), this.debounceMs);
    });

    this.searchInput.addEventListener('focus', () => {
      if (this.searchInput.value.trim().length >= this.minQueryLength) {
        this.open();
      }
    });

    this.resultsContainer.addEventListener('click', (event) => {
      const item = event.target.closest('.search-result-item');
      if (item?.dataset.id) {
        this.navigateToResult(item.dataset.id);
      }
    });

    document.addEventListener('click', this.handleDocumentClick);
    document.addEventListener('keydown', this.handleKeydown);
    this.overlay?.addEventListener('click', () => this.close());
  }

  handleDocumentClick(event) {
    const withinSearch = event.target.closest('.search-input-wrapper') || event.target.closest('#search-results');
    if (!withinSearch) {
      this.close();
    }
  }

  handleKeydown(event) {
    if (event.key === '/' && !this.isTypingInInput(event.target)) {
      event.preventDefault();
      this.searchInput.focus();
      return;
    }

    if (event.key === 'Escape') {
      this.close();
      return;
    }

    if (!this.isOpen) return;

    const items = this.getResultItems();
    if (!items.length) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.selectedIndex = (this.selectedIndex + 1) % items.length;
      this.updateSelection();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.selectedIndex = (this.selectedIndex - 1 + items.length) % items.length;
      this.updateSelection();
    } else if (event.key === 'Enter' && this.selectedIndex >= 0) {
      event.preventDefault();
      this.navigateToResult(items[this.selectedIndex].dataset.id);
    }
  }

  isTypingInInput(element) {
    return Boolean(element) && (
      element.tagName === 'INPUT' ||
      element.tagName === 'TEXTAREA' ||
      element.isContentEditable
    );
  }

  performSearch(rawQuery) {
    const query = rawQuery.trim();

    if (query.length < this.minQueryLength) {
      this.clearResults();
      this.close();
      return;
    }

    const results = this.searchIndex(query);
    this.renderResults(results, query);
    this.open();
  }

  searchIndex(query) {
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);

    return this.index
      .map((entry) => {
        const haystack = `${entry.text} ${entry.context}`.toLowerCase();
        let score = 0;

        for (const term of terms) {
          if (haystack.includes(term)) {
            score += 4;
            if (entry.text.toLowerCase().startsWith(term)) score += 2;
          }
        }

        if (!score) return null;
        return { ...entry, score: score * entry.weight };
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score)
      .slice(0, this.maxResults);
  }

  renderResults(results, query) {
    if (!results.length) {
      this.resultsContainer.innerHTML = `<div class="search-no-results">No results found for "${this.escapeHtml(query)}"</div>`;
      this.selectedIndex = -1;
      return;
    }

    this.resultsContainer.innerHTML = results.map((result, index) => `
      <div
        class="search-result-item${index === 0 ? ' selected' : ''}"
        data-id="${this.escapeHtml(result.id)}"
        data-index="${index}"
        role="option"
        aria-selected="${index === 0 ? 'true' : 'false'}"
      >
        <div class="search-result-type">${result.type === 'heading' ? 'Heading' : 'Content'}</div>
        <div class="search-result-text">${this.highlight(result.text, query)}</div>
        ${result.context ? `<div class="search-result-context">in ${this.highlight(result.context, query)}</div>` : ''}
      </div>
    `).join('');

    this.selectedIndex = 0;
  }

  getResultItems() {
    return Array.from(this.resultsContainer.querySelectorAll('.search-result-item'));
  }

  updateSelection() {
    this.getResultItems().forEach((item, index) => {
      const selected = index === this.selectedIndex;
      item.classList.toggle('selected', selected);
      item.setAttribute('aria-selected', String(selected));
      if (selected) item.scrollIntoView({ block: 'nearest' });
    });
  }

  navigateToResult(id) {
    const target = document.getElementById(id);
    if (!target) return;

    const offset = window.innerWidth <= 1024 ? 80 : 32;
    const top = Math.max(0, target.getBoundingClientRect().top + window.scrollY - offset);

    window.scrollTo({ top, behavior: 'smooth' });
    if (history.pushState) history.pushState(null, '', `#${id}`);
    this.close();
  }

  open() {
    this.isOpen = true;
    this.resultsContainer.classList.add('visible');
    this.overlay?.classList.add('visible');
    this.overlay?.setAttribute('aria-hidden', 'false');
  }

  close() {
    this.isOpen = false;
    this.resultsContainer.classList.remove('visible');
    this.overlay?.classList.remove('visible');
    this.overlay?.setAttribute('aria-hidden', 'true');
  }

  clearResults() {
    this.resultsContainer.innerHTML = '';
    this.selectedIndex = -1;
  }

  cleanText(text) {
    return text.replace(/\s+/g, ' ').trim();
  }

  findSectionHeadingText(node) {
    const section = node.closest('section');
    const heading = section?.querySelector('h1, h2, h3');
    return heading && heading !== node ? this.cleanText(heading.textContent) : '';
  }

  findAnchorForNode(node) {
    const direct = node.closest('[id]');
    if (direct?.id) return direct;

    let current = node;
    while (current && current !== document.body) {
      let sibling = current.previousElementSibling;
      while (sibling) {
        if (/^H[1-6]$/.test(sibling.tagName) && sibling.id) return sibling;
        sibling = sibling.previousElementSibling;
      }
      current = current.parentElement;
    }

    return null;
  }

  highlight(text, query) {
    let output = this.escapeHtml(text);

    query.split(/\s+/).filter(Boolean).forEach((term) => {
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      output = output.replace(new RegExp(`(${escaped})`, 'gi'), '<mark>$1</mark>');
    });

    return output;
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  refresh() {
    this.buildIndex();
  }

  destroy() {
    clearTimeout(this.debounceTimer);
    document.removeEventListener('click', this.handleDocumentClick);
    document.removeEventListener('keydown', this.handleKeydown);
    this.close();
  }
}

export { SearchService };
export default SearchService;
