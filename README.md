# Salesforce CRM Data Extractor

A Chrome Extension (Manifest V3) that extracts data from Salesforce CRM objects (Leads, Contacts, Accounts, Opportunities, Tasks) using DOM scraping and displays them in a React-powered popup dashboard.

## Installation Steps

### Prerequisites
- Node.js 16+ and npm
- Google Chrome browser

### Setup Instructions
```bash
# 1. Clone the repository
git clone <your-repo-url>
cd salesforce-crm-extractor

# 2. Install dependencies
npm install

# 3. Build the extension
npm run build

# 4. Load in Chrome:
#    - Open chrome://extensions/
#    - Enable "Developer mode" (top right)
#    - Click "Load unpacked"
#    - Select the 'dist' folder from the project directory
```

### Quick Testing (No Build)
For immediate testing without building:
1. Open `chrome://extensions/`
2. Enable "Developer mode"
3. Click "Load unpacked"
4. Select the project root folder (contains `manifest.json`)

## DOM Selection Strategy Explanation

### Object Type Detection
The extension identifies Salesforce objects using URL pattern matching:
- **Leads**: `/lightning/o/Lead/` or `/00Q[a-zA-Z0-9]{12,15}/`
- **Contacts**: `/lightning/o/Contact/` or `/003[a-zA-Z0-9]{12,15}/`
- **Accounts**: `/lightning/o/Account/` or `/001[a-zA-Z0-9]{12,15}/`
- **Opportunities**: `/lightning/o/Opportunity/` or `/006[a-zA-Z0-9]{12,15}/`
- **Tasks**: `/lightning/o/Task/` or `/00T[a-zA-Z0-9]{12,15}/`

### View Type Detection
- **List View**: URL contains `/list?` or presence of `table[role="grid"]` or `lightning-datatable`
- **Record Detail**: URL matches `/r/[Object]/[ID]/view`
- **Kanban**: URL contains `kanban` or `pipeline`

### Data Extraction Approach

#### Table/List Views (Primary)
```javascript
// Row selection
const rows = document.querySelectorAll('table[role="grid"] tbody tr, lightning-datatable tbody tr');

// Header detection and mapping
const headers = document.querySelectorAll('th, [role="columnheader"]');
const headerMap = {};
headers.forEach((h, i) => {
  const text = h.textContent?.trim().toLowerCase();
  // Fuzzy mapping for field names
  if (text.includes('name')) headerMap['name'] = i;
  // ... other mappings
});

// Cell extraction
const cells = row.querySelectorAll('td, [role="gridcell"]');
const cell = cells[headerMap['fieldname']];
const value = cell?.querySelector('a')?.textContent?.trim() || cell?.textContent?.trim();
```

#### Link-Based Extraction
For associated records (accounts, contacts), the extension prioritizes link text:
```javascript
// Account name from links
const accountLink = row.querySelector('a[href*="/Account/"]') || row.querySelector('a[href*="/001"]');
const accountName = accountLink?.textContent?.trim();
```

#### Fallback Strategies
- Multiple selector attempts for reliability
- Text content cleaning (remove assistive text, extra whitespace)
- Fuzzy header matching for varying column names
- Link text priority over plain text

### Error Handling
- `waitForElement()` ensures DOM readiness
- Try-catch blocks around all extraction logic
- Graceful fallbacks when selectors fail
- Status indicators for user feedback

## Storage Schema Documentation

The extension uses `chrome.storage.local` with the following schema:

```javascript
{
  "salesforce_data": {
    "leads": [
      {
        "id": "00Q...",           // Salesforce Record ID
        "name": "John Doe",       // Lead name
        "company": "Acme Corp",   // Company name
        "email": "john@acme.com", // Email address
        "phone": "+1-555-0100",   // Phone number
        "leadSource": "Web",      // Lead source
        "status": "Working",      // Lead status
        "owner": "Sales Rep",     // Owner name
        "url": "https://...",     // Source page URL
        "extractedAt": 1706000000 // Extraction timestamp
      }
    ],
    "contacts": [
      {
        "id": "003...",
        "name": "Jane Doe",
        "email": "jane@acme.com",
        "phone": "+1-555-0200",
        "accountName": "Acme Corp",
        "title": "Manager",
        "owner": "Sales Rep",
        "mailingAddress": "123 Main St",
        "url": "https://...",
        "extractedAt": 1706000000
      }
    ],
    "accounts": [
      {
        "id": "001...",
        "name": "Acme Corp",
        "website": "www.acme.com",
        "phone": "+1-555-0300",
        "industry": "Technology",
        "type": "Customer",
        "owner": "Sales Rep",
        "annualRevenue": 1000000,
        "url": "https://...",
        "extractedAt": 1706000000
      }
    ],
    "opportunities": [
      {
        "id": "006...",
        "name": "Big Deal",
        "amount": 50000,
        "stage": "Proposal/Price Quote",
        "probability": 75,
        "closeDate": "2024-03-15",
        "forecastCategory": "Pipeline",
        "accountName": "Acme Corp",
        "owner": "Sales Rep",
        "url": "https://...",
        "extractedAt": 1706000000
      }
    ],
    "tasks": [
      {
        "id": "00T...",
        "subject": "Follow up call",
        "dueDate": "2024-01-30",
        "status": "Not Started",
        "priority": "Normal",
        "relatedTo": "Acme Corp",
        "assignee": "Sales Rep",
        "url": "https://...",
        "extractedAt": 1706000000
      }
    ],
    "metadata": {
      "lastSync": {
        "leads": 1706000000,
        "contacts": null,
        "accounts": null,
        "opportunities": null,
        "tasks": null
      },
      "totalRecords": {
        "leads": 1,
        "contacts": 1,
        "accounts": 1,
        "opportunities": 1,
        "tasks": 1
      }
    }
  }
}
```

### Key Features:
- **Deduplication**: Records with duplicate IDs are merged (latest wins)
- **Timestamps**: `extractedAt` tracks when data was captured
- **Metadata**: `lastSync` and `totalRecords` for UI display
- **Persistence**: Data survives browser restarts
- **Cross-tab sync**: Real-time updates via `chrome.storage.onChanged`

### Data Flow:
1. Content script extracts data from DOM
2. Sends to background service worker
3. Background stores in `chrome.storage.local`
4. Popup reads and displays stored data
5. Export functionality downloads from storage

This schema ensures data integrity, prevents duplicates, and provides a clean API for the UI components.
