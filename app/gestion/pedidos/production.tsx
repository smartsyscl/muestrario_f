import { sendBalanceLink, updateWorkshop, verifyOperation } from './actions';
import { displayDate, labels } from './workshop';
import { SaveButton } from './save-button';
import { formatClp } from '../../lamparas';
import { ToneEditor } from './tone-editor';
import type { CartProduct } from '../../cart';

export type Production = {
  id: string;
  revision: number;
  online: boolean;
  state: string;
  started: string | null;
  paid: string | null;
  order_number: string;
  instagram: string | null;
  production_stage: string | null;
  due: string | null;
  cutoff: string | null;
  today: string;
  deposit_on_item: boolean;
  item_clp: number | null;
  deposit_clp: number | null;
  adjustment_clp: number;
  balance_received: number;
  balance_payment_status?: string | null;
  balance_attempt_active?: boolean;
  tones: { codigo: string; nombre: string; hex: string }[];
  history: {
    at: string;
    event: string;
    value: string | null;
    previous: string | null;
    reason: string;
  }[];
};

const eventDate = new Intl.DateTimeFormat('es-CL', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'America/Santiago'
});

function historyValue(value: string, event: string) {
  if (event === 'Cambio de colores sin costo') {
    try {
      const tones: unknown = JSON.parse(value);
      if (
        Array.isArray(tones) &&
        tones.every((t) => typeof t?.nombre === 'string')
      )
        return tones.map((t) => t.nombre).join(', ');
    } catch {
      /* Older entries can contain plain text. */
    }
  }
  if (
    (event === 'Entrega reprogramada' || event === 'Abono del 50 % recibido') &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value))
  )
    return displayDate(value);
  if (event === 'Ajuste al saldo' && /^-?\d+$/.test(value))
    return formatClp.format(Number(value));
  return value;
}

function OrderHistory({ events }: { events: Production['history'] }) {
  return (
    <details className="history-disclosure">
      <summary>
        <span>Historial del pedido</span>
        <small>
          {events.length} {events.length === 1 ? 'movimiento' : 'movimientos'}
        </small>
      </summary>
      <ol
        className="history-stream"
        aria-label="Movimientos del más reciente al más antiguo"
      >
        {events
          .slice()
          .reverse()
          .map((entry, index) => {
            const value =
              entry.value && labels[entry.value] !== entry.event
                ? historyValue(entry.value, entry.event)
                : null;
            return (
              <li key={events.length - index}>
                <div className="history-entry">
                  <strong>{entry.event}</strong>
                  <time dateTime={entry.at}>
                    {eventDate.format(new Date(entry.at))}
                  </time>
                </div>
                {entry.previous && (
                  <p>
                    <b>Antes</b> {historyValue(entry.previous, entry.event)}
                  </p>
                )}
                {value && (
                  <p>
                    <b>
                      {entry.previous
                        ? 'Ahora'
                        : entry.event === 'Abono del 50 % recibido'
                          ? 'Fecha de abono'
                          : entry.event === 'Ajuste al saldo'
                            ? 'Ajuste'
                            : 'Detalle'}
                    </b>{' '}
                    {value}
                  </p>
                )}
                {entry.reason && (
                  <p className="history-reason">
                    <b>Motivo</b> {entry.reason}
                  </p>
                )}
              </li>
            );
          })}
      </ol>
    </details>
  );
}

