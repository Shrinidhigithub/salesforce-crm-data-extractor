/**
 * Object Detector for Salesforce Lightning Experience
 * Detects which Salesforce object the user is currently viewing
 */

export const OBJECT_TYPES = {
    LEAD: 'Lead',
    CONTACT: 'Contact',
    ACCOUNT: 'Account',
    OPPORTUNITY: 'Opportunity',
    TASK: 'Task',
    UNKNOWN: 'Unknown',
};

export const VIEW_TYPES = {
    LIST_VIEW: 'ListView',
    RECORD_DETAIL: 'RecordDetail',
    KANBAN: 'Kanban',
    RELATED_LIST: 'RelatedList',
    UNKNOWN: 'Unknown',
};

/**
 * URL patterns for detecting object types
 */
const URL_PATTERNS = {
    [OBJECT_TYPES.LEAD]: [
        /\/lightning\/o\/Lead\//i,
        /\/lightning\/r\/Lead\//i,
        /\/00Q[a-zA-Z0-9]{12,15}/i,
    ],
    [OBJECT_TYPES.CONTACT]: [
        /\/lightning\/o\/Contact\//i,
        /\/lightning\/r\/Contact\//i,
        /\/003[a-zA-Z0-9]{12,15}/i,
    ],
    [OBJECT_TYPES.ACCOUNT]: [
        /\/lightning\/o\/Account\//i,
        /\/lightning\/r\/Account\//i,
        /\/001[a-zA-Z0-9]{12,15}/i,
    ],
    [OBJECT_TYPES.OPPORTUNITY]: [
        /\/lightning\/o\/Opportunity\//i,
        /\/lightning\/r\/Opportunity\//i,
        /\/006[a-zA-Z0-9]{12,15}/i,
    ],
    [OBJECT_TYPES.TASK]: [
        /\/lightning\/o\/Task\//i,
        /\/lightning\/r\/Task\//i,
        /\/00T[a-zA-Z0-9]{12,15}/i,
    ],
};

/**
 * Detect object type from URL
 */
export const detectObjectTypeFromUrl = (url) => {
    if (!url) return OBJECT_TYPES.UNKNOWN;

    for (const [objectType, patterns] of Object.entries(URL_PATTERNS)) {
        for (const pattern of patterns) {
            if (pattern.test(url)) {
                return objectType;
            }
        }
    }

    return OBJECT_TYPES.UNKNOWN;
};

/**
 * Detect view type from URL and DOM
 */
export const detectViewType = (url) => {
    if (!url) return VIEW_TYPES.UNKNOWN;

    // Check for list view
    if (url.includes('/list?')) {
        return VIEW_TYPES.LIST_VIEW;
    }

    // Check for kanban view
    if (url.includes('kanban') || url.includes('pipeline')) {
        return VIEW_TYPES.KANBAN;
    }

    // Check for record detail (contains record ID pattern)
    if (/\/r\/\w+\/[a-zA-Z0-9]{15,18}\/view/i.test(url)) {
        return VIEW_TYPES.RECORD_DETAIL;
    }

    // Check for related list
    if (url.includes('/related/')) {
        return VIEW_TYPES.RELATED_LIST;
    }

    // Default to list view for object home pages
    if (/\/lightning\/o\/\w+\//.test(url)) {
        return VIEW_TYPES.LIST_VIEW;
    }

    return VIEW_TYPES.UNKNOWN;
};

/**
 * Detect object type from page title
 */
export const detectObjectTypeFromTitle = () => {
    const title = document.title.toLowerCase();

    if (title.includes('lead')) return OBJECT_TYPES.LEAD;
    if (title.includes('contact')) return OBJECT_TYPES.CONTACT;
    if (title.includes('account')) return OBJECT_TYPES.ACCOUNT;
    if (title.includes('opportunit')) return OBJECT_TYPES.OPPORTUNITY;
    if (title.includes('task')) return OBJECT_TYPES.TASK;

    return OBJECT_TYPES.UNKNOWN;
};

/**
 * Detect object type from DOM breadcrumbs
 */
export const detectObjectTypeFromBreadcrumbs = () => {
    const breadcrumbSelectors = [
        'lightning-breadcrumb',
        '[class*="breadcrumb"]',
        '.slds-breadcrumb',
        'nav[aria-label="Breadcrumbs"]',
    ];

    for (const selector of breadcrumbSelectors) {
        const breadcrumbs = document.querySelectorAll(selector);
        for (const breadcrumb of breadcrumbs) {
            const text = breadcrumb.textContent?.toLowerCase() || '';

            if (text.includes('leads')) return OBJECT_TYPES.LEAD;
            if (text.includes('contacts')) return OBJECT_TYPES.CONTACT;
            if (text.includes('accounts')) return OBJECT_TYPES.ACCOUNT;
            if (text.includes('opportunities')) return OBJECT_TYPES.OPPORTUNITY;
            if (text.includes('tasks')) return OBJECT_TYPES.TASK;
        }
    }

    return OBJECT_TYPES.UNKNOWN;
};

/**
 * Main detection function - combines all methods
 */
export const detectCurrentObject = () => {
    const url = window.location.href;

    // Try URL first (most reliable)
    let objectType = detectObjectTypeFromUrl(url);
    if (objectType !== OBJECT_TYPES.UNKNOWN) {
        return {
            objectType,
            viewType: detectViewType(url),
            url,
            method: 'url',
        };
    }

    // Try title
    objectType = detectObjectTypeFromTitle();
    if (objectType !== OBJECT_TYPES.UNKNOWN) {
        return {
            objectType,
            viewType: detectViewType(url),
            url,
            method: 'title',
        };
    }

    // Try breadcrumbs
    objectType = detectObjectTypeFromBreadcrumbs();
    if (objectType !== OBJECT_TYPES.UNKNOWN) {
        return {
            objectType,
            viewType: detectViewType(url),
            url,
            method: 'breadcrumbs',
        };
    }

    return {
        objectType: OBJECT_TYPES.UNKNOWN,
        viewType: VIEW_TYPES.UNKNOWN,
        url,
        method: 'none',
    };
};

/**
 * Extract record ID from current URL
 */
export const extractRecordId = () => {
    const url = window.location.href;

    // Pattern: /r/ObjectName/RecordId/view
    const viewMatch = url.match(/\/r\/\w+\/([a-zA-Z0-9]{15,18})\/view/i);
    if (viewMatch) return viewMatch[1];

    // Pattern: /RecordId
    const idMatch = url.match(/\/([a-zA-Z0-9]{15,18})(?:\/|$)/);
    if (idMatch) return idMatch[1];

    return null;
};
