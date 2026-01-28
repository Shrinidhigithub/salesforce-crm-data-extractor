/**
 * Message types for communication between popup, content script, and service worker
 */

export const MESSAGE_TYPES = {
    // Extraction messages
    EXTRACT_DATA: 'EXTRACT_DATA',
    EXTRACTION_COMPLETE: 'EXTRACTION_COMPLETE',
    EXTRACTION_ERROR: 'EXTRACTION_ERROR',
    EXTRACTION_PROGRESS: 'EXTRACTION_PROGRESS',

    // Detection messages
    DETECT_OBJECT_TYPE: 'DETECT_OBJECT_TYPE',
    OBJECT_TYPE_DETECTED: 'OBJECT_TYPE_DETECTED',

    // Storage messages
    GET_ALL_DATA: 'GET_ALL_DATA',
    GET_RECORDS: 'GET_RECORDS',
    SAVE_RECORDS: 'SAVE_RECORDS',
    DELETE_RECORD: 'DELETE_RECORD',
    CLEAR_DATA: 'CLEAR_DATA',

    // Status messages
    GET_STATUS: 'GET_STATUS',
    STATUS_UPDATE: 'STATUS_UPDATE',

    // Tab messages
    TAB_ACTIVATED: 'TAB_ACTIVATED',
    CONTENT_SCRIPT_READY: 'CONTENT_SCRIPT_READY',
};

/**
 * Send message to background service worker
 */
export const sendToBackground = async (type, payload = {}) => {
    try {
        const response = await chrome.runtime.sendMessage({ type, payload });
        return response;
    } catch (error) {
        console.error('Error sending message to background:', error);
        throw error;
    }
};

/**
 * Send message to content script in active tab
 */
export const sendToContentScript = async (type, payload = {}) => {
    try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab?.id) {
            throw new Error('No active tab found');
        }

        const response = await chrome.tabs.sendMessage(tab.id, { type, payload });
        return response;
    } catch (error) {
        console.error('Error sending message to content script:', error);
        throw error;
    }
};

/**
 * Send message to specific tab
 */
export const sendToTab = async (tabId, type, payload = {}) => {
    try {
        const response = await chrome.tabs.sendMessage(tabId, { type, payload });
        return response;
    } catch (error) {
        console.error('Error sending message to tab:', error);
        throw error;
    }
};

/**
 * Create message listener
 */
export const createMessageListener = (handlers) => {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        const { type, payload } = message;
        const handler = handlers[type];

        if (handler) {
            // Handle async handlers
            const result = handler(payload, sender);

            if (result instanceof Promise) {
                result
                    .then(response => sendResponse({ success: true, data: response }))
                    .catch(error => sendResponse({ success: false, error: error.message }));
                return true; // Keep channel open for async response
            } else {
                sendResponse({ success: true, data: result });
            }
        }

        return false;
    });
};
