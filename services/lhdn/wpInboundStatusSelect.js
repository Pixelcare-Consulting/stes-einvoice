'use strict';

/**
 * Prisma `select` for WP_INBOUND_STATUS that excludes `created_at` and `updated_at`.
 *
 * Some SQL Server databases have the literal string "getdate()" stored in those
 * columns (or a bad default). Prisma then throws P2023 when deserializing DateTime.
 *
 * Use this on findMany / findFirst / findUnique when you need full document fields.
 * For counts, Prisma does not read row values and does not need this.
 *
 * DBA fix (recommended): correct bad rows and use DEFAULT (getdate()) not the text "getdate()".
 */

const WP_INBOUND_STATUS_OMIT_AUDIT_COLUMNS = Object.freeze({
    uuid: true,
    submissionUid: true,
    longId: true,
    internalId: true,
    typeName: true,
    typeVersionName: true,
    issuerTin: true,
    issuerName: true,
    receiverId: true,
    receiverName: true,
    dateTimeReceived: true,
    dateTimeValidated: true,
    status: true,
    documentStatusReason: true,
    cancelDateTime: true,
    rejectRequestDateTime: true,
    createdByUserId: true,
    dateTimeIssued: true,
    totalSales: true,
    totalExcludingTax: true,
    totalDiscount: true,
    totalNetAmount: true,
    totalPayableAmount: true,
    last_sync_date: true,
    sync_status: true,
    documentDetails: true,
    validationResults: true,
    document: true,
    documentCurrency: true,
});

module.exports = { WP_INBOUND_STATUS_OMIT_AUDIT_COLUMNS };
