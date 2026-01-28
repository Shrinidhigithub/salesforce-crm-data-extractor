/**
 * Helper utilities for Salesforce CRM Data Extractor
 */

/**
 * Format currency values
 */
export const formatCurrency = (value, currency = 'USD') => {
    if (value === null || value === undefined) return '-';

    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: currency,
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    }).format(value);
};

/**
 * Format date strings
 */
export const formatDate = (dateString) => {
    if (!dateString) return '-';

    try {
        const date = new Date(dateString);
        return new Intl.DateTimeFormat('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        }).format(date);
    } catch {
        return dateString;
    }
};

/**
 * Format timestamp to relative time
 */
export const formatRelativeTime = (timestamp) => {
    if (!timestamp) return 'Never';

    const now = Date.now();
    const diff = now - timestamp;

    const seconds = Math.floor(diff / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (seconds < 60) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;

    return formatDate(new Date(timestamp).toISOString());
};

/**
 * Format percentage
 */
export const formatPercentage = (value) => {
    if (value === null || value === undefined) return '-';
    return `${Math.round(value)}%`;
};

/**
 * Truncate text with ellipsis
 */
export const truncate = (text, maxLength = 30) => {
    if (!text) return '';
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength - 3) + '...';
};

/**
 * Get stage color class
 */
export const getStageColorClass = (stage) => {
    const stageLower = (stage || '').toLowerCase();

    if (stageLower.includes('prospect')) return 'stage-prospecting';
    if (stageLower.includes('qualif')) return 'stage-qualification';
    if (stageLower.includes('proposal') || stageLower.includes('quote')) return 'stage-proposal';
    if (stageLower.includes('negot')) return 'stage-negotiation';
    if (stageLower.includes('closed won') || stageLower.includes('won')) return 'stage-closed-won';
    if (stageLower.includes('closed lost') || stageLower.includes('lost')) return 'stage-closed-lost';

    return 'badge-gray';
};

/**
 * Get priority color class
 */
export const getPriorityColorClass = (priority) => {
    const priorityLower = (priority || '').toLowerCase();

    if (priorityLower === 'high') return 'badge-red';
    if (priorityLower === 'normal') return 'badge-blue';
    if (priorityLower === 'low') return 'badge-gray';

    return 'badge-gray';
};

/**
 * Get status color class
 */
export const getStatusColorClass = (status) => {
    const statusLower = (status || '').toLowerCase();

    if (statusLower.includes('complete')) return 'badge-green';
    if (statusLower.includes('progress')) return 'badge-blue';
    if (statusLower.includes('not started')) return 'badge-gray';
    if (statusLower.includes('wait')) return 'badge-yellow';
    if (statusLower.includes('defer')) return 'badge-red';

    return 'badge-gray';
};

/**
 * Debounce function
 */
export const debounce = (func, wait) => {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
};

/**
 * Generate download for file
 */
export const downloadFile = (content, filename, mimeType = 'text/plain') => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
};

/**
 * Check if URL is a Salesforce URL
 */
export const isSalesforceUrl = (url) => {
    if (!url) return false;
    return url.includes('salesforce.com') ||
        url.includes('lightning.force.com') ||
        url.includes('.my.salesforce.com');
};

/**
 * Extract record ID from Salesforce URL
 */
export const extractRecordIdFromUrl = (url) => {
    if (!url) return null;

    // Match patterns like /r/Lead/00Q... or /r/001...
    const patterns = [
        /\/r\/\w+\/([a-zA-Z0-9]{15,18})/,
        /\/([a-zA-Z0-9]{15,18})\/view/,
        /\/([a-zA-Z0-9]{15,18})$/,
    ];

    for (const pattern of patterns) {
        const match = url.match(pattern);
        if (match) return match[1];
    }

    return null;
};

/**
 * Group opportunities by stage
 */
export const groupOpportunitiesByStage = (opportunities) => {
    const stages = [
        'Prospecting',
        'Qualification',
        'Needs Analysis',
        'Value Proposition',
        'Id. Decision Makers',
        'Perception Analysis',
        'Proposal/Price Quote',
        'Negotiation/Review',
        'Closed Won',
        'Closed Lost',
    ];

    const grouped = {};

    stages.forEach(stage => {
        grouped[stage] = opportunities.filter(opp =>
            (opp.stage || '').toLowerCase() === stage.toLowerCase()
        );
    });

    // Add any opportunities with unknown stages
    const knownStages = new Set(stages.map(s => s.toLowerCase()));
    const unknownStage = opportunities.filter(opp =>
        !knownStages.has((opp.stage || '').toLowerCase())
    );

    if (unknownStage.length > 0) {
        grouped['Other'] = unknownStage;
    }

    return grouped;
};
