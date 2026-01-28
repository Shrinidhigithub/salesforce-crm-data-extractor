/**
 * Content Script for Salesforce CRM Data Extractor
 * Handles data extraction and message passing
 */

import { detectCurrentObject, OBJECT_TYPES } from './detectors/objectDetector.js';
import { LeadsExtractor } from './extractors/leadsExtractor.js';
import { ContactsExtractor } from './extractors/contactsExtractor.js';
import { AccountsExtractor } from './extractors/accountsExtractor.js';
import { OpportunitiesExtractor } from './extractors/opportunitiesExtractor.js';
import { TasksExtractor } from './extractors/tasksExtractor.js';
import { statusIndicator } from './ui/statusIndicator.js';
import { MESSAGE_TYPES, createMessageListener } from '../utils/messaging.js';

// Extractor instances
const extractors = {
    [OBJECT_TYPES.LEAD]: new LeadsExtractor(),
    [OBJECT_TYPES.CONTACT]: new ContactsExtractor(),
    [OBJECT_TYPES.ACCOUNT]: new AccountsExtractor(),
    [OBJECT_TYPES.OPPORTUNITY]: new OpportunitiesExtractor(),
    [OBJECT_TYPES.TASK]: new TasksExtractor(),
};

/**
 * Extract data for the current object type
 */
async function extractCurrentObject() {
    const detection = detectCurrentObject();

    if (detection.objectType === OBJECT_TYPES.UNKNOWN) {
        throw new Error('Could not detect Salesforce object type. Please navigate to a Leads, Contacts, Accounts, Opportunities, or Tasks page.');
    }

    const extractor = extractors[detection.objectType];
    if (!extractor) {
        throw new Error(`No extractor available for ${detection.objectType}`);
    }

    // Show extracting indicator
    statusIndicator.showExtracting(detection.objectType, `Scanning ${detection.viewType}...`);

    try {
        const records = await extractor.extract();

        // Show success
        statusIndicator.showSuccess(detection.objectType, records.length, `Found ${records.length} records`);

        return {
            objectType: detection.objectType,
            viewType: detection.viewType,
            records,
            url: detection.url,
            extractedAt: Date.now(),
        };
    } catch (error) {
        statusIndicator.showError(detection.objectType, error.message);
        throw error;
    }
}

/**
 * Extract data for a specific object type
 */
async function extractObjectType(objectType) {
    const extractor = extractors[objectType];
    if (!extractor) {
        throw new Error(`No extractor available for ${objectType}`);
    }

    statusIndicator.showExtracting(objectType, 'Extracting data...');

    try {
        const records = await extractor.extract();
        statusIndicator.showSuccess(objectType, records.length, `Found ${records.length} records`);

        return {
            objectType,
            records,
            url: window.location.href,
            extractedAt: Date.now(),
        };
    } catch (error) {
        statusIndicator.showError(objectType, error.message);
        throw error;
    }
}

/**
 * Get current page info
 */
function getPageInfo() {
    const detection = detectCurrentObject();

    return {
        objectType: detection.objectType,
        viewType: detection.viewType,
        url: window.location.href,
        title: document.title,
        isSalesforce: true,
    };
}

// Message handlers
const messageHandlers = {
    [MESSAGE_TYPES.EXTRACT_DATA]: async (payload) => {
        if (payload?.objectType) {
            return await extractObjectType(payload.objectType);
        }
        return await extractCurrentObject();
    },

    [MESSAGE_TYPES.DETECT_OBJECT_TYPE]: () => {
        return getPageInfo();
    },

    [MESSAGE_TYPES.GET_STATUS]: () => {
        return {
            ready: true,
            pageInfo: getPageInfo(),
        };
    },
};

// Set up message listener
createMessageListener(messageHandlers);

// Notify that content script is ready
chrome.runtime.sendMessage({
    type: MESSAGE_TYPES.CONTENT_SCRIPT_READY,
    payload: getPageInfo(),
}).catch(() => {
    // Background might not be ready yet, ignore error
});

// Listen for URL changes (SPA navigation)
let lastUrl = window.location.href;

const urlObserver = new MutationObserver(() => {
    if (window.location.href !== lastUrl) {
        lastUrl = window.location.href;

        // Notify background of page change
        chrome.runtime.sendMessage({
            type: MESSAGE_TYPES.STATUS_UPDATE,
            payload: getPageInfo(),
        }).catch(() => { });
    }
});

urlObserver.observe(document.body, {
    childList: true,
    subtree: true,
});

console.log('Salesforce CRM Extractor: Content script loaded');
