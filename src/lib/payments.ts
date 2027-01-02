import crypto from "crypto";
import { buildOrderPath, isAllowedMidtransRedirectUrl } from "./security";

export interface PaymentCreateInput {
  invoiceNumber: string;
  accessToken?: string;
  amountIdr: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  items: Array<{
    id: string;
    name: string;
    price: number;
    quantity: number;
  }>;
  baseUrl: string;
  mode: "mock" | "production";
}

export interface PaymentCreateResult {
  provider: "mock" | "midtrans" | "xendit";
  token: string;
  redirectUrl: string;
  raw?: unknown;
}

export function isMidtransConfigured(): boolean {
  return Boolean(process.env.MIDTRANS_SERVER_KEY && process.env.MIDTRANS_SERVER_KEY.trim().length > 5);
}

/**
 * Create payment transaction via configured adapter (mock sandbox or Midtrans Snap).
 * Xendit can be plugged in here by checking process.env.PAYMENT_PROVIDER === "xendit".
 */
export async function createPaymentTransaction(
  input: PaymentCreateInput
): Promise<PaymentCreateResult> {
  // Fail-closed: NEVER silently downgrade to mock when production mode is active
  if (input.amountIdr > 0 && input.mode === "production" && !isMidtransConfigured()) {
    throw new Error(
      "Gateway pembayaran produksi belum dikonfigurasi. Mohon hubungi administrator."
    );
  }

  const orderPath = buildOrderPath(input.invoiceNumber, input.accessToken);
  const effectiveMode: "mock" | "production" =
    input.mode === "production" && process.env.PAYMENT_MODE !== "mock"
      ? "production"
      : "mock";

  // Custom quote orders (total Rp 0) stay on direct order confirmation without charging Snap
  if (input.amountIdr <= 0 || effectiveMode === "mock") {
    const token = `MOCK-${crypto.randomBytes(8).toString("hex").toUpperCase()}`;
    return {
      provider: "mock",
      token,
      redirectUrl: `${input.baseUrl}${orderPath}`,
      raw: {
        mode: input.amountIdr <= 0 ? "custom_quote" : "mock_sandbox",
        simulated: true,
      },
    };
  }

  // Midtrans Snap REST API Adapter
  const serverKey = process.env.MIDTRANS_SERVER_KEY!;
  const isProd = process.env.MIDTRANS_IS_PRODUCTION === "true";
  const snapEndpoint = isProd
    ? "https://app.midtrans.com/snap/v1/transactions"
    : "https://app.sandbox.midtrans.com/snap/v1/transactions";

  const authHeader = `Basic ${Buffer.from(`${serverKey}:`).toString("base64")}`;

  const payload = {
    transaction_details: {
      order_id: input.invoiceNumber,
      gross_amount: input.amountIdr,
    },
    customer_details: {
      first_name: input.customerName,
      email: input.customerEmail,
      phone: input.customerPhone,
    },
    item_details: input.items.map((item) => ({
      id: item.id.slice(0, 50),
      price: item.price,
      quantity: item.quantity,
      name: item.name.slice(0, 50),
    })),
    callbacks: {
      finish: `${input.baseUrl}${orderPath}`,
    },
  };

  const res = await fetch(snapEndpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: authHeader,
    },
    body: JSON.stringify(payload),
  });

  const data = (await res.json()) as { token?: string; redirect_url?: string; error_messages?: string[] };

  if (!res.ok || !data.token || !data.redirect_url || !isAllowedMidtransRedirectUrl(data.redirect_url)) {
    throw new Error(
      `Midtrans Snap error (${res.status}): ${data.error_messages?.join(", ") || "Respons gateway tidak valid"}`
    );
  }

  return {
    provider: "midtrans",
    token: data.token,
    redirectUrl: data.redirect_url,
    raw: data,
  };
}

/**
 * Verify Midtrans webhook SHA-512 signature:
 * SHA512(order_id + status_code + gross_amount + server_key)
 */
export function verifyMidtransSignature(params: {
  orderId: string;
  statusCode: string;
  grossAmount: string;
  signatureKey: string;
}): boolean {
  const serverKey = process.env.MIDTRANS_SERVER_KEY;
  if (!serverKey) return false;
  const expected = crypto
    .createHash("sha512")
    .update(`${params.orderId}${params.statusCode}${params.grossAmount}${serverKey}`)
    .digest("hex");

  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(params.signatureKey, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Map Midtrans transaction_status + fraud_status to internal Order status.
 */
export function mapMidtransStatus(
  transactionStatus: string,
  fraudStatus?: string
): "PENDING" | "PAID" | "EXPIRED" | "FAILED" {
  switch (transactionStatus) {
    case "capture":
      return fraudStatus === "challenge" ? "PENDING" : "PAID";
    case "settlement":
      return "PAID";
    case "pending":
      return "PENDING";
    case "expire":
      return "EXPIRED";
    case "deny":
    case "cancel":
    case "failure":
      return "FAILED";
    default:
      return "PENDING";
  }
}
