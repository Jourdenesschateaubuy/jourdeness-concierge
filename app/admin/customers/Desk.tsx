"use client";
import { useState, useEffect, useRef, type FormEvent } from "react";
import s from "./desk.module.css";
const fields = {
  name: "姓名／稱呼",
  line: "LINE 暱稱",
  lineId: "LINE ID",
  phone: "電話",
  area: "居住地區",
  origin: "客戶來源",
  group: "團體名稱",
  age: "年齡層",
  job: "職業",
  level: "客戶等級",
  tags: "自訂標籤（頓號分隔）",
  memo: "內部備註",
};
type Profile = Record<keyof typeof fields, string> & { stop: boolean };
type Item = {
  name: string;
  qty: number;
  unit: string;
  price: number;
  days: number;
  lead: number;
  start: string;
  when: string;
  done: boolean;
  fav: boolean;
};
type Sale = {
  id: string;
  date: string;
  channel: string;
  memo: string;
  items: Item[];
  amount: number;
  manual: boolean;
};
type Note = { id: string; date: string; type: string; body: string };
type Client = {
  seen: string;
  id: string;
  name: string;
  phone: string;
  line: string;
  lineId: string;
  memo: string;
  profile: Partial<Profile>;
  existing: string[] | null;
  rev: number;
  trash: boolean;
  sales: Sale[];
  notes: Note[] | null;
};
type Data = { today: string; people: Client[]; fav: (Item & { id: string })[] };
const day = (d: string, n: number) => {
  const t = Date.parse(d) + n * 86400000;
  return Number.isFinite(t) ? new Date(t).toISOString().slice(0, 10) : "";
};
const price = (n: number) => "NT$ " + n.toLocaleString("zh-TW");
const total = (c: Client) =>
  price(c.sales.reduce((a, b) => a + (b.amount || 0), 0));
const end = (d: string, i: Item) => day(i.start || d, +i.days);
const due = (d: string, i: Item) => i.when || day(end(d, i), -i.lead);
const tasks = (c: Client) =>
  c.sales
    .flatMap((p) => p.items.map((i, k) => ({ p, i, k, date: due(p.date, i) })))
    .filter((t) => t.p.manual && t.i.days && !t.i.done)
    .sort((a, b) => a.date.localeCompare(b.date));
const code = (c: Client) => "C" + c.id.padStart(6, "0");
const label = (c: Client) => c.name || c.line || code(c);
const blank = (): Item => ({
  name: "",
  qty: 1,
  unit: "盒",
  price: 0,
  days: 0,
  lead: 10,
  start: "",
  when: "",
  done: false,
  fav: false,
});
const url = "/api/admin/customers/desk";
async function request(path: string, options?: RequestInit) {
  const res = await fetch(url + path, { cache: "no-store", ...options });
  const data = await res.json();
  if (!res.ok) throw Error(data.error || "操作失敗");
  return data;
}
const message = (e: unknown) =>
  e instanceof Error ? e.message : "連線失敗，請重新整理。";
