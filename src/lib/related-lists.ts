import { CHARGE_TYPE_LABELS } from '@/lib/charge-types'

export const RELATED_LIST_PREVIEW = 5

export interface RelatedListColumn {
  id: string
  label: string
}

export interface RelatedListContext {
  parentId: string
  parentHref: string
  parentName: string
  accountNumber?: string
}

export interface RelatedListDefinition {
  key: string
  title: string
  columns: RelatedListColumn[]
  fetchRecords: (ctx: RelatedListContext, token: string) => Promise<any[]>
  getValue: (row: any, columnId: string) => unknown
  getHref?: (row: any) => string | null
  openInNew?: boolean
}

async function authGet(url: string, token: string) {
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!response.ok) throw new Error('Failed to load related records')
  return response.json()
}

function personName(
  person?: { firstName?: string | null; lastName?: string | null; legalName?: string | null } | null,
  fallback = '-'
) {
  if (!person) return fallback
  const name = `${person.firstName || ''} ${person.lastName || ''}`.trim()
  return name || person.legalName || fallback
}

function formatDate(value?: string | null) {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString()
}

function formatDay(value?: string | null) {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString()
}

export function relatedListHref(listKey: string, parent: RelatedListContext) {
  const params = new URLSearchParams({
    parentId: parent.parentId,
    parentHref: parent.parentHref,
    parentName: parent.parentName,
  })
  if (parent.accountNumber) params.set('accountNumber', parent.accountNumber)
  return `/admin/related/${listKey}?${params.toString()}`
}