export function ProductionForm({
  order: o,
  total,
  products
}: {
  order: Production;
  total: number | null;
  products?: CartProduct[];
}) {
  const stage = o.production_stage;
  const expected = total === null ? 0 : Math.ceil((o.deposit_on_item ? o.item_clp! : total) / 2);
  const balance =
    (total ?? 0) + o.adjustment_clp - (o.deposit_clp ?? 0) - o.balance_received;
  const hidden = (operation: string) => (
    <>
      <input type="hidden" name="operation" value={operation} />
      <input type="hidden" name="id" value={o.id} />
      <input type="hidden" name="revision" value={o.revision} />
    </>
  );
  const button = (operation: string, label: string) => (
    <form action={updateWorkshop}>
      {hidden(operation)}
      <SaveButton className="btn">{label}</SaveButton>
    </form>
  );
  const editable = stage !== 'delivered';
  return (
    <section
      id="production-panel"
      tabIndex={-1}
      className="management-card work-detail"
    >
      <h2>{stage ? labels[stage] : 'Producción'}</h2>
      {o.online && !stage && (
        <>
        <div className="deposit-state" data-state={o.state} role="status">
          <div><small>Mercado Pago · Abono del 50 %</small>
            <h3>{labels[o.state]}</h3>
            <p>{o.state === 'rejected' ? 'El intento fue rechazado. El cliente puede consultar las opciones desde su pedido.'
              : o.state === 'review' ? 'Mercado Pago está procesando la operación. Espera la confirmación antes de solicitar otro pago.'
              : 'El pedido está guardado. Aún no hay un pago confirmado ni una fecha de entrega.'}</p>
          </div>
          <strong>{formatClp.format(expected)}</strong>
        </div>
        <details>
          <summary>Verificar con el comprobante</summary>
          <form action={verifyOperation} className="quote-form">
            <input type="hidden" name="id" value={o.id} />
            <label>Número de operación o ID de orden
              <input name="payment" autoComplete="off" spellCheck={false} placeholder="Número de operación u ORD…" pattern="\s*([0-9]{1,24}|[Oo][Rr][Dd][A-Za-z0-9]{1,60})\s*" title="Ingresa los dígitos de la operación o el ID de la orden" required />
            </label>
            <SaveButton>Consultar Mercado Pago</SaveButton>
          </form>
        </details>
        </>
      )}
      {stage === 'queued' && (
        <div className="deposit-state paid">
          <div><small>Abono acreditado · {displayDate(o.paid!)}</small>
            <h3>{formatClp.format(o.deposit_clp!)} recibidos</h3>
            <p>Inicia este pedido cuando el taller tenga capacidad. Entrega el {displayDate(o.due!)}.</p>
          </div>
          {button('start', 'Iniciar fabricación')}
        </div>
      )}
      {total !== null && !stage && !o.online && (
        <form className="quote-form" action={updateWorkshop}>
          {hidden('deposit')}
          <label>
            Fecha de recepción del abono
            <input
              type="date"
              name="date"
              defaultValue={o.today}
              max={o.today}
              required
            />
          </label>
          <p>
            Con el abono de {formatClp.format(expected)} comienza el plazo de 14
            días corridos.
          </p>
          <SaveButton className="btn quote-button">
            Confirmar abono del 50 %
          </SaveButton>
        </form>
      )}
      {stage && (
        <>
          <dl className="work-facts">
            {o.started && <div><dt>Inicio de fabricación</dt><dd>{displayDate(o.started)}</dd></div>}
            <div>
              <dt>Entrega acordada</dt>
              <dd>{displayDate(o.due!)}</dd>
            </div>
            <div>
              <dt>Cambios de color hasta</dt>
              <dd>{displayDate(o.cutoff!)} inclusive</dd>
            </div>
            <div>
              <dt>Abono recibido</dt>
              <dd>{formatClp.format(o.deposit_clp!)}</dd>
            </div>
            <div>
              <dt>Ajustes</dt>
              <dd>{formatClp.format(o.adjustment_clp)}</dd>
            </div>
            <div>
              <dt>Saldo recibido</dt>
              <dd>{formatClp.format(o.balance_received)}</dd>
            </div>
            <div>
              <dt>Saldo pendiente</dt>
              <dd>{formatClp.format(balance)}</dd>
            </div>
          </dl>
          <details>
            <summary>Mensaje para el cliente</summary>
            <p>
              Tu pedido FF-{o.order_number} tiene entrega el{' '}
              {displayDate(o.due!)}. El plazo para cambiar colores es hasta el{' '}
              {displayDate(o.cutoff!)} inclusive.
            </p>
          </details>
          {stage === 'making' && <>
            {balance > 0 && <p>Al marcarlo listo, el correo solicitará el segundo pago de {formatClp.format(balance)} para coordinar la entrega.</p>}
            {button('ready', 'Marcar listo para entregar')}
          </>}
          {stage === 'ready' && balance > 0 && <>
            <p role="status">Saldo pendiente de {formatClp.format(balance)}.</p>
            {o.balance_payment_status === 'pending' && <p>Mercado Pago está verificando el pago.</p>}
            {o.balance_attempt_active && <p>Hay un intento de pago en Mercado Pago. Verifica su estado antes de registrar un pago manual.</p>}
            {!['pending','review'].includes(o.balance_payment_status ?? '') && <form action={sendBalanceLink}>
              <input type="hidden" name="id" value={o.id} />
              <SaveButton className="btn">Enviar enlace de saldo</SaveButton>
            </form>}
          </>}
          {o.balance_payment_status === 'review' && <p role="alert">
            El pago de saldo requiere revisión en Mercado Pago. La entrega está bloqueada.
          </p>}
          {stage === 'ready' && balance <= 0 && !['pending','review'].includes(o.balance_payment_status ?? '') &&
            button('delivered', 'Confirmar entrega')}
          {stage === 'ready' && balance > 0 && <p>La entrega se habilitará cuando el saldo esté pagado.</p>}
          {balance > 0 && !o.balance_attempt_active && !['pending','review'].includes(o.balance_payment_status ?? '') &&
            button(
              'balance',
              'Confirmar recepción del saldo de ' + formatClp.format(balance)
            )}
          {editable && (
            <>
              <details>
                <summary>Reprogramar entrega</summary>
                <form className="quote-form" action={updateWorkshop}>
                  {hidden('schedule')}
                  <label>
                    Nueva entrega
                    <input type="date" name="date" min={o.today} required />
                  </label>
                  <label>
                    Motivo
                    <input name="reason" maxLength={300} required />
                  </label>
                  {o.cutoff! < o.today && (
                    <label>
                      <input type="checkbox" name="reopen" /> Reabrir el cambio
                      de colores hasta siete días antes de la nueva entrega
                    </label>
                  )}
                  <SaveButton className="btn">Guardar nueva fecha</SaveButton>
                </form>
              </details>
              <details>
                <summary>Ajustar precio</summary>
                <form className="quote-form" action={updateWorkshop}>
                  {hidden('adjust')}
                  <label>
                    Diferencia en pesos (negativa para descuento)
                    <input type="number" name="amount" step="1" required />
                  </label>
                  <label>
                    Motivo
                    <input name="reason" maxLength={300} required />
                  </label>
                  <SaveButton className="btn">Aplicar al saldo</SaveButton>
                </form>
              </details>
            </>
          )}
        </>
      )}
      {editable && (!o.cutoff || o.today <= o.cutoff) && products?.map((item, index) =>
        <details key={index} className="color-disclosure">
          <summary>Cambiar colores · {index + 1}. {item.variant.name}</summary>
          <form className="quote-form" action={updateWorkshop}>
            {hidden('cart-colors')}
            <input type="hidden" name="index" value={index} />
            <ToneEditor key={o.id + ':' + o.revision + ':' + index} initial={item.tones} />
          </form>
        </details>)}
      {editable && !products && (!o.cutoff || o.today <= o.cutoff) && (
        <details className="color-disclosure">
          <summary>Cambiar colores</summary>
          <form className="quote-form" action={updateWorkshop}>
            {hidden('colors')}
            <ToneEditor key={o.id + ':' + o.revision} initial={o.tones} />
          </form>
        </details>
      )}
      {o.history.length > 0 && <OrderHistory events={o.history} />}
    </section>
  );
}
