import React from 'react';
import {
    formatCurrency,
    formatDate,
    truncate,
    getPriorityColorClass,
    getStatusColorClass
} from '../../utils/helpers';

// Column configurations for each object type
const COLUMN_CONFIGS = {
    leads: [
        { key: 'name', label: 'Name', primary: true },
        { key: 'company', label: 'Company' },
        { key: 'email', label: 'Email' },
        { key: 'leadSource', label: 'Source' },
        { key: 'status', label: 'Status', badge: true },
        { key: 'owner', label: 'Owner' },
    ],
    contacts: [
        { key: 'name', label: 'Name', primary: true },
        { key: 'email', label: 'Email' },
        { key: 'phone', label: 'Phone' },
        { key: 'accountName', label: 'Account' },
        { key: 'title', label: 'Title' },
    ],
    accounts: [
        { key: 'name', label: 'Name', primary: true },
        { key: 'industry', label: 'Industry' },
        { key: 'phone', label: 'Phone' },
        { key: 'annualRevenue', label: 'Revenue', format: 'currency' },
        { key: 'owner', label: 'Owner' },
    ],
    opportunities: [
        { key: 'name', label: 'Name', primary: true },
        { key: 'amount', label: 'Amount', format: 'currency' },
        { key: 'stage', label: 'Stage', badge: true },
        { key: 'probability', label: 'Prob.', format: 'percentage' },
        { key: 'closeDate', label: 'Close Date' },
    ],
    tasks: [
        { key: 'subject', label: 'Subject', primary: true },
        { key: 'dueDate', label: 'Due Date' },
        { key: 'status', label: 'Status', badge: true, badgeClass: 'status' },
        { key: 'priority', label: 'Priority', badge: true, badgeClass: 'priority' },
        { key: 'assignee', label: 'Assigned To' },
    ],
};

function DataTable({ records, objectType, onDelete }) {
    const columns = COLUMN_CONFIGS[objectType] || COLUMN_CONFIGS.leads;

    return (
        <div className="divide-y divide-slate-100">
            {records.map((record) => (
                <RecordRow
                    key={record.id}
                    record={record}
                    columns={columns}
                    onDelete={() => onDelete(record.id)}
                />
            ))}
        </div>
    );
}

function RecordRow({ record, columns, onDelete }) {
    const [isExpanded, setIsExpanded] = React.useState(false);

    const primaryColumn = columns.find(c => c.primary);
    const secondaryColumns = columns.filter(c => !c.primary).slice(0, 2);
    const allColumns = columns.filter(c => !c.primary);

    return (
        <div className="group hover:bg-slate-50 transition-colors">
            <div
                className="px-4 py-3 flex items-center cursor-pointer"
                onClick={() => setIsExpanded(!isExpanded)}
            >
                <div className="flex-1 min-w-0">
                    {/* Primary field */}
                    <div className="text-sm font-medium text-slate-800 truncate">
                        {record[primaryColumn.key] || '-'}
                    </div>

                    {/* Secondary fields preview */}
                    <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                        {secondaryColumns.map((col, idx) => {
                            const value = formatValue(record[col.key], col);
                            if (!value || value === '-') return null;

                            return (
                                <React.Fragment key={col.key}>
                                    {idx > 0 && <span className="w-1 h-1 bg-slate-300 rounded-full"></span>}
                                    {col.badge ? (
                                        <span className={`px-1.5 py-0.5 rounded text-xs ${getBadgeClass(col, record[col.key])}`}>
                                            {truncate(value, 15)}
                                        </span>
                                    ) : (
                                        <span className="truncate max-w-[120px]">{truncate(value, 20)}</span>
                                    )}
                                </React.Fragment>
                            );
                        })}
                    </div>
                </div>

                <div className="flex items-center gap-2 ml-2">
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            onDelete();
                        }}
                        className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded opacity-0 group-hover:opacity-100 transition-all"
                        title="Delete"
                    >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                    </button>
                    <svg
                        className={`w-4 h-4 text-slate-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                    >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                </div>
            </div>

            {/* Expanded details */}
            {isExpanded && (
                <div className="px-4 pb-3 pt-0 animate-fade-in">
                    <div className="bg-slate-50 rounded-lg p-3 grid grid-cols-2 gap-3">
                        {allColumns.map((col) => (
                            <div key={col.key}>
                                <div className="text-xs text-slate-400 mb-0.5">{col.label}</div>
                                <div className="text-sm text-slate-700">
                                    {col.badge ? (
                                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${getBadgeClass(col, record[col.key])}`}>
                                            {formatValue(record[col.key], col)}
                                        </span>
                                    ) : (
                                        formatValue(record[col.key], col)
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>

                    {record.url && (
                        <a
                            href={record.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="mt-2 inline-flex items-center gap-1 text-xs text-salesforce-blue hover:underline"
                        >
                            Open in Salesforce
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                            </svg>
                        </a>
                    )}
                </div>
            )}
        </div>
    );
}

function formatValue(value, column) {
    if (value === null || value === undefined || value === '') return '-';

    switch (column.format) {
        case 'currency':
            return formatCurrency(value);
        case 'percentage':
            return `${value}%`;
        case 'date':
            return formatDate(value);
        default:
            return String(value);
    }
}

function getBadgeClass(column, value) {
    if (!value) return 'bg-slate-100 text-slate-600';

    if (column.badgeClass === 'priority') {
        return getPriorityColorClass(value);
    }

    if (column.badgeClass === 'status') {
        return getStatusColorClass(value);
    }

    // Default badge styling
    return 'bg-blue-100 text-blue-700';
}

export default DataTable;
