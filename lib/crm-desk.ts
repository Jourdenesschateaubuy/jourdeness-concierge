import { dbQuery } from "./db";
export class Invalid extends Error {}
function check(ok: unknown, msg = "資料格式錯誤"): asserts ok {
  if (!ok) throw new Invalid(msg);
}
function obj(x: unknown) {
  check(x && typeof x === "object" && !Array.isArray(x));
  return x as Record<string, unknown>;
}
function str(x: unknown, n = 100, required = false) {
  check(
    typeof x === "string" && !x.includes("\0") && x.trim().length <= n,
    "欄位格式或長度不符",
  );
  const v = x.trim();
  check(!required || v, "請填寫必填欄位");
  return v;
}
function num(x: unknown, min = 1, max = Number.MAX_SAFE_INTEGER) {
  check(
    typeof x === "number" && Number.isSafeInteger(x) && x >= min && x <= max,
    "數字超出允許範圍",
  );
  return x;
}
function bool(x: unknown) {
  check(typeof x === "boolean");
  return x;
}
const taipei = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Taipei" }).format(
    new Date(),
  );
function date(x: unknown, optional = false) {
  if (optional && x === "") return "";
  const d = str(x, 10, true);
  check(
    /^\d{4}-\d\d-\d\d$/.test(d) &&
      d >= "1900-01-01" &&
      d <= "9990-12-31" &&
      Number.isFinite(Date.parse(d)) &&
      new Date(d).toISOString().startsWith(d),
    "請確認日期",
  );
  return d;
}
function item(x: unknown, purchase: string) {
  const a = obj(x),
    days = num(a.days, 0, 3650),
    lead = num(a.lead, 0, 3650);
  const start = date(a.start, true),
    when = date(a.when, true);
  check(!start || start >= purchase, "使用日期不能早於購買日");
  check(
    !days ||
      (when
        ? when >= purchase
        : Date.parse(start || purchase) + (days - lead) * 86400000 >=
          Date.parse(purchase)),
    "提醒不能早於購買日",
  );
  return {
    name: str(a.name, 120, true),
    qty: num(a.qty, 1, 99999),
    unit: str(a.unit, 12),
    price: num(a.price, 0, 99999999),
    days,
    lead,
    start,
    when: days ? when : "",
    done: bool(a.done),
    fav: bool(a.fav),
  };
}
export async function deskRead(id: number) {
  num(id, 0);
  const sql = `
SELECT c.id::text AS id, c.customer_name AS name,c.line_display_name AS line,c.phone,
 to_char(c.last_seen_at AT TIME ZONE 'Asia/Taipei','YYYY/MM/DD HH24:MI') AS seen,
 CASE WHEN $1::bigint=0 THEN c.crm_profile - 'age' - 'job' - 'group' ELSE c.crm_profile END AS profile,c.crm_archived_at IS NOT NULL AS trash,c.crm_revision AS rev,
 CASE WHEN $1::bigint<>0 THEN c.line_id END AS "lineId", CASE WHEN $1::bigint<>0 THEN c.note END AS memo,
 COALESCE((SELECT jsonb_agg(jsonb_build_object('id',p.id::text,'date',to_char(p.purchase_time AT TIME ZONE 'Asia/Taipei','YYYY-MM-DD'),
 'channel',coalesce(p.crm_channel,p.purchase_channel),'manual',p.crm_channel IS NOT NULL,
 'memo',CASE WHEN $1::bigint<>0 THEN p.note END,'amount',p.total_amount,
 'items',COALESCE((SELECT jsonb_agg(coalesce(i.crm_details,'{}'::jsonb)||jsonb_build_object('name',i.name,'qty',i.quantity) ORDER BY i.id)
 FROM customer_purchase_items i WHERE i.purchase_id=p.id),'[]'::jsonb)) ORDER BY p.purchase_time DESC,p.id DESC)
 FROM customer_purchases p WHERE p.customer_id=c.id AND p.crm_removed_at IS NULL),'[]') AS sales,
 CASE WHEN $1::bigint<>0 THEN (SELECT jsonb_agg(jsonb_build_object('id',j.id::text,'date',to_char(j.entry_date,'YYYY-MM-DD'),'type',j.channel,'body',j.content) ORDER BY j.entry_date DESC,j.id DESC) FROM crm_journal j WHERE j.customer_id=c.id AND j.removed_at IS NULL) END AS notes,
 (SELECT jsonb_agg(t.tag_name) FROM customer_tags t WHERE t.customer_id=c.id) AS existing
 FROM customers c WHERE ($1::bigint=0 OR c.id=$1) ORDER BY c.last_seen_at DESC,c.id DESC`;
  const people = (await dbQuery(sql, [id])).rows;
  const fav = id
    ? (
        await dbQuery(
          "SELECT id::text AS id,name,qty,unit,price,days,lead_days AS lead FROM crm_presets ORDER BY id DESC",
        )
      ).rows
    : [];
  return { people, fav, today: taipei() };
}
export async function deskWrite(raw: unknown) {
  const a = obj(raw),
    op = str(a.op),
    d = obj(a.data);
  if (op === "removePreset") {
    return (
      await dbQuery("DELETE FROM crm_presets WHERE id=$1 RETURNING id", [
        num(d.id),
      ])
    ).rows[0];
  }
  const create = op === "create";
  const id = create ? 0 : num(a.id),
    rev = create ? 0 : num(a.rev, 0);
  const run = async (sql: string, args: unknown[]) =>
    (await dbQuery(sql, args)).rows[0];
  const guard = "id=$1 AND crm_revision=$2 AND crm_archived_at IS NULL";
  const tick = "crm_revision=crm_revision+1,updated_at=now()";
  if (create || op === "profile") {
    const info = {
      area: str(d.area),
      origin: str(d.origin),
      group: str(d.group),
      age: str(d.age),
      job: str(d.job),
      level: str(d.level),
      tags: str(d.tags, 800),
      stop: bool(d.stop),
    };
    const values = [
      str(d.name, 120, create),
      str(d.line, 120),
      str(d.lineId),
      str(d.phone, 50),
      str(d.memo, 4000),
      JSON.stringify(info),
    ];
    check(values.slice(0, 4).some(Boolean), "請保留姓名或一種聯絡方式");
    if (create)
      return run(
        "INSERT INTO customers(customer_name,line_display_name,line_id,phone,note,crm_profile) VALUES($1,$2,$3,$4,$5,$6::jsonb) RETURNING id",
        values,
      );
    return run(
      `UPDATE customers SET customer_name=$3,line_display_name=$4,line_id=$5,phone=$6,note=$7,crm_profile=$8::jsonb,${tick} WHERE ${guard} RETURNING id`,
      [id, rev, ...values],
    );
  }
  if (op === "archive" || op === "restore")
    return run(
      `UPDATE customers SET crm_archived_at=${op === "archive" ? "now()" : "NULL"},${tick} WHERE id=$1 AND crm_revision=$2 AND crm_archived_at IS ${op === "archive" ? "" : "NOT "}NULL RETURNING id`,
      [id, rev],
    );
  // Every child edit acquires the same customer revision in one atomic statement.
  const lock = (extra = "") =>
    `WITH owner AS (UPDATE customers SET ${tick} WHERE ${guard} ${extra} RETURNING id)`;
  const jid = d.id === undefined ? 0 : num(d.id);
  if (op === "note" || op === "removeNote") {
    const target = "customer_id=$1 AND id=$3 AND removed_at IS NULL";
    const update =
      lock("AND EXISTS(SELECT 1 FROM crm_journal WHERE " + target + ")") +
      " UPDATE crm_journal SET ";
    if (op === "removeNote")
      return run(
        update +
          "removed_at=now() WHERE " +
          target +
          " AND EXISTS(SELECT 1 FROM owner) RETURNING customer_id AS id",
        [id, rev, jid],
      );
    const values = [date(d.date), str(d.type), str(d.body, 4000, true)];
    return jid
      ? run(
          update +
            "entry_date=$4,channel=$5,content=$6 WHERE " +
            target +
            " AND EXISTS(SELECT 1 FROM owner) RETURNING customer_id AS id",
          [id, rev, jid, ...values],
        )
      : run(
          lock() +
            " INSERT INTO crm_journal(customer_id,entry_date,channel,content) SELECT id,$3::date,$4,$5 FROM owner RETURNING customer_id AS id",
          [id, rev, ...values],
        );
  }
  check(op === "sale" || op === "removeSale");
  const target =
    "customer_id=$1 AND id=$3 AND crm_channel IS NOT NULL AND crm_removed_at IS NULL";
  const edit = lock(
    "AND EXISTS(SELECT 1 FROM customer_purchases WHERE " + target + ")",
  );
  if (op === "removeSale")
    return run(
      edit +
        " UPDATE customer_purchases SET crm_removed_at=now() WHERE " +
        target +
        " AND EXISTS(SELECT 1 FROM owner) RETURNING customer_id AS id",
      [id, rev, jid],
    );
  const day = date(d.date);
  check(day <= taipei(), "請選今天或過去的日期");
  check(
    Array.isArray(d.items) && d.items.length > 0 && d.items.length <= 100,
    "每次請輸入 1 至 100 項商品",
  );
  const items = d.items.map((x) => item(x, day));
  const total = num(
    items.reduce((a, i) => a + i.price, 0),
    0,
    2147483647,
  );
  const channel = str(d.channel, 80, true);
  const args = [
    id,
    rev,
    jid,
    day,
    channel,
    channel === "LINE" ? "line" : channel === "城堡門市" ? "castle" : "other",
    total,
    str(d.memo, 2000),
    JSON.stringify(items),
  ];
  const time = "($4::date + time '12:00') AT TIME ZONE 'Asia/Taipei'";
  const head = jid
    ? edit +
      `, sale AS (UPDATE customer_purchases SET purchase_time=${time},crm_channel=$5,purchase_channel=$6,total_amount=$7,note=$8,updated_at=now() WHERE ${target} AND EXISTS(SELECT 1 FROM owner) RETURNING id,customer_id),
 removed AS (DELETE FROM customer_purchase_items WHERE purchase_id IN (SELECT id FROM sale))`
    : lock() +
      `, sale AS (INSERT INTO customer_purchases(customer_id,purchase_time,crm_channel,purchase_channel,total_amount,note) SELECT id,${time},$5,$6,$7,$8 FROM owner WHERE $3::bigint=0 RETURNING id,customer_id)`;
  return run(
    head +
      `, entries AS (SELECT value AS v, ordinality AS pos FROM jsonb_array_elements($9::jsonb) WITH ORDINALITY),
 inserted AS (INSERT INTO customer_purchase_items(purchase_id,item_type,name,quantity,crm_details)
 SELECT sale.id,'other',v->>'name',(v->>'qty')::int,v-'fav' FROM sale CROSS JOIN entries ORDER BY pos),
 presets AS (INSERT INTO crm_presets(name,qty,unit,price,days,lead_days)
 SELECT DISTINCT ON (v->>'name',(v->>'qty')::int,v->>'unit') v->>'name',(v->>'qty')::int,v->>'unit',(v->>'price')::int,(v->>'days')::int,(v->>'lead')::int FROM entries CROSS JOIN sale WHERE (v->>'fav')::boolean
 ORDER BY v->>'name',(v->>'qty')::int,v->>'unit',pos DESC
 ON CONFLICT(name,qty,unit) DO UPDATE SET price=excluded.price,days=excluded.days,lead_days=excluded.lead_days)
 SELECT customer_id AS id FROM sale`,
    args,
  );
}
