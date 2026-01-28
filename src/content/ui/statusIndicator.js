/**
 * Shadow DOM Status Indicator
 * Provides visual feedback during extraction with style isolation
 */

const INDICATOR_ID = 'sf-extractor-indicator';

const STYLES = `
  :host {
    all: initial;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  }
  
  .container {
    position: fixed;
    top: 20px;
    right: 20px;
    z-index: 999999;
    display: flex;
    flex-direction: column;
    gap: 8px;
    max-width: 320px;
  }
  
  .indicator {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 14px 18px;
    border-radius: 12px;
    background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
    box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3), 0 0 1px rgba(255, 255, 255, 0.1);
    color: white;
    font-size: 14px;
    animation: slideIn 0.3s ease-out;
    backdrop-filter: blur(10px);
    border: 1px solid rgba(255, 255, 255, 0.1);
  }
  
  @keyframes slideIn {
    from {
      transform: translateX(100%);
      opacity: 0;
    }
    to {
      transform: translateX(0);
      opacity: 1;
    }
  }
  
  @keyframes slideOut {
    from {
      transform: translateX(0);
      opacity: 1;
    }
    to {
      transform: translateX(100%);
      opacity: 0;
    }
  }
  
  .indicator.hiding {
    animation: slideOut 0.3s ease-in forwards;
  }
  
  .icon {
    width: 24px;
    height: 24px;
    flex-shrink: 0;
  }
  
  .spinner {
    width: 24px;
    height: 24px;
    border: 3px solid rgba(255, 255, 255, 0.2);
    border-top-color: #00a1e0;
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
  }
  
  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
  
  .content {
    flex: 1;
    min-width: 0;
  }
  
  .title {
    font-weight: 600;
    font-size: 14px;
    margin-bottom: 2px;
    color: #fff;
  }
  
  .message {
    font-size: 12px;
    color: rgba(255, 255, 255, 0.7);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  
  .count {
    background: rgba(0, 161, 224, 0.2);
    color: #00a1e0;
    padding: 4px 10px;
    border-radius: 20px;
    font-size: 12px;
    font-weight: 600;
    flex-shrink: 0;
  }
  
  /* Status colors */
  .indicator.extracting {
    border-left: 4px solid #00a1e0;
  }
  
  .indicator.success {
    border-left: 4px solid #2e844a;
  }
  
  .indicator.success .title {
    color: #4ade80;
  }
  
  .indicator.error {
    border-left: 4px solid #ea001e;
  }
  
  .indicator.error .title {
    color: #f87171;
  }
  
  .icon-success {
    fill: #4ade80;
  }
  
  .icon-error {
    fill: #f87171;
  }
`;

const SUCCESS_ICON = `
  <svg class="icon icon-success" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
  </svg>
`;

const ERROR_ICON = `
  <svg class="icon icon-error" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/>
  </svg>
`;

class StatusIndicator {
    constructor() {
        this.container = null;
        this.shadowRoot = null;
        this.indicators = new Map();
    }

    /**
     * Initialize the Shadow DOM container
     */
    init() {
        // Remove existing if present
        const existing = document.getElementById(INDICATOR_ID);
        if (existing) {
            existing.remove();
        }

        // Create container
        this.container = document.createElement('div');
        this.container.id = INDICATOR_ID;

        // Attach Shadow DOM
        this.shadowRoot = this.container.attachShadow({ mode: 'closed' });

        // Add styles
        const styleEl = document.createElement('style');
        styleEl.textContent = STYLES;
        this.shadowRoot.appendChild(styleEl);

        // Add indicator container
        const indicatorContainer = document.createElement('div');
        indicatorContainer.className = 'container';
        indicatorContainer.id = 'indicator-container';
        this.shadowRoot.appendChild(indicatorContainer);

        // Add to page
        document.body.appendChild(this.container);
    }

    /**
     * Get or create indicator container
     */
    getContainer() {
        if (!this.shadowRoot) {
            this.init();
        }
        return this.shadowRoot.getElementById('indicator-container');
    }

    /**
     * Show extracting status
     */
    showExtracting(objectType, message = 'Extracting data...') {
        const container = this.getContainer();
        const id = `indicator-${objectType}`;

        // Remove existing indicator for this type
        const existing = this.shadowRoot.getElementById(id);
        if (existing) {
            existing.remove();
        }

        const indicator = document.createElement('div');
        indicator.id = id;
        indicator.className = 'indicator extracting';
        indicator.innerHTML = `
      <div class="spinner"></div>
      <div class="content">
        <div class="title">Extracting ${objectType}</div>
        <div class="message">${message}</div>
      </div>
    `;

        container.appendChild(indicator);
        this.indicators.set(objectType, indicator);
    }

    /**
     * Show success status
     */
    showSuccess(objectType, count, message = 'Extraction complete') {
        const container = this.getContainer();
        const id = `indicator-${objectType}`;

        // Remove existing
        const existing = this.shadowRoot.getElementById(id);
        if (existing) {
            existing.remove();
        }

        const indicator = document.createElement('div');
        indicator.id = id;
        indicator.className = 'indicator success';
        indicator.innerHTML = `
      ${SUCCESS_ICON}
      <div class="content">
        <div class="title">${objectType} Extracted</div>
        <div class="message">${message}</div>
      </div>
      <div class="count">${count} records</div>
    `;

        container.appendChild(indicator);
        this.indicators.set(objectType, indicator);

        // Auto-hide after 3 seconds
        setTimeout(() => this.hide(objectType), 3000);
    }

    /**
     * Show error status
     */
    showError(objectType, message = 'Extraction failed') {
        const container = this.getContainer();
        const id = `indicator-${objectType}`;

        // Remove existing
        const existing = this.shadowRoot.getElementById(id);
        if (existing) {
            existing.remove();
        }

        const indicator = document.createElement('div');
        indicator.id = id;
        indicator.className = 'indicator error';
        indicator.innerHTML = `
      ${ERROR_ICON}
      <div class="content">
        <div class="title">${objectType} Error</div>
        <div class="message">${message}</div>
      </div>
    `;

        container.appendChild(indicator);
        this.indicators.set(objectType, indicator);

        // Auto-hide after 5 seconds
        setTimeout(() => this.hide(objectType), 5000);
    }

    /**
     * Update progress
     */
    updateProgress(objectType, current, total) {
        const indicator = this.indicators.get(objectType);
        if (indicator) {
            const messageEl = indicator.querySelector('.message');
            if (messageEl) {
                messageEl.textContent = `Processing ${current} of ${total} records...`;
            }
        }
    }

    /**
     * Hide indicator with animation
     */
    hide(objectType) {
        const indicator = this.indicators.get(objectType);
        if (indicator) {
            indicator.classList.add('hiding');
            setTimeout(() => {
                indicator.remove();
                this.indicators.delete(objectType);

                // Remove entire container if no indicators left
                if (this.indicators.size === 0 && this.container) {
                    this.container.remove();
                    this.container = null;
                    this.shadowRoot = null;
                }
            }, 300);
        }
    }

    /**
     * Hide all indicators
     */
    hideAll() {
        for (const objectType of this.indicators.keys()) {
            this.hide(objectType);
        }
    }

    /**
     * Destroy the indicator
     */
    destroy() {
        if (this.container) {
            this.container.remove();
            this.container = null;
            this.shadowRoot = null;
            this.indicators.clear();
        }
    }
}

// Export singleton
export const statusIndicator = new StatusIndicator();
export default statusIndicator;
