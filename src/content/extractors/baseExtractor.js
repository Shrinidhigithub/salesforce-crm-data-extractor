/**
 * Base Extractor class for Salesforce data extraction
 * Provides common utilities for DOM querying and data extraction
 */

export class BaseExtractor {
    constructor(objectType) {
        this.objectType = objectType;
        this.extractedData = [];
    }

    /**
     * Wait for element to appear in DOM
     */
    async waitForElement(selector, timeout = 5000) {
        return new Promise((resolve, reject) => {
            const element = document.querySelector(selector);
            if (element) {
                resolve(element);
                return;
            }

            const observer = new MutationObserver((mutations, obs) => {
                const element = document.querySelector(selector);
                if (element) {
                    obs.disconnect();
                    resolve(element);
                }
            });

            observer.observe(document.body, {
                childList: true,
                subtree: true,
            });

            setTimeout(() => {
                observer.disconnect();
                reject(new Error(`Timeout waiting for element: ${selector}`));
            }, timeout);
        });
    }

    /**
     * Wait for multiple elements
     */
    async waitForElements(selector, minCount = 1, timeout = 5000) {
        return new Promise((resolve, reject) => {
            const elements = document.querySelectorAll(selector);
            if (elements.length >= minCount) {
                resolve(Array.from(elements));
                return;
            }

            const observer = new MutationObserver((mutations, obs) => {
                const elements = document.querySelectorAll(selector);
                if (elements.length >= minCount) {
                    obs.disconnect();
                    resolve(Array.from(elements));
                }
            });

            observer.observe(document.body, {
                childList: true,
                subtree: true,
            });

            setTimeout(() => {
                observer.disconnect();
                const elements = document.querySelectorAll(selector);
                resolve(Array.from(elements));
            }, timeout);
        });
    }

    /**
     * Get text content from element
     */
    getTextContent(element, selector = null) {
        const target = selector ? element.querySelector(selector) : element;
        if (!target) return '';
        return target.textContent?.trim() || '';
    }

    /**
     * Get attribute value
     */
    getAttribute(element, selector, attribute) {
        const target = selector ? element.querySelector(selector) : element;
        if (!target) return '';
        return target.getAttribute(attribute) || '';
    }

    /**
     * Get multiple elements' text as array
     */
    getMultipleText(element, selector) {
        const elements = element.querySelectorAll(selector);
        return Array.from(elements).map(el => el.textContent?.trim() || '');
    }

    /**
     * Parse currency string to number
     */
    parseCurrency(currencyString) {
        if (!currencyString) return null;
        const cleaned = currencyString.replace(/[^0-9.-]/g, '');
        const value = parseFloat(cleaned);
        return isNaN(value) ? null : value;
    }

    /**
     * Parse percentage string to number
     */
    parsePercentage(percentString) {
        if (!percentString) return null;
        const cleaned = percentString.replace(/[^0-9.-]/g, '');
        const value = parseFloat(cleaned);
        return isNaN(value) ? null : value;
    }

    /**
     * Generate unique ID for record if not found
     */
    generateId() {
        return `ext_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    /**
     * Extract record ID from link or row
     */
    extractRecordIdFromElement(element) {
        // Try data attributes first
        const dataId = element.getAttribute('data-recordid') ||
            element.getAttribute('data-record-id') ||
            element.getAttribute('data-row-key-value');
        if (dataId) return dataId;

        // Try href links
        const link = element.querySelector('a[href*="/r/"]');
        if (link) {
            const href = link.getAttribute('href');
            const match = href?.match(/\/r\/\w+\/([a-zA-Z0-9]{15,18})/);
            if (match) return match[1];
        }

        // Try any link with ID pattern
        const anyLink = element.querySelector('a[href]');
        if (anyLink) {
            const href = anyLink.getAttribute('href');
            const match = href?.match(/([a-zA-Z0-9]{15,18})/);
            if (match) return match[1];
        }

        return null;
    }

    /**
     * Check if current view is a list view
     */
    isListView() {
        return document.querySelector('lightning-datatable') !== null ||
            document.querySelector('[class*="listViewContent"]') !== null ||
            document.querySelector('table[role="grid"]') !== null;
    }

    /**
     * Check if current view is a record detail view
     */
    isRecordDetailView() {
        return document.querySelector('records-record-layout-item') !== null ||
            document.querySelector('[class*="recordLayout"]') !== null ||
            document.querySelector('records-lwc-detail-panel') !== null;
    }

    /**
     * Check if current view is Kanban view
     */
    isKanbanView() {
        return document.querySelector('[class*="kanban"]') !== null ||
            document.querySelector('lst-kanban-board') !== null ||
            document.querySelector('[class*="opportunityKanban"]') !== null;
    }

    /**
     * Get table headers mapping
     */
    getTableHeaders() {
        const headerMap = {};
        const headers = document.querySelectorAll('th, [role="columnheader"]');

        headers.forEach((header, index) => {
            const text = header.textContent?.trim().toLowerCase() || '';
            headerMap[text] = index;
        });

        return headerMap;
    }

    /**
     * Get cell value by header name
     */
    getCellValueByHeader(row, headerMap, headerName) {
        const cells = row.querySelectorAll('td, [role="gridcell"]');
        const index = headerMap[headerName.toLowerCase()];

        if (index !== undefined && cells[index]) {
            return cells[index].textContent?.trim() || '';
        }

        return '';
    }

    /**
     * Extract from list view (table)
     */
    async extractFromListView() {
        throw new Error('extractFromListView must be implemented by subclass');
    }

    /**
     * Extract from record detail view
     */
    async extractFromRecordDetail() {
        throw new Error('extractFromRecordDetail must be implemented by subclass');
    }

    /**
     * Main extraction method
     */
    async extract() {
        try {
            if (this.isListView()) {
                return await this.extractFromListView();
            } else if (this.isRecordDetailView()) {
                return await this.extractFromRecordDetail();
            } else if (this.isKanbanView()) {
                return await this.extractFromKanban?.() || [];
            }

            // Default to list view extraction
            return await this.extractFromListView();
        } catch (error) {
            console.error(`Extraction error for ${this.objectType}:`, error);
            throw error;
        }
    }
}
