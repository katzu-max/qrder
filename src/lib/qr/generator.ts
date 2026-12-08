import QRCode from "qrcode";
import { getDb } from "@/lib/db";
import { getNetworkInfo } from "@/lib/network";

export interface TableQrCardData {
  tableId: string;
  tableNumber: string;
  restaurantId: string;
  restaurantName: string;
  qrToken: string;
  targetUrl: string;
  qrSvg: string;
  qrDataUrl: string;
  isActive: boolean;
}

/**
 * Generate a high-resolution SVG string for a given text or URL
 */
export async function generateQrCodeSvg(text: string): Promise<string> {
  return QRCode.toString(text, {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 2,
    color: {
      dark: "#250107", // Deep QRDER maroon for branding
      light: "#ffffff",
    },
  });
}

/**
 * Generate a PNG Data URL (base64) for client rendering or image saving
 */
export async function generateQrCodeDataUrl(text: string): Promise<string> {
  return QRCode.toDataURL(text, {
    errorCorrectionLevel: "M",
    margin: 2,
    width: 360,
    color: {
      dark: "#250107",
      light: "#ffffff",
    },
  });
}

/**
 * Generate an ASCII QR code for terminal display
 */
export async function generateQrCodeTerminal(text: string): Promise<string> {
  return QRCode.toString(text, {
    type: "terminal",
    small: true,
  });
}

/**
 * Query active restaurant tables and generate printable QR card data for each
 */
export async function getAllTableQrCards(
  restaurantId: string = "demo-cafe",
  overrideBaseUrl?: string
): Promise<TableQrCardData[]> {
  const db = getDb();
  const network = getNetworkInfo();
  const baseUrl = overrideBaseUrl || network.baseUrl;

  const restaurant = db.prepare("SELECT id, name FROM restaurants WHERE id = ?").get(restaurantId) as
    | { id: string; name: string }
    | undefined;

  const restaurantName = restaurant ? restaurant.name : "Technopreneurship Demo";

  const tables = db.prepare(`
    SELECT id, restaurant_id, table_number, qr_code_token, is_active
    FROM restaurant_tables
    WHERE restaurant_id = ?
    ORDER BY CAST(table_number AS INTEGER) ASC
  `).all(restaurantId) as Array<{
    id: string;
    restaurant_id: string;
    table_number: string;
    qr_code_token: string;
    is_active: number;
  }>;

  const cards: TableQrCardData[] = [];

  for (const t of tables) {
    // Canonical QR code destination: /scan/<qrToken>
    const targetUrl = `${baseUrl}/scan/${encodeURIComponent(t.qr_code_token)}`;
    const [qrSvg, qrDataUrl] = await Promise.all([
      generateQrCodeSvg(targetUrl),
      generateQrCodeDataUrl(targetUrl),
    ]);

    cards.push({
      tableId: t.id,
      tableNumber: t.table_number,
      restaurantId: t.restaurant_id,
      restaurantName,
      qrToken: t.qr_code_token,
      targetUrl,
      qrSvg,
      qrDataUrl,
      isActive: Boolean(t.is_active),
    });
  }

  return cards;
}

/**
 * Look up table by QR code token in SQLite
 */
export function lookupTableByToken(token: string): {
  id: string;
  restaurantId: string;
  tableNumber: string;
  qrCodeToken: string;
  isActive: boolean;
} | null {
  if (!token || typeof token !== "string") return null;

  const db = getDb();
  const row = db.prepare(`
    SELECT id, restaurant_id, table_number, qr_code_token, is_active
    FROM restaurant_tables
    WHERE qr_code_token = ?
  `).get(token.trim()) as
    | {
        id: string;
        restaurant_id: string;
        table_number: string;
        qr_code_token: string;
        is_active: number;
      }
    | undefined;

  if (!row) return null;

  return {
    id: row.id,
    restaurantId: row.restaurant_id,
    tableNumber: row.table_number,
    qrCodeToken: row.qr_code_token,
    isActive: Boolean(row.is_active),
  };
}
