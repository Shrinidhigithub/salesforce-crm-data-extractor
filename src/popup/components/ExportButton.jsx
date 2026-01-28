import React, { useState } from 'react';

function ExportButton({ data, objectType, disabled }) {
    const [showMenu, setShowMenu] = useState(false);

    const exportAsJSON = () => {
        const jsonContent = JSON.stringify(data, null, 2);
        downloadFile(jsonContent, `${objectType}_export.json`, 'application/json');
        setShowMenu(false);
    };

    const exportAsCSV = () => {
        if (!data || data.length === 0) return;

        const headers = Object.keys(data[0]);
        const csvRows = [
            headers.join(','),
            ...data.map(record =>
                headers.map(header => {
                    const value = record[header];
                    if (value === null || value === undefined) return '';
                    if (typeof value === 'string' && (value.includes(',') || value.includes('"') || value.includes('\n'))) {
                        return `"${value.replace(/"/g, '""')}"`;
                    }
                    return value;
                }).join(',')
            )
        ];

        const csvContent = csvRows.join('\n');
        downloadFile(csvContent, `${objectType}_export.csv`, 'text/csv');
        setShowMenu(false);
    };

    const downloadFile = (content, filename, mimeType) => {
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

    return (
        <div className="relative">
            <button
                onClick={() => setShowMenu(!showMenu)}
                disabled={disabled}
                className={`
          flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium
          transition-all duration-200
          ${disabled
                        ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:border-slate-300'
                    }
        `}
            >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                Export
            </button>

            {showMenu && !disabled && (
                <>
                    <div
                        className="fixed inset-0 z-10"
                        onClick={() => setShowMenu(false)}
                    />
                    <div className="absolute right-0 mt-2 w-36 bg-white border border-slate-200 rounded-lg shadow-lg z-20 overflow-hidden animate-fade-in">
                        <button
                            onClick={exportAsJSON}
                            className="w-full px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                        >
                            <span className="w-6 h-6 bg-yellow-100 text-yellow-700 rounded flex items-center justify-center text-xs font-bold">
                                { }
                            </span>
                            JSON
                        </button>
                        <button
                            onClick={exportAsCSV}
                            className="w-full px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                        >
                            <span className="w-6 h-6 bg-green-100 text-green-700 rounded flex items-center justify-center text-xs font-bold">

                            </span>
                            CSV
                        </button>
                    </div>
                </>
            )}
        </div>
    );
}

export default ExportButton;