export default function Desk() {
  const [data, set] = useState<Data>(),
    [detail, select] = useState(false),
    [busy, lock] = useState(false),
    [error, fail] = useState(""),
    [tab, T] = useState(0),
    [filter, F] = useState(0),
    [q, Q] = useState("");
  const [mode, M] = useState(""),
    [sale, S] = useState<Sale>(),
    [note, N] = useState<Note>(),
    [items, I] = useState<Item[]>([]),
    [date, D] = useState("");
  const dialog = useRef<HTMLDialogElement>(null),
    pending = useRef(false);
  const c = detail ? data?.people[0] : undefined;
  async function load(id = "", t = 0, quick = false) {
    lock(true);
    fail("");
    try {
      const value: Data = await request(
        id ? "?id=" + encodeURIComponent(id) : "",
      );
      if (id && !value.people.length) throw Error("查無這位客戶");
      set(value);
      select(!!id);
      T(t);
      if (id && value.people[0])
        history.replaceState(
          history.state,
          "",
          location.pathname + "?customer=" + value.people[0].id,
        );
      if (quick && !value.people[0].trash) purchase(undefined, value.today);
    } catch (e) {
      fail(message(e));
    } finally {
      lock(false);
    }
  }
  useEffect(() => {
    void load(new URLSearchParams(location.search).get("customer") || "");
  }, []);
  useEffect(() => {
    if (mode) dialog.current?.showModal();
    else dialog.current?.close();
  }, [mode]);
  const today = data?.today || "";
  function show(m: string) {
    fail("");
    M(m);
  }
  function purchase(p?: Sale, now = today) {
    S(p);
    D(p?.date || now);
    I(p ? p.items.map((i) => ({ ...blank(), ...i, fav: false })) : [blank()]);
    show("sale");
  }
  function patch(k: number, change: Partial<Item>) {
    I(items.map((x, j) => (j === k ? { ...x, ...change } : x)));
  }
  function journal(n?: Note) {
    N(n);
    show("note");
  }
  async function write(op: string, d: object = {}, t = tab) {
    if (pending.current) return;
    pending.current = true;
    lock(true);
    fail("");
    try {
      const result = await request("", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op, id: Number(c?.id), rev: c?.rev, data: d }),
      });
      if (op === "removePreset") {
        set(
          (old) =>
            old && { ...old, fav: old.fav.filter((f) => f.id !== result.id) },
        );
        return;
      }
      M("");
      set(undefined);
      const list = op === "archive" || op === "restore";
      if (list || op === "create") {
        F(0);
        Q("");
        history.replaceState(history.state, "", location.pathname);
      }
      await load(list ? "" : result.id, t);
    } catch (e) {
      fail(message(e));
    } finally {
      pending.current = false;
      lock(false);
    }
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    if (mode === "sale")
      void write(
        mode,
        { ...f, date, items, id: sale ? Number(sale.id) : undefined },
        1,
      );
    else if (mode === "note")
      void write(mode, { ...f, id: note ? Number(note.id) : undefined }, 3);
    else void write(mode, { ...f, stop: !!f.stop }, 0);
  }
  function updateTask(p: Sale, k: number, v: Partial<Item>) {
    void write(
      "sale",
      {
        ...p,
        id: Number(p.id),
        items: p.items.map((i, j) => ({
          ...i,
          ...(j === k ? v : {}),
          fav: false,
        })),
      },
      2,
    );
  }
  if (!data)
    return (
      <div className={s.desk}>
        {error || "讀取客戶資料中…"}
        {error && <button onClick={() => load()}>回名單重試</button>}
      </div>
    );
  const rows = data.people
    .filter((x) => !x.trash)
    .map((x) => ({ x, a: x.profile.stop ? undefined : tasks(x)[0] }))
    .sort((a, b) => (a.a?.date || "z").localeCompare(b.a?.date || "z"));
  const groups = [
    rows,
    rows.filter(({ a }) => a && a.date <= today),
    rows.filter(({ a }) => a && a.date > today && a.date <= day(today, 7)),
    data.people.filter((x) => x.trash).map((x) => ({ x, a: undefined })),
  ];
  const matches = groups[filter].filter(({ x }) =>
    [
      code(x),
      x.name,
      x.line,
      x.phone,
      x.profile.area,
      x.profile.origin,
      x.profile.tags,
      ...(x.existing || []),
      ...x.sales.flatMap((p) => p.items.map((i) => i.name)),
    ]
      .join(" ")
      .toLowerCase()
      .includes(q.trim().toLowerCase()),
  );
  const status = (d: string) => (
    <span className={d <= today ? s.due : s.ok}>
      {d === today ? "今天" : d < today ? "逾期 · " + d : d}
    </span>
  );
  const info = c
    ? {
        ...c.profile,
        name: c.name,
        line: c.line,
        lineId: c.lineId,
        phone: c.phone,
        memo: c.memo,
      }
    : ({ level: "新客戶" } as Partial<Profile>);
  const tags = Array.from(
    new Set([
      ...(c?.existing || []),
      ...(info.tags || "")
        .split(/[、,，]/)
        .map((v) => v.trim())
        .filter(Boolean),
    ]),
  );
  const alerts = error ? (
    <p role="alert" className={s.due}>
      {error}
    </p>
  ) : null;
  return (
    <main className={s.desk} aria-busy={busy}>
      {!mode && alerts}
      <fieldset disabled={busy}>
        {!c ? (
          <>
            <div className={s.row}>
              <div>
                <small>CRM　/　CUSTOMER CARE</small>
                <h1>客戶與回購</h1>
                {today}　按每位客戶最早的提醒排列
              </div>
              <button className={s.primary} onClick={() => show("create")}>
                ＋ 新增客戶
              </button>
            </div>
            <div className={s.stats}>
              {["全部客戶", "今日及逾期", "未來 7 天", "回收桶"].map((v, i) => (
                <button
                  key={v}
                  aria-pressed={filter === i}
                  onClick={() => {
                    F(i);
                    Q("");
                  }}
                >
                  {v}
                  <strong>{groups[i].length}</strong>
                </button>
              ))}
            </div>
            <section>
              <div className={s.row}>
                <h2>客戶名單</h2>
                <input
                  type="search"
                  aria-label="搜尋客戶"
                  placeholder="查姓名、LINE 暱稱、電話、標籤或商品"
                  value={q}
                  onChange={(e) => Q(e.target.value)}
                />
              </div>
              <div className={s.scroll}>
                <table>
                  <thead>
                    <tr>
                      {[
                        "客戶／LINE",
                        "地區與來源",
                        "電話",
                        "客戶等級",
                        "最近互動",
                        "補登消費",
                        "下次提醒",
                        "操作",
                      ].map((v) => (
                        <th key={v}>{v}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {matches.map(({ x, a }) => (
                      <tr key={x.id}>
                        <td>
                          <b>{label(x)}</b>
                          <br />
                          <small>
                            {code(x)}　{x.line}
                          </small>
                        </td>
                        <td>
                          {x.profile.area} {x.profile.origin}
                        </td>
                        <td>{x.phone || "—"}</td>
                        <td>{x.profile.level || "—"}</td>
                        <td>{x.seen}</td>
                        <td>{total(x)}</td>
                        <td>
                          {x.trash ? (
                            "已移除"
                          ) : x.profile.stop ? (
                            "暫停聯絡"
                          ) : a ? (
                            <>
                              {status(a.date)} {a.i.name}
                            </>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td>
                          <button
                            onClick={() =>
                              load(x.id, filter && filter !== 3 ? 2 : 0)
                            }
                          >
                            {x.trash ? "查看與還原" : "查看"}
                          </button>{" "}
                          {!x.trash && (
                            <button onClick={() => load(x.id, 1, true)}>
                              ＋ 購買
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!matches.length && <p>目前沒有符合的客戶</p>}
            </section>
          </>
        ) : (
          <>
            <div className={s.row}>
              <button
                onClick={() => {
                  history.replaceState(history.state, "", location.pathname);
                  void load();
                }}
              >
                ← 客戶名單
              </button>
              <a href={"/admin/customers/" + c.id}>原始 LINE 互動資料 ↗</a>
            </div>
            <section>
              <div className={s.row}>
                <div>
                  <small>
                    {code(c)}　{info.level}
                  </small>
                  <h1>{label(c)}</h1>
                </div>
                {c.trash ? (
                  <button
                    className={s.primary}
                    onClick={() => write("restore")}
                  >
                    還原客戶
                  </button>
                ) : (
                  <div className={s.row}>
                    <button onClick={() => show("profile")}>編輯資料</button>
                    <button className={s.primary} onClick={() => purchase()}>
                      ＋ 新增購買
                    </button>
                  </div>
                )}
              </div>
              補登消費　<b>{total(c)}</b>　共 {c.sales.length} 筆　
              {c.trash
                ? "已移至回收桶"
                : info.stop
                  ? "暫停主動聯絡"
                  : tasks(c)[0] && <>下次提醒 {status(tasks(c)[0].date)}</>}
            </section>
            {!c.trash && (
              <>
                <nav>
                  {[
                    "基本資料",
                    "購買紀錄",
                    "回購追蹤",
                    "互動記事",
                    "客戶標籤",
                  ].map((v, i) => (
                    <button
                      key={v}
                      aria-pressed={tab === i}
                      onClick={() => T(i)}
                    >
                      {v}
                    </button>
                  ))}
                </nav>
                {tab === 0 && (
                  <section className={s.grid}>
                    {Object.entries(fields).map(([k, v]) => (
                      <div key={k}>
                        <small>{v}</small>
                        <div>{info[k as keyof Profile] || "—"}</div>
                      </div>
                    ))}
                    <div>
                      <button
                        onClick={() =>
                          confirm(
                            "將「" +
                              label(c) +
                              "」移至回收桶並停止提醒？訂單和 LINE 關聯仍會保留。",
                          ) && write("archive")
                        }
                      >
                        移至回收桶
                      </button>
                    </div>
                  </section>
                )}
                {tab === 1 &&
                  (c.sales.length ? (
                    c.sales.map((p) => (
                      <section key={p.id}>
                        <div className={s.row}>
                          <b>
                            {p.date} · {p.channel}　{price(p.amount || 0)}
                          </b>
                          {p.manual ? (
                            <div>
                              <button onClick={() => purchase(p)}>編輯</button>{" "}
                              <button
                                onClick={() =>
                                  confirm("移除此筆購買及提醒？") &&
                                  write("removeSale", { id: Number(p.id) })
                                }
                              >
                                刪除
                              </button>
                            </div>
                          ) : (
                            <small>舊紀錄 · 唯讀</small>
                          )}
                        </div>
                        {p.items.map((i, k) => (
                          <p key={k} style={{ display: "flex", flexWrap: "wrap", gap: "0 10px", alignItems: "baseline" }}>
                            <span>{i.name}</span>
                            <span>{i.qty} {i.unit}</span>
                            {p.manual && (
                              <>
                                <span>· {price(i.price)}</span>
                                <span>
                                  {i.done
                                    ? "已結束"
                                    : i.days
                                      ? i.days + " 天"
                                      : "不追蹤"}
                                </span>
                              </>
                            )}
                          </p>
                        ))}
                        <small>{p.memo}</small>
                      </section>
                    ))
                  ) : (
                    <section>尚無補登紀錄，點「新增購買」開始。</section>
                  ))}
                {tab === 2 && (
                  <>
                    {info.stop && <p>已暫停聯絡，名單不會顯示提醒。</p>}
                    {!tasks(c).length && <section>尚無追蹤中的商品</section>}
                    {tasks(c).map(({ p, i, date, k }) => (
                      <section key={p.id + "-" + k}>
                        <div className={s.row}>
                          <h2>
                            {i.name} · {i.qty}
                            {i.unit}
                          </h2>
                          <div>提醒 {status(date)}</div>
                        </div>
                        <p>
                          購買 {p.date}　開始使用 {i.start || p.date}　預計用完{" "}
                          {end(p.date, i)}
                        </p>
                        <nav>
                          <button onClick={() => purchase(p)}>調整週期</button>
                          <button
                            onClick={() =>
                              updateTask(p, k, {
                                when: day(date < today ? today : date, 7),
                              })
                            }
                          >
                            延後 7 天
                          </button>
                          <button
                            onClick={() =>
                              confirm(
                                "結束這次追蹤？可編輯購買紀錄重新開啟。",
                              ) && updateTask(p, k, { done: true })
                            }
                          >
                            結束追蹤
                          </button>
                        </nav>
                      </section>
                    ))}
                    <p>每批獨立估算。客戶回購時可結束舊提醒，再新增購買。</p>
                  </>
                )}
                {tab === 3 && (
                  <>
                    <button className={s.primary} onClick={() => journal()}>
                      ＋ 新增記事
                    </button>
                    {c.notes?.map((n) => (
                      <section key={n.id}>
                        <div className={s.row}>
                          <b>
                            {n.date}　{n.type}
                          </b>
                          <div>
                            <button onClick={() => journal(n)}>編輯</button>{" "}
                            <button
                              onClick={() =>
                                confirm("移除此則記事？") &&
                                write("removeNote", { id: Number(n.id) })
                              }
                            >
                              刪除
                            </button>
                          </div>
                        </div>
                        <p>{n.body}</p>
                      </section>
                    ))}
                  </>
                )}
                {tab === 4 && (
                  <section>
                    <nav>
                      {tags.map((v) => (
                        <span className={s.ok} key={v}>
                          {v}
                        </span>
                      ))}
                      <button onClick={() => show("profile")}>
                        編輯自訂標籤
                      </button>
                    </nav>
                    <small>既有 LINE 與系統標籤保留，僅能修改自訂標籤。</small>
                  </section>
                )}
              </>
            )}
          </>
        )}
      </fieldset>
      <small>
        金額只統計人工補登的消費，不包含商城訂單。提醒僅供後台查看，不會發送
        LINE。
      </small>
      <dialog
        ref={dialog}
        onCancel={(e) => {
          if (busy) e.preventDefault();
          else M("");
        }}
      >
        {mode && (
          <form onSubmit={submit}>
            <fieldset disabled={busy}>
              <h2>
                {mode === "create"
                  ? "新增客戶"
                  : mode === "profile"
                    ? "編輯客戶"
                    : mode === "note"
                      ? "內部互動記事"
                      : sale
                        ? "編輯購買"
                        : "新增購買"}
                　{c && label(c)}
              </h2>
              {mode === "sale" ? (
                <>
                  <div className={s.grid}>
                    <label>
                      購買日期
                      <input
                        type="date"
                        min="1900-01-01"
                        max={today}
                        required
                        value={date}
                        onChange={(e) => D(e.target.value)}
                      />
                    </label>
                    <label>
                      購買管道
                      <input
                        name="channel"
                        list="channels"
                        required
                        defaultValue={sale?.channel || "城堡門市"}
                      />
                    </label>
                    <datalist id="channels">
                      <option>城堡門市</option>
                      <option>LINE</option>
                      <option>其他</option>
                    </datalist>
                  </div>
                  <p>總價、天數都填整批。贈品填 0 元，天數留空就不追蹤。</p>
                  <nav>
                    常用商品{" "}
                    {data.fav.map((f) => (
                      <span key={f.id}>
                        <button
                          type="button"
                          onClick={() => {
                            const v = {
                              ...blank(),
                              name: f.name,
                              qty: f.qty,
                              unit: f.unit,
                              price: f.price,
                              days: f.days,
                              lead: f.lead,
                            };
                            I(
                              items.length === 1 &&
                                JSON.stringify(items[0]) ===
                                  JSON.stringify(blank())
                                ? [v]
                                : [...items, v],
                            );
                          }}
                        >
                          ＋ {f.name} {f.qty}
                          {f.unit} · {price(f.price)} · {f.days} 天
                        </button>
                        <button
                          type="button"
                          aria-label={"移除常用商品" + f.name}
                          onClick={() =>
                            confirm("從共用常用商品移除？不影響購買紀錄。") &&
                            write("removePreset", { id: Number(f.id) })
                          }
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </nav>
                  {items.map((i, k) => (
                    <article key={k}>
                      <div className={s.inputs}>
                        {(["name", "qty", "unit", "price"] as const).map(
                          (key, l) => (
                            <label key={key}>
                              {
                                ["商品名稱", "數量", "單位", "整批總價（元）"][
                                  l
                                ]
                              }
                              <input
                                required={key !== "unit"}
                                type={l % 2 ? "number" : "text"}
                                min={l === 1 ? 1 : 0}
                                max={l === 1 ? 99999 : 99999999}
                                value={i[key]}
                                onChange={(e) =>
                                  patch(k, {
                                    [key]:
                                      l % 2
                                        ? e.target.value === ""
                                          ? ""
                                          : Number(e.target.value)
                                        : e.target.value,
                                  })
                                }
                              />
                            </label>
                          ),
                        )}
                      </div>
                      <nav>
                        {[15, 30, 45, 60, 90, 120, 180, 270, 365, 0].map((n) => (
                          <button
                            key={n}
                            type="button"
                            aria-pressed={i.days === n}
                            onClick={() =>
                              patch(k, { days: n, when: "", done: false })
                            }
                          >
                            {n ? n + " 天" : "不追蹤"}
                          </button>
                        ))}
                      </nav>
                      <div className={s.grid}>
                        <label>
                          整批使用天數
                          <input
                            type="number"
                            min="1"
                            max="3650"
                            placeholder="不追蹤"
                            value={i.days || ""}
                            onChange={(e) =>
                              patch(k, {
                                days: Number(e.target.value),
                                when: "",
                              })
                            }
                          />
                        </label>
                        <label>
                          提前幾天提醒
                          <input
                            type="number"
                            min="0"
                            max="3650"
                            required
                            value={i.lead}
                            onChange={(e) =>
                              patch(k, {
                                lead: Number(e.target.value),
                                when: "",
                              })
                            }
                          />
                        </label>
                      </div>
                      <details open={!!(i.start || i.when || i.done)}>
                        <summary>調整日期與追蹤狀態</summary>
                        <div className={s.grid}>
                          <label>
                            開始使用（預設購買日）
                            <input
                              type="date"
                              min={date}
                              value={i.start}
                              onChange={(e) =>
                                patch(k, { start: e.target.value })
                              }
                            />
                          </label>
                          <label>
                            指定提醒日（優先採用）
                            <input
                              type="date"
                              min={date}
                              value={i.when}
                              onChange={(e) =>
                                patch(k, { when: e.target.value })
                              }
                            />
                          </label>
                        </div>
                        <label>
                          <input
                            type="checkbox"
                            checked={i.done}
                            onChange={(e) =>
                              patch(k, { done: e.target.checked })
                            }
                          />{" "}
                          結束追蹤
                        </label>
                      </details>
                      <p className={s.ok}>
                        {i.done
                          ? "已結束追蹤"
                          : i.days
                            ? "預計用完 " +
                              end(date, i) +
                              "　提醒 " +
                              due(date, i) +
                              (i.when ? "（指定）" : "")
                            : "不追蹤補貨"}
                      </p>
                      <div className={s.row}>
                        <label>
                          <input
                            type="checkbox"
                            checked={i.fav}
                            onChange={(e) =>
                              patch(k, { fav: e.target.checked })
                            }
                          />{" "}
                          存為共用常用商品（同名、數量與單位會更新）
                        </label>
                        <button
                          type="button"
                          disabled={items.length === 1}
                          onClick={() => I(items.filter((_, j) => k !== j))}
                        >
                          移除商品
                        </button>
                      </div>
                    </article>
                  ))}
                  <button type="button" onClick={() => I([...items, blank()])}>
                    ＋ 新增一筆商品
                  </button>
                  <label>
                    本次備註
                    <input
                      name="memo"
                      defaultValue={sale?.memo}
                      maxLength={2000}
                    />
                  </label>
                </>
              ) : mode === "note" ? (
                <>
                  <label>
                    日期
                    <input
                      name="date"
                      type="date"
                      required
                      defaultValue={note?.date || today}
                    />
                  </label>
                  <label>
                    互動方式
                    <input name="type" defaultValue={note?.type || "LINE"} />
                  </label>
                  <label>
                    記事內容
                    <textarea
                      rows={5}
                      required
                      name="body"
                      maxLength={4000}
                      defaultValue={note?.body}
                    />
                  </label>
                </>
              ) : (
                <>
                  <div className={s.grid}>
                    {Object.entries(fields).map(([k, v]) => (
                      <label key={k}>
                        {v}
                        {k === "name" && !c ? " *" : ""}
                        {k === "memo" ? (
                          <textarea
                            rows={3}
                            name={k}
                            maxLength={4000}
                            defaultValue={info.memo}
                          />
                        ) : (
                          <input
                            name={k}
                            list={
                              ["origin", "level"].includes(k) ? k : undefined
                            }
                            required={k === "name" && !c}
                            defaultValue={String(
                              info[k as keyof Profile] ?? "",
                            )}
                          />
                        )}
                      </label>
                    ))}
                  </div>
                  <datalist id="origin">
                    <option>團客</option>
                    <option>散客</option>
                    <option>公司團客</option>
                    <option>社區團客</option>
                    <option>LINE</option>
                  </datalist>
                  <datalist id="level">
                    <option>新客戶</option>
                    <option>潛在客戶</option>
                    <option>回購客戶</option>
                    <option>固定客戶</option>
                    <option>VIP</option>
                  </datalist>
                  <label>
                    <input
                      name="stop"
                      type="checkbox"
                      defaultChecked={info.stop}
                    />{" "}
                    暫停主動聯絡
                  </label>
                </>
              )}
              <footer>
                {alerts}
                {mode === "sale" && (
                  <strong>
                    合計 {price(items.reduce((a, i) => a + Number(i.price), 0))}
                  </strong>
                )}
                <button type="button" onClick={() => M("")}>
                  取消
                </button>
                <button className={s.primary}>
                  {busy ? "處理中…" : "儲存"}
                </button>
              </footer>
            </fieldset>
          </form>
        )}
      </dialog>
    </main>
  );
}
