import 'server-only';
import { auth as driveAuth, drive as makeDrive } from '@googleapis/drive';
import { auth as sheetsAuth, sheets as makeSheets } from '@googleapis/sheets';
import { config } from './config';
import { skuFor } from './slug';
import { columnLetter, parseSheet, parseStock, type ParsedSheet } from './sheet';
import type { DriveImage } from './types';

function credentials(): Record<string, unknown> {
  const raw = (process.env.GOOGLE_SERVICE_ACCOUNT_JSON ?? '').trim();
  if (!raw) throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON is not set');

  let text: string;
  if (raw.startsWith('{')) {
    // Raw JSON
    text = raw;
  } else if (raw.endsWith('.json')) {
    // File path - read the file
    const fs = require('fs');
    const path = require('path');
    const filePath = path.resolve(raw);
    if (!fs.existsSync(filePath)) {
      throw new Error(`GOOGLE_SERVICE_ACCOUNT_JSON file not found: ${filePath}`);
    }
    text = fs.readFileSync(filePath, 'utf8');
  } else {
    // Base64 encoded
    text = Buffer.from(raw, 'base64').toString('utf8');
  }

  try {
    return JSON.parse(text);
  } catch {
    throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON is not valid JSON (paste the whole key file, its base64, or a path to the .json file).');
  }
}

let driveClient: ReturnType<typeof makeDrive> | undefined;
let sheetsClient: ReturnType<typeof makeSheets> | undefined;

function drive() {
  driveClient ??= makeDrive({
    version: 'v3',
    auth: new driveAuth.GoogleAuth({
      credentials: credentials(),
      scopes: ['https://www.googleapis.com/auth/drive.readonly'],
    }),
  });
  return driveClient;
}

function sheets() {
  sheetsClient ??= makeSheets({
    version: 'v4',
    auth: new sheetsAuth.GoogleAuth({
      credentials: credentials(),
      scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    }),
  });
  return sheetsClient;
}

/** All image files in the images folder. The file name (minus extension) is the product name. */
export async function listDriveImages(): Promise<DriveImage[]> {
  const folderId = process.env.GOOGLE_DRIVE_IMAGES_FOLDER_ID!;
  const out: DriveImage[] = [];
  let pageToken: string | undefined;

  do {
    const res = await drive().files.list({
      q: `'${folderId}' in parents and trashed = false and mimeType contains 'image/'`,
      fields: 'nextPageToken, files(id, name, modifiedTime, createdTime, imageMediaMetadata(width, height, rotation))',
      pageSize: 200,
      pageToken,
      supportsAllDrives: true,
      includeItemsFromAllDrives: true,
    });
    for (const f of res.data.files ?? []) {
      if (!f.id || !f.name) continue;
      const meta = f.imageMediaMetadata;
      const turned = meta?.rotation === 1 || meta?.rotation === 3;
      const w = meta?.width ?? 0;
      const h = meta?.height ?? 0;
      out.push({
        id: f.id,
        name: f.name,
        modifiedTime: f.modifiedTime ?? '',
        createdTime: f.createdTime ?? '',
        width: turned ? h : w,
        height: turned ? w : h,
      });
    }
    pageToken = res.data.nextPageToken ?? undefined;
  } while (pageToken);

  return out;
}

export async function downloadDriveImage(fileId: string): Promise<Buffer> {
  const res = await drive().files.get(
    { fileId, alt: 'media', supportsAllDrives: true },
    { responseType: 'arraybuffer' },
  );
  return Buffer.from(res.data as ArrayBuffer);
}

async function tabName(): Promise<string> {
  if (process.env.GOOGLE_SHEET_TAB) return process.env.GOOGLE_SHEET_TAB;
  const meta = await sheets().spreadsheets.get({
    spreadsheetId: process.env.GOOGLE_SHEET_ID!,
    fields: 'sheets.properties.title',
  });
  const title = meta.data.sheets?.[0]?.properties?.title;
  if (!title) throw new Error('The products sheet has no tabs.');
  return title;
}

