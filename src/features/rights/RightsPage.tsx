import { paths } from '../../app/routes'
import { LinkButton } from '../../components/Button'
import { PencilIcon } from '../../components/icons'
import { PageLayout } from '../../components/PageLayout'
import { VideoPlayer } from '../../components/VideoPlayer'
import { appMediaById } from '../../content'

/** Texto oficial, conferido em 27/11/2026 (docs/DECISIONS.md). */
export const DECREE_URL =
  'https://www.planalto.gov.br/ccivil_03/_ato2004-2006/2005/decreto/d5626.htm'

const video = appMediaById.get('rights_decree')

export function RightsPage() {
  return (
    <PageLayout title="Meus direitos" backTo={paths.home}>
      {video && <VideoPlayer item={video} />}

      <section className="flex flex-col gap-3 rounded-2xl border-2 border-line/40 bg-paper p-4">
        <h2 className="text-title font-bold">Você tem direito a atendimento em Libras no SUS.</h2>
        <p className="text-xl">
          Uma lei de 2005 diz que o SUS e os serviços de saúde contratados pelo governo devem
          atender pessoas surdas com profissionais que sabem Libras, ou com tradução e
          interpretação.
        </p>
        <p className="text-muted">Decreto nº 5.626, de 2005, artigo 25, inciso IX.</p>
      </section>

      <ul className="flex flex-col gap-3 text-xl">
        <li className="rounded-2xl bg-primary-soft p-4 font-bold">
          Você pode pedir um intérprete de Libras.
        </li>
        <li className="rounded-2xl bg-primary-soft p-4 font-bold">
          Se não houver intérprete, use este app, escreva ou desenhe.
        </li>
      </ul>

      <LinkButton to={paths.board} variant="neutral" icon={<PencilIcon />}>
        Escrever ou desenhar
      </LinkButton>

      <p>
        <a
          href={DECREE_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-12 items-center font-bold text-primary underline underline-offset-4"
        >
          Ler o texto oficial no site do Planalto
          <span className="sr-only"> (abre outra página)</span>
        </a>
        <span className="block text-muted">Precisa de internet.</span>
      </p>

      <p className="text-muted">Este texto é um resumo simples. Não é orientação jurídica.</p>
    </PageLayout>
  )
}
