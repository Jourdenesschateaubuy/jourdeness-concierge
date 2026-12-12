import {
  dbQuery,
  withDbClient,
} from "./db";
import { validateAndPriceOrder } from "./order-pricing";

export type OrderItemInput = {
  itemType?: "product" | "bundle";

  productId?: number;
  bundleOfferId?: number;

  name: string;
  quantity: number;
  unitPrice: number;

  detail?: Record<string, unknown>;
};

export type CreateOrderInput = {
  orderNumber: string;

  orderTime?: string;

  customerName: string;

  lineId?: string;
  lineUserId?: string;
  lineDisplayName?: string;

  phone: string;

  deliveryMethod: string;
  address: string;
  note?: string;

  totalAmount?: number;

  status?: string;

  items: OrderItemInput[];
};

export async function createOrder(
  input: CreateOrderInput
) {
  return withDbClient(async (client) => {
    await client.query("BEGIN");

    try {
      const { items, totalAmount } = await validateAndPriceOrder(
        client, input.items, input.totalAmount
      );

      const orderResult =
        await client.query(
          `
            INSERT INTO orders (
              order_number,
              order_time,
              customer_name,
              line_id,
              line_user_id,
              line_display_name,
              phone,
              delivery_method,
              address,
              note,
              total_amount,
              status
            )
            VALUES (
              $1,
              COALESCE($2::timestamptz, NOW()),
              $3,
              $4,
              $5,
              $6,
              $7,
              $8,
              $9,
              $10,
              $11,
              $12
            )
            RETURNING *
          `,
          [
            input.orderNumber,
            input.orderTime ?? null,
            input.customerName,
            input.lineId ?? "",
            input.lineUserId ?? "",
            input.lineDisplayName ?? "",
            input.phone,
            input.deliveryMethod,
            input.address,
            input.note ?? "",
            totalAmount,
            input.status ?? "待確認",
          ]
        );

      const order = orderResult.rows[0];

      for (const item of items) {
        await client.query(
          `
            INSERT INTO order_items (
              order_id,
              item_type,
              product_id,
              bundle_offer_id,
              name,
              quantity,
              unit_price,
              detail
            )
            VALUES (
              $1,$2,$3,$4,$5,$6,$7,$8
            )
          `,
          [
            order.id,
            item.itemType ?? "product",
            item.productId ?? null,
            item.bundleOfferId ?? null,
            item.name,
            item.quantity,
            item.unitPrice,
            item.detail ?? {},
          ]
        );
      }

      await client.query("COMMIT");

      return { ...order, items };
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  });
}

export async function listOrders() {
  const result =
    await dbQuery(
      `
        SELECT *
        FROM orders
        ORDER BY created_at DESC
      `
    );

  return result.rows;
}

export async function getOrderNotificationSnapshot(
  afterId = 0
) {
  const safeAfterId =
    Number.isInteger(afterId) &&
    afterId >= 0
      ? afterId
      : 0;

  const [summaryResult, ordersResult] =
    await Promise.all([
      dbQuery<{
        latest_id: string | number | null;
        new_count: string | number | null;
      }>(
        `
          SELECT
            COALESCE(MAX(id), 0) AS latest_id,
            COUNT(*) FILTER (
              WHERE id > $1
            ) AS new_count
          FROM orders
        `,
        [safeAfterId]
      ),

      dbQuery<{
        id: string | number;
        order_number: string;
        customer_name: string;
        total_amount: string | number | null;
        order_time: string | Date | null;
      }>(
        `
          SELECT
            id,
            order_number,
            customer_name,
            total_amount,
            order_time
          FROM orders
          WHERE id > $1
          ORDER BY id DESC
          LIMIT 5
        `,
        [safeAfterId]
      ),
    ]);

  const row =
    summaryResult.rows[0];

  return {
    latestId:
      Number(row?.latest_id ?? 0) || 0,

    newCount:
      Number(row?.new_count ?? 0) || 0,

    orders:
      ordersResult.rows.map((order) => ({
        id:
          Number(order.id) || 0,

        orderNumber:
          String(order.order_number ?? ""),

        customerName:
          String(order.customer_name ?? ""),

        totalAmount:
          Number(order.total_amount ?? 0) || 0,

        orderTime:
          order.order_time
            ? new Date(order.order_time).toISOString()
            : "",
      })),
  };
}

export async function listOrdersWithItems() {
  const result =
    await dbQuery(
      `
        SELECT
          orders.*,

          COALESCE(
            json_agg(
              json_build_object(
                'item_type', order_items.item_type,
                'product_id', order_items.product_id,
                'bundle_offer_id', order_items.bundle_offer_id,
                'name', order_items.name,
                'quantity', order_items.quantity,
                'unit_price', order_items.unit_price,
                'detail', order_items.detail
              )
              ORDER BY order_items.id
            )
            FILTER (
              WHERE order_items.id IS NOT NULL
            ),
            '[]'::json
          ) AS items

        FROM orders

        LEFT JOIN order_items
          ON orders.id = order_items.order_id

        GROUP BY orders.id

        ORDER BY orders.created_at DESC
      `
    );

  return result.rows;
}

export async function updateOrderStatus(
  orderNumber: string,
  status: string
) {
  const result =
    await dbQuery(
      `
        UPDATE orders

        SET
          status = $1,
          updated_at = NOW()

        WHERE order_number = $2

        RETURNING *
      `,
      [
        status,
        orderNumber,
      ]
    );

  return result.rows[0] ?? null;
}

export async function deleteOrder(
  id: number
) {
  await dbQuery(
    `
      DELETE FROM orders
      WHERE id = $1
    `,
    [id]
  );
}