export async function readProductSheet(): Promise<ParsedSheet> {
  const tab = await tabName();
  const res = await sheets().spreadsheets.values.get({
    spreadsheetId: process.env.GOOGLE_SHEET_ID!,
    range: `'${tab}'!A:Z`,
    valueRenderOption: 'FORMATTED_VALUE',
  });
  return parseSheet((res.data.values ?? []) as string[][]);
}

/**
 * Lowers the Stock cell for an option after a paid order. Does nothing for
 * unlimited (blank) stock. Requires the service account to have Editor access.
 */
export async function decrementStock(sku: string, quantity: number): Promise<'updated' | 'unlimited' | 'not-found'> {
  const parsed = await readProductSheet();
  if (parsed.stockColumn === null) return 'unlimited';

  const row = parsed.rows.find((r) => {
    const v = r.values;
    return skuFor(v.product ?? '', v.medium || 'Standard', v.size || 'One size') === sku;
  });
  if (!row) return 'not-found';

  const current = parseStock(row.values.stock);
  if (current === null) return 'unlimited';

  const tab = await tabName();
  await sheets().spreadsheets.values.update({
    spreadsheetId: process.env.GOOGLE_SHEET_ID!,
    range: `'${tab}'!${columnLetter(parsed.stockColumn)}${row.rowNumber}`,
    valueInputOption: 'RAW',
    requestBody: { values: [[Math.max(0, current - quantity)]] },
  });
  return 'updated';
}

// ---------- Custom requests ----------

const REQUEST_HEADERS = [
  'Received',
  'Name',
  'Email',
  'Phone',
  'Request type',
  'Preferred size',
  'Budget',
  'Needed by',
  'Description',
  'Reference image',
  'Status',
];

let writerClient: ReturnType<typeof makeDrive> | undefined;
let requestsTabReady = false;

function driveWriter() {
  // Full Drive scope is only needed to save uploaded reference images.
  writerClient ??= makeDrive({
    version: 'v3',
    auth: new driveAuth.GoogleAuth({
      credentials: credentials(),
      scopes: ['https://www.googleapis.com/auth/drive'],
    }),
  });
  return writerClient;
}

/**
 * Saves a customer's reference image into GOOGLE_DRIVE_REQUESTS_FOLDER_ID and returns its link.
 * Note: service accounts have no storage of their own, so this folder must live in a Shared Drive.
 * Returns null when no folder is configured.
 */
export async function uploadRequestImage(fileName: string, data: Buffer): Promise<string | null> {
  const folderId = process.env.GOOGLE_DRIVE_REQUESTS_FOLDER_ID;
  if (!folderId) return null;
  const { Readable } = await import('node:stream');
  const res = await driveWriter().files.create({
    requestBody: { name: fileName, parents: [folderId] },
    media: { mimeType: 'image/jpeg', body: Readable.from(data) },
    fields: 'id, webViewLink',
    supportsAllDrives: true,
  });
  return res.data.webViewLink ?? null;
}

async function ensureRequestsTab(tab: string) {
  if (requestsTabReady) return;
  const spreadsheetId = process.env.GOOGLE_SHEET_ID!;
  const meta = await sheets().spreadsheets.get({ spreadsheetId, fields: 'sheets.properties.title' });
  const exists = (meta.data.sheets ?? []).some((s) => s.properties?.title === tab);
  if (!exists) {
    await sheets().spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: { requests: [{ addSheet: { properties: { title: tab } } }] },
    });
    await sheets().spreadsheets.values.update({
      spreadsheetId,
      range: `'${tab}'!A1`,
      valueInputOption: 'RAW',
      requestBody: { values: [REQUEST_HEADERS] },
    });
  }
  requestsTabReady = true;
}

/** Adds one row to the Requests tab (created on first use). RAW so customer text can never run as a formula. */
export async function appendRequestRow(cells: string[]) {
  const tab = process.env.GOOGLE_REQUESTS_TAB || 'Requests';
  await ensureRequestsTab(tab);
  await sheets().spreadsheets.values.append({
    spreadsheetId: process.env.GOOGLE_SHEET_ID!,
    range: `'${tab}'!A:K`,
    valueInputOption: 'RAW',
    insertDataOption: 'INSERT_ROWS',
    requestBody: { values: [cells] },
  });
}

export const googleConfigured = !config.mock;
