import { paymentStageSql } from '../../payment-stage';
import { DepositSync } from './deposit-sync';
import { mpEnabled } from '../../mercadopago';
import Link from 'next/link';
import { ManualEntry } from './nuevo/form';
import Form from 'next/form';
import { StageBadge } from './stage';
import { formatClp } from '../../lamparas';
import { database } from '../../db';
import { displayDate, offsetDate, monday, labels } from './workshop';
import { z } from 'zod';
import { WorkshopSnapshot } from './analytics';

type Row = {
  id: string;
  ref: string;
  customer_name: string;
  instagram: string | null;
  model: string;
  state: string;
  due: string | null;
  cutoff: string | null;
  total: number | null;
  tones: { nombre: string; hex: string }[];
};
const fields = `id, 'FF-'||order_number AS ref, customer_name, instagram,
 coalesce((lamp_variant->>'modelName')||' '||(lamp_variant->>'name'),requested_size,'Lámpara a medida') AS model,
 ${paymentStageSql} AS state, delivery_date::text AS due,color_deadline::text AS cutoff, item_clp + shipping_clp + adjustment_clp AS total, tones`;
const base = '/gestion/pedidos';
function rows(where: string, values: unknown[], sort: string) {
  return database()
    .query<Row>(
      `SELECT ${fields} FROM public.orders WHERE ${where} ORDER BY ${sort}`,
      values
    )
    .then((r) => r.rows);
}

function PendingDeposits({ items }: { items: Row[] }) {
  if (!mpEnabled()) return null;
  const ids = items.filter(row => ['quote_ready', 'review', 'rejected'].includes(row.state)).map(row => row.id + ':' + row.state);
  return ids.length ? <DepositSync references={ids.join(',')} /> : null;
}

