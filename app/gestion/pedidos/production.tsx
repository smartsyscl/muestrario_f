import { updateWorkshop } from './actions';
import { displayDate, labels } from './workshop';
import { SaveButton } from './save-button';
import { formatClp } from '../../lamparas';
import catalog from '../../colores.json';

export type Production = {
  id: string;
  revision: number;
  order_number: string;
  instagram: string | null;
  production_stage: string | null;
  due: string | null;
  cutoff: string | null;
  today: string;
  deposit_clp: number | null;
  adjustment_clp: number;
  balance_received: number;
  tones: { codigo: string; nombre: string; hex: string }[];
  history: {
    at: string;
    event: string;
    value: string | null;
    previous: string | null;
    reason: string;
  }[];
};

export function ProductionForm({
  order: o,
  total
}: {
  order: Production;
  total: number | null;
}) {
  const stage = o.production_stage;
  const expected = total === null ? 0 : Math.ceil(total / 2);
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
      <details>
        <summary>Editar Instagram</summary>
        <form action={updateWorkshop} className="quote-form">
          {hidden('instagram')}
          <label>
            Usuario de Instagram
            <input
              name="instagram"
              defaultValue={o.instagram ?? ''}
              maxLength={31}
              required
            />
          </label>
          <SaveButton className="btn">Guardar Instagram</SaveButton>
        </form>
      </details>
      {total !== null && !stage && (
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
          <dl>
            <dt>Entrega acordada</dt>
            <dd>{displayDate(o.due!)}</dd>
            <dt>Cambios de color hasta</dt>
            <dd>{displayDate(o.cutoff!)} inclusive</dd>
            <dt>Abono recibido</dt>
            <dd>{formatClp.format(o.deposit_clp!)}</dd>
            <dt>Ajustes</dt>
            <dd>{formatClp.format(o.adjustment_clp)}</dd>
            <dt>Saldo recibido</dt>
            <dd>{formatClp.format(o.balance_received)}</dd>
            <dt>Saldo pendiente</dt>
            <dd>{formatClp.format(balance)}</dd>
          </dl>
          <details>
            <summary>Mensaje para el cliente</summary>
            <p>
              Tu pedido FF-{o.order_number} tiene entrega el{' '}
              {displayDate(o.due!)}. El plazo para cambiar colores es hasta el{' '}
              {displayDate(o.cutoff!)} inclusive.
            </p>
          </details>
          {stage === 'making' && button('ready', 'Marcar listo para entregar')}
          {stage === 'ready' && button('delivered', 'Confirmar entrega')}
          {balance > 0 &&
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
      {editable && (!o.cutoff || o.today <= o.cutoff) && (
        <details>
          <summary>Cambiar colores</summary>
          <form className="quote-form" action={updateWorkshop}>
            {hidden('colors')}
            <label>
              Códigos en orden, separados por comas
              <input
                name="codes"
                defaultValue={o.tones.map((t) => t.codigo).join(', ')}
                required
              />
            </label>
            <details>
              <summary>Consultar colores disponibles</summary>
              <ul>
                {catalog.colores
                  .filter((t) => t.disponible)
                  .map((t) => (
                    <li key={t.codigo}>
                      {t.codigo} · {t.nombre}
                    </li>
                  ))}
              </ul>
            </details>
            <SaveButton className="btn">Guardar colores sin costo</SaveButton>
          </form>
        </details>
      )}
      {o.history.length > 0 && (
        <details>
          <summary>Historial del pedido</summary>
          <ol>
            {o.history
              .slice()
              .reverse()
              .map((h, i) => {
                const describe = (value: string | null) =>
                  value?.startsWith('[')
                    ? (JSON.parse(value) as { nombre: string }[])
                        .map((t) => t.nombre)
                        .join(', ')
                    : value;
                return (
                  <li key={i}>
                    <strong>{h.event}</strong> ·{' '}
                    {new Date(h.at).toLocaleDateString('es-CL', {
                      timeZone: 'America/Santiago'
                    })}
                    {h.previous && ' · Antes: ' + describe(h.previous)}
                    {h.value && ' · ' + (labels[h.value] ?? describe(h.value))}
                    {h.reason && ' · ' + h.reason}
                  </li>
                );
              })}
          </ol>
        </details>
      )}
    </section>
  );
}
