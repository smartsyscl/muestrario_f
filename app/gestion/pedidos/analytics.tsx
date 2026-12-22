import Link from 'next/link';
import { database } from '../../db';
import { formatClp } from '../../lamparas';
import { labels } from './workshop';
import type { Params } from './desk';

const base = '/gestion/pedidos';

type Snapshot = {
  queued: string; making: string; ready: string; overdue: string;
  balance: string; deposits: string;
};

export async function WorkshopSnapshot() {
  const { rows: [s] } = await database().query<Snapshot>(`
    SELECT count(*) FILTER (WHERE production_stage='queued') AS queued,
      count(*) FILTER (WHERE production_stage='making') AS making,
      count(*) FILTER (WHERE production_stage='ready') AS ready,
      count(*) FILTER (WHERE production_stage IN ('queued','making','ready')
        AND delivery_date < (now() AT TIME ZONE 'America/Santiago')::date) AS overdue,
      coalesce(sum(greatest(0, item_clp + shipping_clp + adjustment_clp
        - coalesce(deposit_clp,0) - balance_received))
        FILTER (WHERE production_stage IN ('queued','making','ready')),0) AS balance,
      coalesce(sum(deposit_clp) FILTER (WHERE production_stage IS NOT NULL),0) AS deposits
    FROM public.orders`);
  const tiles = [
    ['Por iniciar', s.queued, 'queued'],
    ['En fabricación', s.making, 'making'],
    ['Listos', s.ready, 'ready'],
    ['Atrasados', s.overdue, '']
  ];
  return <section className="snapshot" aria-labelledby="snapshot-title">
    <div className="section-heading"><div><span className="eyebrow">Estado actual</span><h2 id="snapshot-title">El taller hoy</h2></div>
      <Link href={base + '?vista=analiticas'}>Ver analíticas ›</Link></div>
    <div className="snapshot-grid">{tiles.map(([label, value, state]) =>
      <div className={'snapshot-tile' + (label === 'Atrasados' && Number(value) > 0 ? ' attention' : '')} key={label}>
        {state ? <Link href={base + '?vista=pedidos&estado=' + state}><strong>{value}</strong><span>{label}</span></Link>
          : <Link href={base + '?vista=agenda'}><strong>{value}</strong><span>{label}</span></Link>}
      </div>)}</div>
    <div className="snapshot-money"><span>Saldo pendiente de pedidos activos</span><strong>{formatClp.format(Number(s.balance))} CLP</strong></div>
  </section>;
}

export async function Analytics({ params }: { params: Params }) {
  const period = params.periodo === 'semana' ? 'semana' : 'mes';
  const unit = period === 'semana' ? 'week' : 'month';
  const { rows: [s] } = await database().query<{
    confirmed: string; value: string; deposits: string; stages: Record<string, string>;
  }>(`WITH bounds AS (
      SELECT date_trunc($1, now() AT TIME ZONE 'America/Santiago') AT TIME ZONE 'America/Santiago' AS start
    ), confirmed AS (
      SELECT * FROM public.orders, bounds WHERE quote_confirmed_at >= start
    )
    SELECT (SELECT count(*) FROM confirmed) AS confirmed,
      (SELECT coalesce(sum(item_clp+shipping_clp+adjustment_clp),0) FROM confirmed) AS value,
      (SELECT coalesce(sum(deposit_clp),0) FROM public.orders,bounds
        WHERE deposited_on >= (start AT TIME ZONE 'America/Santiago')::date AND production_stage IS NOT NULL) AS deposits,
      (SELECT coalesce(jsonb_object_agg(production_stage,n),'{}'::jsonb) FROM
        (SELECT production_stage,count(*) AS n FROM public.orders
         WHERE production_stage IN ('queued','making','ready') GROUP BY production_stage) a) AS stages`, [unit]);
  const { rows: models } = await database().query<{ model: string; n: string }>(`
    SELECT coalesce(product->'variant'->>'modelName', lamp_variant->>'modelName', requested_size, 'Sin modelo') AS model, count(*) AS n
    FROM public.orders
    CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(lamp_variant->'items')='array'
      THEN lamp_variant->'items' ELSE '[{}]'::jsonb END) product
    WHERE production_stage IS NOT NULL
      AND deposited_on >= date_trunc($1, now() AT TIME ZONE 'America/Santiago')::date
    GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 8`, [unit]);
  const { rows: tones } = await database().query<{ name: string; n: string }>(`
    SELECT tone->>'nombre' AS name, count(*) AS n FROM public.orders
    CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(lamp_variant->'items')='array'
      THEN lamp_variant->'items' ELSE jsonb_build_array(jsonb_build_object('tones',tones)) END) product
    CROSS JOIN LATERAL jsonb_array_elements(product->'tones') tone
    WHERE production_stage IS NOT NULL
      AND deposited_on >= date_trunc($1, now() AT TIME ZONE 'America/Santiago')::date
    GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 8`, [unit]);
  return <section className="analytics-view">
    <div className="section-heading"><div><span className="eyebrow">Datos del taller</span><h2>Analíticas</h2></div></div>
    <nav className="period-switch" aria-label="Período">
      {(['semana','mes'] as const).map(p => <Link key={p} aria-current={period === p ? 'page' : undefined}
        href={base + '?vista=analiticas&periodo=' + p}>{p === 'semana' ? 'Esta semana' : 'Este mes'}</Link>)}
    </nav>
    <div className="snapshot-grid">
      <div className="snapshot-tile"><strong>{s.confirmed}</strong><span>Cotizaciones confirmadas</span></div>
      <div className="snapshot-tile"><strong>{formatClp.format(Number(s.value))}</strong><span>Valor confirmado CLP</span></div>
      <div className="snapshot-tile"><strong>{formatClp.format(Number(s.deposits))}</strong><span>Abonos registrados CLP</span></div>
    </div>
    <section className="analytics-card"><h3>Producción actual</h3>
      {['queued','making','ready'].map(stage => <Link className="analytics-row" key={stage}
        href={base + '?vista=pedidos&estado=' + stage}><span>{labels[stage]}</span><strong>{s.stages[stage] ?? 0} ›</strong></Link>)}
    </section>
    {[[ 'Modelos con abono', models.map(m => ({name:m.model,n:m.n})) ],
      [ 'Tonos con abono', tones ]].map(([title, list]) => {
        const entries = list as {name:string;n:string}[];
        const max = Math.max(1, ...entries.map(e => Number(e.n)));
        return <section className="analytics-card" key={String(title)}><h3>{String(title)}</h3>
          {entries.length ? entries.map(e => <div className="rank-row" key={e.name}>
            <div><span>{e.name}</span><strong>{e.n}</strong></div>
            <span className="rank-track"><i style={{width: (Number(e.n)/max*100) + '%'}} /></span>
          </div>) : <p>Sin pedidos con abono en este período.</p>}
        </section>;
      })}
  </section>;
}
