// Plantillas: reglas que cada tipo de documento debe cumplir para publicarse.
import { api } from '../../api/client';
import { TYPE_LABEL } from '../../api/types';
import { ErrorBox, Loading, PageHead, useLoad } from '../ui';

const TYPE_NAME: Record<string, string> = { STRING: 'texto', INT: 'número', BOOLEAN: 'sí/no', URL: 'enlace' };

export function TemplatesPage() {
  const { data, error, loading, reload } = useLoad(() => api.templates());
  if (loading) return <Loading />;
  if (error || !data) return <ErrorBox message={error ?? 'Sin datos'} onRetry={reload} />;
  return (
    <>
      <PageHead kicker="Reglas por tipo de contenido" title="Plantillas" />
      <p className="muted lead">
        Al publicar, el documento guarda una copia congelada de su plantilla. Cambiar una plantilla no altera lo ya publicado.
      </p>
      <section className="cards">
        {data.map((t) => (
          <article key={t.template_id} className="tcard">
            <header>
              <b>{t.name}</b>
              <span className="kind">{TYPE_LABEL[t.target_type]}</span>
              {t.is_default && <span className="kind kind--gold">Predeterminada</span>}
            </header>
            <p className="muted small">
              {t.allow_published_edit ? 'Se puede editar después de publicar.' : 'Lo publicado queda de solo lectura.'}
            </p>
            <ul className="contract">
              {t.metadata_contract.map((f) => (
                <li key={f.field_key}>
                  <code>{f.field_key}</code> <span>{TYPE_NAME[f.expected_type]}</span>
                  {f.is_required && <em>obligatorio</em>}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </section>
    </>
  );
}
