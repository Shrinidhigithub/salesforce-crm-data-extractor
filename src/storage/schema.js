/**
 * Storage Schema for Salesforce CRM Data Extractor
 * Defines the structure for all stored data
 */

export const STORAGE_KEYS = {
    SALESFORCE_DATA: 'salesforce_data',
};

export const OBJECT_TYPES = {
    LEADS: 'leads',
    CONTACTS: 'contacts',
    ACCOUNTS: 'accounts',
    OPPORTUNITIES: 'opportunities',
    TASKS: 'tasks',
};

export const OPPORTUNITY_STAGES = {
    PROSPECTING: 'Prospecting',
    QUALIFICATION: 'Qualification',
    NEEDS_ANALYSIS: 'Needs Analysis',
    VALUE_PROPOSITION: 'Value Proposition',
    ID_DECISION_MAKERS: 'Id. Decision Makers',
    PERCEPTION_ANALYSIS: 'Perception Analysis',
    PROPOSAL: 'Proposal/Price Quote',
    NEGOTIATION: 'Negotiation/Review',
    CLOSED_WON: 'Closed Won',
    CLOSED_LOST: 'Closed Lost',
};

export const TASK_STATUS = {
    NOT_STARTED: 'Not Started',
    IN_PROGRESS: 'In Progress',
    COMPLETED: 'Completed',
    WAITING: 'Waiting on someone else',
    DEFERRED: 'Deferred',
};

export const TASK_PRIORITY = {
    HIGH: 'High',
    NORMAL: 'Normal',
    LOW: 'Low',
};

/**
 * Default storage structure
 */
export const DEFAULT_STORAGE = {
    [STORAGE_KEYS.SALESFORCE_DATA]: {
        [OBJECT_TYPES.LEADS]: [],
        [OBJECT_TYPES.CONTACTS]: [],
        [OBJECT_TYPES.ACCOUNTS]: [],
        [OBJECT_TYPES.OPPORTUNITIES]: [],
        [OBJECT_TYPES.TASKS]: [],
        metadata: {
            lastSync: {
                [OBJECT_TYPES.LEADS]: null,
                [OBJECT_TYPES.CONTACTS]: null,
                [OBJECT_TYPES.ACCOUNTS]: null,
                [OBJECT_TYPES.OPPORTUNITIES]: null,
                [OBJECT_TYPES.TASKS]: null,
            },
            totalRecords: {
                [OBJECT_TYPES.LEADS]: 0,
                [OBJECT_TYPES.CONTACTS]: 0,
                [OBJECT_TYPES.ACCOUNTS]: 0,
                [OBJECT_TYPES.OPPORTUNITIES]: 0,
                [OBJECT_TYPES.TASKS]: 0,
            },
        },
    },
};

/**
 * Record schemas for validation
 */
export const RECORD_SCHEMAS = {
    [OBJECT_TYPES.LEADS]: {
        id: { type: 'string', required: true },
        name: { type: 'string', required: true },
        company: { type: 'string', required: false },
        email: { type: 'string', required: false },
        phone: { type: 'string', required: false },
        leadSource: { type: 'string', required: false },
        status: { type: 'string', required: false },
        owner: { type: 'string', required: false },
        extractedAt: { type: 'number', required: true },
        url: { type: 'string', required: false },
    },
    [OBJECT_TYPES.CONTACTS]: {
        id: { type: 'string', required: true },
        name: { type: 'string', required: true },
        email: { type: 'string', required: false },
        phone: { type: 'string', required: false },
        accountName: { type: 'string', required: false },
        title: { type: 'string', required: false },
        owner: { type: 'string', required: false },
        mailingAddress: { type: 'string', required: false },
        extractedAt: { type: 'number', required: true },
        url: { type: 'string', required: false },
    },
    [OBJECT_TYPES.ACCOUNTS]: {
        id: { type: 'string', required: true },
        name: { type: 'string', required: true },
        website: { type: 'string', required: false },
        phone: { type: 'string', required: false },
        industry: { type: 'string', required: false },
        type: { type: 'string', required: false },
        owner: { type: 'string', required: false },
        annualRevenue: { type: 'number', required: false },
        extractedAt: { type: 'number', required: true },
        url: { type: 'string', required: false },
    },
    [OBJECT_TYPES.OPPORTUNITIES]: {
        id: { type: 'string', required: true },
        name: { type: 'string', required: true },
        amount: { type: 'number', required: false },
        stage: { type: 'string', required: false },
        probability: { type: 'number', required: false },
        closeDate: { type: 'string', required: false },
        forecastCategory: { type: 'string', required: false },
        owner: { type: 'string', required: false },
        accountName: { type: 'string', required: false },
        extractedAt: { type: 'number', required: true },
        url: { type: 'string', required: false },
    },
    [OBJECT_TYPES.TASKS]: {
        id: { type: 'string', required: true },
        subject: { type: 'string', required: true },
        dueDate: { type: 'string', required: false },
        status: { type: 'string', required: false },
        priority: { type: 'string', required: false },
        relatedTo: { type: 'string', required: false },
        relatedToType: { type: 'string', required: false },
        assignee: { type: 'string', required: false },
        extractedAt: { type: 'number', required: true },
        url: { type: 'string', required: false },
    },
};