export const RELATED_LISTS: Record<string, RelatedListDefinition> = {
  'patron-notes': {
    key: 'patron-notes',
    title: 'Notes',
    columns: [
      { id: 'date', label: 'Date' },
      { id: 'headgate', label: 'Headgate' },
      { id: 'eastOrWest', label: 'E/W' },
      { id: 'createdBy', label: 'Created By' },
      { id: 'notes', label: 'Note' },
    ],
    fetchRecords: (ctx, token) => authGet(`/api/admin/patrons/${ctx.parentId}/notes`, token),
    getValue: (row, columnId) => {
      if (columnId === 'date') return formatDate(row.timeReceived)
      if (columnId === 'createdBy') return personName(row.creator)
      if (columnId === 'notes') return row.notes || ''
      return row[columnId] ?? ''
    },
  },
  'patron-communications': {
    key: 'patron-communications',
    title: 'Communications',
    columns: [
      { id: 'date', label: 'Date' },
      { id: 'channel', label: 'Channel' },
      { id: 'recipient', label: 'Recipient' },
      { id: 'subjectBody', label: 'Subject/Body' },
      { id: 'status', label: 'Status' },
      { id: 'sentBy', label: 'Sent By' },
    ],
    fetchRecords: (ctx, token) => authGet(`/api/admin/patrons/${ctx.parentId}/communications`, token),
    getValue: (row, columnId) => {
      if (columnId === 'date') return formatDate(row.createdAt)
      if (columnId === 'channel') return row.channel === 'SMS' ? 'SMS' : 'Email'
      if (columnId === 'recipient') {
        return row.recipientAddress
          ? `${row.recipientName || ''} (${row.recipientAddress})`.trim()
          : row.recipientName || ''
      }
      if (columnId === 'subjectBody') return row.subject || row.body || ''
      if (columnId === 'status') return row.status || ''
      if (columnId === 'sentBy') return row.sentBy || ''
      return row[columnId] ?? ''
    },
  },
  'patron-contacts': {
    key: 'patron-contacts',
    title: 'Additional Contacts',
    columns: [
      { id: 'name', label: 'Name' },
      { id: 'type', label: 'Type' },
      { id: 'email', label: 'Email' },
      { id: 'phone', label: 'Phone' },
      { id: 'address', label: 'Address' },
    ],
    fetchRecords: async (ctx, token) => {
      const patron = await authGet(`/api/admin/patrons/${ctx.parentId}`, token)
      return patron.additionalContacts || []
    },
    getValue: (row, columnId) => {
      if (columnId === 'name') return `${row.firstName || ''} ${row.lastName || ''}`.trim()
      if (columnId === 'type') return (row.contactType || '').replace('_', ' ').toLowerCase()
      if (columnId === 'email') return row.email || ''
      if (columnId === 'phone') return row.mobilePhone || ''
      if (columnId === 'address') {
        return [row.street, row.city, row.state, row.zip].filter(Boolean).join(', ')
      }
      return row[columnId]
    },
  },
  'patron-documents': {
    key: 'patron-documents',
    title: 'Documents',
    columns: [
      { id: 'fileName', label: 'File Name' },
      { id: 'documentType', label: 'Doc Type' },
      { id: 'description', label: 'Description' },
      { id: 'uploadedBy', label: 'Uploaded By' },
      { id: 'date', label: 'Date' },
    ],
    fetchRecords: async (ctx, token) => {
      const patron = await authGet(`/api/admin/patrons/${ctx.parentId}`, token)
      return patron.documents || []
    },
    getValue: (row, columnId) => {
      if (columnId === 'documentType') return row.documentType || ''
      if (columnId === 'date') return formatDate(row.createdAt)
      return row[columnId] ?? ''
    },
    getHref: (row) => row.s3Url || null,
    openInNew: true,
  },
  'patron-transactions': {
    key: 'patron-transactions',
    title: 'Transactions',
    columns: [
      { id: 'transactionNumber', label: 'Transaction #' },
      { id: 'type', label: 'Type' },
      { id: 'date', label: 'Date' },
      { id: 'sourceEc', label: 'Ec' },
      { id: 'parcelNumber', label: 'Parcel #' },
      { id: 'waterRightAcres', label: 'Water Right Acres' },
      { id: 'taxLot', label: 'Tax Lot' },
      { id: 'currentLegal', label: 'Current Legal' },
      { id: 'toAccount', label: 'To Account' },
      { id: 'legalDescription', label: 'Legal Description' },
      { id: 'transferNumber', label: 'Transfer #' },
      { id: 'memo', label: 'Memo' },
    ],
    fetchRecords: (ctx, token) => authGet(`/api/admin/patrons/${ctx.parentId}/transactions`, token),
    getValue: (row, columnId) => {
      if (columnId === 'transactionNumber') return row.transaction?.transactionNumber || ''
      if (columnId === 'date') return formatDay(row.transactionDate || row.createdAt)
      if (columnId === 'toAccount') {
        return personName(row.toPatron, row.toAccountNumber || '-')
      }
      if (columnId === 'waterRightAcres') return row.waterRightAcres ?? ''
      return row[columnId] ?? ''
    },
    getHref: (row) => (row.transaction?.id ? `/admin/transactions/${row.transaction.id}` : null),
  },
  'patron-assessments': {
    key: 'patron-assessments',
    title: 'Assessments',
    columns: [
      { id: 'invoiceNumber', label: 'Assessment #' },
      { id: 'year', label: 'Year' },
      { id: 'status', label: 'Status' },
      { id: 'totalAmount', label: 'Total' },
      { id: 'invoiceDate', label: 'Date' },
      { id: 'dueDate', label: 'Due Date' },
    ],
    fetchRecords: (ctx, token) => authGet(`/api/admin/patrons/${ctx.parentId}/invoices`, token),
    getValue: (row, columnId) => {
      if (columnId === 'year') return row.rate?.year ?? ''
      if (columnId === 'totalAmount') return Number(row.totalAmount)
      if (columnId === 'invoiceDate') return formatDay(row.invoiceDate)
      if (columnId === 'dueDate') return formatDay(row.dueDate)
      return row[columnId] ?? ''
    },
    getHref: (row) => (row.id ? `/admin/invoices/${row.id}` : null),
  },
  'patron-turnouts': {
    key: 'patron-turnouts',
    title: 'Turnouts',
    columns: [
      { id: 'canalGate', label: 'Canal/Gate' },
      { id: 'use', label: 'Use' },
      { id: 'status', label: 'Status' },
      { id: 'split', label: 'Split' },
      { id: 'taxLotNumber', label: 'Tax Lot' },
      { id: 'deliveredAcres', label: 'Delivered Acres' },
      { id: 'acresOwned', label: 'Acres Owned' },
      { id: 'legalDescription', label: 'Legal Description' },
      { id: 'deliveryName', label: 'Delivery Name' },
      { id: 'riverLease', label: 'River Lease' },
    ],
    fetchRecords: async (ctx, token) => {
      let accountNumber = ctx.accountNumber
      if (!accountNumber) {
        const patron = await authGet(`/api/admin/patrons/${ctx.parentId}`, token)
        accountNumber = patron.accountNumber
      }
      return authGet(`/api/admin/turnouts?accountNumber=${encodeURIComponent(accountNumber || '')}`, token)
    },
    getValue: (row, columnId) => {
      if (columnId === 'canalGate') return `${row.canal || ''} - ${row.gate || ''}`.trim()
      if (columnId === 'riverLease') return row.riverLease == null ? '' : row.riverLease ? 'Yes' : 'No'
      return row[columnId] ?? ''
    },
    getHref: (row) => (row.id ? `/admin/turnouts/${row.id}` : null),
  },
  'turnout-notes': {
    key: 'turnout-notes',
    title: 'Notes',
    columns: [
      { id: 'date', label: 'Date' },
      { id: 'createdBy', label: 'Created By' },
      { id: 'notes', label: 'Note' },
    ],
    fetchRecords: async (ctx, token) => {
      const turnout = await authGet(`/api/admin/turnouts/${ctx.parentId}`, token)
      return turnout.notes || []
    },
    getValue: (row, columnId) => {
      if (columnId === 'date') return formatDate(row.timeReceived)
      if (columnId === 'createdBy') return personName(row.creator)
      return row[columnId] ?? ''
    },
  },
  'transaction-items': {
    key: 'transaction-items',
    title: 'Transaction Items',
    columns: [
      { id: 'sourceRecno', label: 'Rec #' },
      { id: 'type', label: 'Type' },
      { id: 'sourceEc', label: 'Ec' },
      { id: 'patron', label: 'Patron' },
      { id: 'toAccount', label: 'To Account' },
      { id: 'toAccountsRaw', label: 'To Acct (raw)' },
      { id: 'parcelNumber', label: 'Parcel #' },
      { id: 'waterRightAcres', label: 'Water Right Acres' },
      { id: 'taxLot', label: 'Tax Lot' },
      { id: 'currentLegal', label: 'Current Legal' },
      { id: 'subdivision', label: 'Sub-division' },
      { id: 'transactionDate', label: 'Transaction Date' },
      { id: 'allocationDate', label: 'Allocation Date' },
      { id: 'legalDescription', label: 'Legal Description' },
      { id: 'oldAccountNumber', label: 'Old Account' },
      { id: 'oldLegalDescription', label: 'Old Legal' },
      { id: 'toLegal', label: 'To Legal' },
      { id: 'certificate', label: 'Cert' },
      { id: 'vdist', label: 'VDIST' },
      { id: 'salesNumber', label: 'Sales #' },
      { id: 'transferNumber', label: 'Transfer #' },
      { id: 'petitionNumber', label: 'Petition #' },
      { id: 'domesticWater', label: 'Domestic' },
      { id: 'transFlag', label: 'Trans Flag' },
      { id: 'priorDate', label: 'Prior Date' },
      { id: 'memo', label: 'Memo' },
    ],
    fetchRecords: async (ctx, token) => {
      const transaction = await authGet(`/api/admin/transactions/${ctx.parentId}`, token)
      return transaction.items || []
    },
    getValue: (row, columnId) => {
      if (columnId === 'patron') return personName(row.patron, row.accountNumber || '-')
      if (columnId === 'toAccount') return personName(row.toPatron, row.toAccountNumber || '-')
      if (columnId === 'transactionDate') return formatDay(row.transactionDate)
      if (columnId === 'allocationDate') return formatDay(row.allocationDate)
      if (columnId === 'domesticWater') return row.domesticWater == null ? '' : row.domesticWater ? 'Yes' : 'No'
      if (columnId === 'transFlag') return row.transFlag == null ? '' : row.transFlag ? 'Yes' : 'No'
      if (columnId === 'priorDate') return formatDay(row.priorDate)
      return row[columnId] ?? ''
    },
    getHref: (row) => (row.patron?.id ? `/admin/patrons/${row.patron.id}` : null),
  },
  'weir-book-items': {
    key: 'weir-book-items',
    title: 'Weir Book Items',
    columns: [
      { id: 'patron', label: 'Patron' },
      { id: 'split', label: 'Split' },
      { id: 'acres', label: 'Acres' },
      { id: 'privateAcres', label: 'Private Acres' },
      { id: 'deliveryName', label: 'Delivery Name' },
      { id: 'deliveryAddress', label: 'Delivery Address' },
      { id: 'deliveryPhone', label: 'Delivery Phone' },
      { id: 'description', label: 'Description' },
      { id: 'notes', label: 'Notes' },
    ],
    fetchRecords: async (ctx, token) => {
      const book = await authGet(`/api/admin/weir-books/${ctx.parentId}`, token)
      return book.items || []
    },
    getValue: (row, columnId) => {
      if (columnId === 'patron') return personName(row.patron, row.accountNumber || '-')
      return row[columnId] ?? ''
    },
    getHref: (row) => (row.patron?.id ? `/admin/patrons/${row.patron.id}` : null),
  },
  'scheduler-notes': {
    key: 'scheduler-notes',
    title: 'Notes',
    columns: [
      { id: 'date', label: 'Date' },
      { id: 'createdBy', label: 'Created By' },
      { id: 'notes', label: 'Note' },
    ],
    fetchRecords: async (ctx, token) => {
      const item = await authGet(`/api/admin/schedulers/${ctx.parentId}`, token)
      return item.notes || []
    },
    getValue: (row, columnId) => {
      if (columnId === 'date') return formatDate(row.timeReceived)
      if (columnId === 'createdBy') return personName(row.creator)
      return row[columnId] ?? ''
    },
  },
  'scheduler-documents': {
    key: 'scheduler-documents',
    title: 'Documents',
    columns: [
      { id: 'fileName', label: 'File Name' },
      { id: 'documentType', label: 'Doc Type' },
      { id: 'description', label: 'Description' },
      { id: 'uploadedBy', label: 'Uploaded By' },
      { id: 'date', label: 'Date' },
    ],
    fetchRecords: async (ctx, token) => {
      const item = await authGet(`/api/admin/schedulers/${ctx.parentId}`, token)
      return item.documents || []
    },
    getValue: (row, columnId) => {
      if (columnId === 'date') return formatDate(row.createdAt)
      return row[columnId] ?? ''
    },
    getHref: (row) => row.s3Url || null,
    openInNew: true,
  },
  'ticket-notes': {
    key: 'ticket-notes',
    title: 'Notes',
    columns: [
      { id: 'date', label: 'Date' },
      { id: 'createdBy', label: 'Created By' },
      { id: 'notes', label: 'Note' },
    ],
    fetchRecords: async (ctx, token) => {
      const ticket = await authGet(`/api/admin/tickets/${ctx.parentId}`, token)
      return ticket.notes || []
    },
    getValue: (row, columnId) => {
      if (columnId === 'date') return formatDate(row.timeReceived)
      if (columnId === 'createdBy') return personName(row.creator)
      return row[columnId] ?? ''
    },
  },
  'feature-users': {
    key: 'feature-users',
    title: 'Assigned Users',
    columns: [
      { id: 'name', label: 'Name' },
      { id: 'email', label: 'Email' },
      { id: 'role', label: 'Role' },
      { id: 'status', label: 'Status' },
    ],
    fetchRecords: async (ctx, token) => {
      const feature = await authGet(`/api/admin/features/${ctx.parentId}`, token)
      return feature.users || []
    },
    getValue: (row, columnId) => {
      if (columnId === 'name') return `${row.firstName || ''} ${row.lastName || ''}`.trim()
      if (columnId === 'status') return row.isActive ? 'Active' : 'Inactive'
      return row[columnId] ?? ''
    },
    getHref: (row) => (row.id ? `/admin/users/${row.id}` : null),
  },
  'rate-items': {
    key: 'rate-items',
    title: 'Rate Items',
    columns: [
      { id: 'rateCode', label: 'Rate Code' },
      { id: 'rateType', label: 'Rate Type' },
      { id: 'chargeType', label: 'Charge Type' },
      { id: 'assessment', label: 'Assessment' },
    ],
    fetchRecords: async (ctx, token) => {
      const rate = await authGet(`/api/admin/rates/${ctx.parentId}`, token)
      return rate.items || []
    },
    getValue: (row, columnId) => {
      if (columnId === 'rateType') return row.rateType?.name || ''
      if (columnId === 'chargeType') return CHARGE_TYPE_LABELS[row.chargeType] || row.chargeType || ''
      if (columnId === 'assessment') return row.assessment ?? ''
      return row[columnId] ?? ''
    },
  },
  'assessment-lines': {
    key: 'assessment-lines',
    title: 'Line Items',
    columns: [
      { id: 'rateCode', label: 'Rate Code' },
      { id: 'description', label: 'Description' },
      { id: 'chargeType', label: 'Type' },
      { id: 'quantity', label: 'Qty' },
      { id: 'unitPrice', label: 'Unit Price' },
      { id: 'lineTotal', label: 'Total' },
    ],
    fetchRecords: async (ctx, token) => {
      const assessment = await authGet(`/api/admin/invoices/${ctx.parentId}`, token)
      return assessment.lineItems || []
    },
    getValue: (row, columnId) => {
      if (columnId === 'chargeType') return CHARGE_TYPE_LABELS[row.chargeType] || row.chargeType || ''
      return row[columnId] ?? ''
    },
  },
}

export function getRelatedList(listKey: string) {
  return RELATED_LISTS[listKey] || null
}