function Orders({
  items,
  empty,
  notice,
  compact = false
}: {
  items: Row[];
  empty: string;
  notice?: (r: Row) => string;
  compact?: boolean;
}) {
  return items.length ? (
    <ul className={compact ? 'work-list compact-orders' : 'work-list'}>
      {items.map((row) => (
        <li key={row.id}>
          <Link href={base + '?folio=' + row.id}>
            <span className="sample-strip" aria-hidden="true">
              {row.tones.map((t, i) => (
                <i key={i} style={{ backgroundColor: t.hex }} />
              ))}
            </span>
            <span className="order-description">
              <strong>{row.customer_name}</strong>
              <small>{compact ? row.ref + ' · ' + row.model : row.model}</small>
              {!compact && <small>{row.ref}{row.instagram && ' · @' + row.instagram}</small>}
            </span>
            <span className="order-progress">
              {compact ? <span className="compact-status" data-stage={row.state}>
                <i aria-hidden="true" />{labels[row.state] ?? row.state}
              </span> : <StageBadge stage={row.state} />}
              {notice ? (
                <small className="order-alert">{notice(row)}</small>
              ) : (
                row.due && <small>{displayDate(row.due)}</small>
              )}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  ) : (
    <p>{empty}</p>
  );
}

function OrderTable({
  items,
  title,
  empty
}: {
  items: Row[];
  title: string;
  empty: string;
}) {
  if (!items.length) return <p>{empty}</p>;
  return (
    <table className="order-ledger" aria-label={title}>
      <thead>
        <tr>
          {['Pedido', 'Cliente', 'Estado', 'Total', 'Entrega'].map((label) => (
            <th key={label} scope="col">
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {items.map((row) => (
          <tr key={row.id}>
            <td className="ledger-ref">
              <Link
                href={base + '?folio=' + row.id}
                aria-label={
                  'Abrir pedido ' + row.ref + ' de ' + row.customer_name
                }
              >
                {row.ref}
              </Link>
              <small>{row.model}</small>
              <span className="ledger-yarn" aria-hidden="true">
                {row.tones.map((t, i) => (
                  <i key={i} style={{ backgroundColor: t.hex }} />
                ))}
              </span>
            </td>
            <td className="ledger-customer">
              <strong>{row.customer_name}</strong>
              {row.instagram && <small>@{row.instagram}</small>}
            </td>
            <td className="ledger-state">
              <StageBadge stage={row.state} />
            </td>
            <td className="ledger-number">
              <span className="mobile-caption">Total</span>
              {row.total === null
                ? 'Por confirmar'
                : formatClp.format(row.total)}
            </td>
            <td className="ledger-date">
              <span className="mobile-caption">Entrega</span>
              {row.due ? displayDate(row.due) : 'Sin agendar'}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export type Params = {
  correo?: string;
  folio?: string;
  resultado?: string;
  vista?: string;
  q?: string;
  semana?: string;
  pagina?: string;
  estado?: string;
  mes?: string;
  periodo?: string;
};
export async function Desk({ params }: { params: Params }) {
  const view = params.vista;
  if (view === 'pedidos') {
    const search = String(params.q ?? '')
      .trim()
      .slice(0, 100)
      .replace(/^@/, '');
    const page = Math.min(
      100000,
      Math.max(1, parseInt(params.pagina ?? '1') || 1)
    );
    const state = Object.hasOwn(labels, params.estado ?? '')
      ? params.estado
      : '';
    const items = await rows(
      `(strpos(lower(customer_name),lower($1))>0 OR strpos(lower(instagram),lower($1))>0 OR lower('FF-'||order_number)=lower($1) OR id::text=$1) AND ($2='' OR ${paymentStageSql}=$2)`,
      [search, state],
      'created_at DESC,id LIMIT 21 OFFSET ' + (page - 1) * 20
    );
    const pagelink = (n: number) =>
      base +
      '?' +
      new URLSearchParams({
        vista: 'pedidos',
        q: search,
        estado: state ?? '',
        pagina: String(n)
      });
    return (
      <section>
        <PendingDeposits items={items.slice(0, 20)} />
        <ManualEntry />
        <Form className="ledger-search quote-form" action={base}>
          <input type="hidden" name="estado" value={state} />
          <input type="hidden" name="vista" value="pedidos" />
          <label>
            Nombre, Instagram o número
            <input type="search" name="q" defaultValue={search} />
          </label>
          <button className="btn">Buscar pedidos</button>
        </Form>
        <nav className="ledger-filters" aria-label="Filtrar por estado">
          {Object.entries({ '': 'Todos', ...labels }).map(([key, label]) => (
            <Link
              key={key}
              aria-current={key === state ? 'page' : undefined}
              href={
                base +
                '?' +
                new URLSearchParams({
                  vista: 'pedidos',
                  q: search,
                  estado: key
                })
              }
            >
              {label}
            </Link>
          ))}
        </nav>
        <OrderTable
          title="Pedidos"
          items={items.slice(0, 20)}
          empty="No hay pedidos con esta búsqueda."
        />
        {page > 1 && <Link href={pagelink(page - 1)}>Anterior</Link>}{' '}
        {items.length > 20 && <Link href={pagelink(page + 1)}>Siguiente</Link>}
      </section>
    );
  }
  const today = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Santiago',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
  const anchor = z.iso.date().safeParse(params.semana);
  const start = monday(
    view === 'agenda' && anchor.success ? anchor.data : today
  );
  const end = offsetDate(start, 6);
  if (view === 'agenda' && params.mes === '1') {
    const first = (anchor.success ? anchor.data : today).slice(0, 7) + '-01';
    const after = offsetDate(first, 32).slice(0, 7) + '-01';
    const nextMonth = base + '?vista=agenda&mes=1&semana=';
    const planned = await rows(
      "production_stage IN ('queued','making','ready') AND delivery_date >= $1 AND delivery_date < $2",
      [first, after],
      'delivery_date,order_number'
    );
    const days = Number(offsetDate(after, -1).slice(-2));
    return (
      <section>
        <h2>Calendario de entregas</h2>
        <p>
          {new Intl.DateTimeFormat('es-CL', {
            month: 'long',
            year: 'numeric',
            timeZone: 'UTC'
          }).format(new Date(first + 'T12:00Z'))}
        </p>
        <nav className="week-nav" aria-label="Cambiar mes">
          <Link href={nextMonth + offsetDate(first, -1)}>Anterior</Link>
          <Link href={base + '?vista=agenda'}>Esta semana</Link>
          <Link href={nextMonth + after}>Siguiente</Link>
        </nav>
        <div className="work-month">
          {['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'].map((day) => (
            <strong key={day}>{day}</strong>
          ))}
          {Array.from({ length: days }, (_, i) => {
            const date = offsetDate(first, i);
            const count = planned.filter((o) => o.due === date).length;
            return (
              <Link
                key={date}
                style={
                  i === 0
                    ? {
                        gridColumnStart:
                          ((new Date(first + 'T12:00Z').getUTCDay() + 6) % 7) +
                          1
                      }
                    : undefined
                }
                aria-label={
                  displayDate(date) + ', ' + count + ' entregas. Ver semana'
                }
                href={base + '?vista=agenda&semana=' + date}
              >
                {i + 1}
                {count > 0 && <small>{count}</small>}
              </Link>
            );
          })}
        </div>
        <Orders items={planned} empty="Sin entregas previstas este mes." />
      </section>
    );
  }
  const weeklyDeliveries = rows(
    "production_stage IN ('queued','making','ready') AND delivery_date BETWEEN $1 AND $2",
    [start, end],
    'delivery_date,order_number'
  );
  if (view === 'agenda') {
    const materials = new Map<
      string,
      { model: string; tone: Row['tones'][number]; orders: Row[] }
    >();
    const [deliveries, making] = await Promise.all([
      weeklyDeliveries,
      rows(
        "production_stage='making' AND coalesce((to_jsonb(orders)->>'production_started_on')::date,deposited_on) <= $2 AND delivery_date >= $1",
        [start, end],
        'delivery_date,order_number'
      )
    ]);
    for (const order of making)
      for (const tone of order.tones) {
        const key = order.model + ' · ' + tone.nombre;
        const group = materials.get(key);
        if (group) group.orders.push(order);
        else materials.set(key, { model: order.model, tone, orders: [order] });
      }
    return (
      <div className="weekly-board">
        <header className="weekly-header">
          <div className="weekly-title">
            <span className="calendar-leaf" aria-hidden="true">
              <small>Lun</small>
              <strong>{Number(start.slice(-2))}</strong>
            </span>
            <div>
              <h2>Agenda semanal</h2>
              <p>
                {new Intl.DateTimeFormat('es-CL', {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                  timeZone: 'UTC'
                }).formatRange(
                  new Date(start + 'T12:00Z'),
                  new Date(end + 'T12:00Z')
                )}
              </p>
            </div>
          </div>
          <div className="weekly-controls">
            <Link
              className="month-link"
              href={base + '?vista=agenda&mes=1&semana=' + start}
            >
              Ver mes completo
            </Link>
            <nav className="weekly-pager" aria-label="Cambiar semana">
              {[
                [-7, 'Anterior'],
                [0, 'Esta semana'],
                [7, 'Siguiente']
              ].map(([days, label]) => (
                <Link
                  key={label}
                  href={
                    base +
                    '?vista=agenda&semana=' +
                    offsetDate(days === 0 ? monday(today) : start, Number(days))
                  }
                >
                  {label}
                </Link>
              ))}
            </nav>
          </div>
        </header>
        <section className="weekly-deliveries">
          <h3>Entregas de la semana</h3>
          <Orders
            items={deliveries}
            empty="Sin entregas agendadas esta semana."
          />
        </section>
        <section className="weekly-materials">
          <h3>Materiales de la semana</h3>
          {materials.size ? (
            <ul className="material-groups">
              {Array.from(materials, ([key, { model, tone, orders }]) => (
                <li key={key}>
                  <details>
                    <summary>
                      <i
                        className="material-swatch"
                        style={{ backgroundColor: tone.hex }}
                        aria-hidden="true"
                      />
                      <span>
                        <strong>{tone.nombre}</strong>
                        <small>{model}</small>
                      </span>
                      <span className="material-count">
                        {orders.length}{' '}
                        {orders.length === 1 ? 'pedido' : 'pedidos'}
                      </span>
                    </summary>
                    <Orders items={orders} empty="" />
                  </details>
                </li>
              ))}
            </ul>
          ) : (
            <p>Sin materiales pendientes para esta semana.</p>
          )}
        </section>
      </div>
    );
  }
  const [recent, newCount, alerts, upcoming] = await Promise.all([
    rows('true', [], 'created_at DESC,id LIMIT 10'),
    database().query(
      "SELECT count(*) AS n FROM public.orders WHERE status='quote_requested'"
    ),
    rows(
      `production_stage IN ('queued','making','ready') AND (production_stage='queued' OR delivery_date < $1::date OR (production_stage='making' AND delivery_date <= $1::date+1) OR color_deadline BETWEEN $1::date AND $1::date+1)`,
      [today],
      'delivery_date,order_number'
    ),
    weeklyDeliveries.then(async (week) =>
      week.length
        ? { items: week, inWeek: true }
        : {
            inWeek: false,
            items: await rows(
              "production_stage IN ('queued','making','ready') AND delivery_date>$1",
              [end],
              'delivery_date,order_number LIMIT 1'
            )
          }
    )
  ]);
  return (
    <div className="work-summary">
      <PendingDeposits items={recent} />
      <Link
        className="quote-inbox"
        href={base + '?vista=pedidos&estado=quote_requested'}
      >
        <span className="inbox-number">{newCount.rows[0].n}</span>
        <span>
          <strong>Cotizaciones nuevas</strong>
          <small>Revisar solicitudes</small>
        </span>
        <span className="inbox-chevron" aria-hidden="true">
          ›
        </span>
      </Link>
      <section className="work-lead">
        <h2>
          {upcoming.inWeek ? 'Entregas de esta semana' : 'Próxima entrega'}
        </h2>
          <Orders items={upcoming.items} compact empty="Aún no hay entregas agendadas." />
      </section>
      <section className="work-attention" data-pending={alerts.length > 0}>
        <h2>Requieren atención</h2>
        <Orders
          items={alerts}
          compact
          empty="El taller está al día."
          notice={(r) =>
            r.due! < today
              ? 'Entrega vencida · ' + displayDate(r.due!)
              : r.state === 'queued'
                ? 'Iniciar fabricación ›'
              : r.state === 'making' && r.due! <= offsetDate(today, 1)
                ? 'Entrega próxima en fabricación · ' + displayDate(r.due!)
                : 'Cierra el cambio de colores · ' + displayDate(r.cutoff!)
          }
        />
      </section>
      {await WorkshopSnapshot()}
      <section className="work-recent">
        <h2>Pedidos recientes</h2>
        <OrderTable
          title="Pedidos recientes"
          items={recent}
          empty="Aquí aparecerá la primera cotización."
        />
      </section>
    </div>
  );
}
