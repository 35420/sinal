import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { paths } from '../../app/routes'
import { LinkButton } from '../../components/Button'
import { Notice, SAFETY_NOTICE } from '../../components/Notice'
import { PageLayout } from '../../components/PageLayout'
import { VideoPlayer } from '../../components/VideoPlayer'
import { appMediaById } from '../../content'
import { VideoDownload } from './VideoDownload'

export const PICTOGRAM_CREDIT =
  'Pictogramas: Sergio Palao. Origem: ARASAAC (arasaac.org). Licença: CC BY-NC-SA. Propriedade: Governo de Aragão.'

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-3 rounded-2xl border-2 border-line/40 bg-paper p-4"
    >
      <h2 id={id} className="text-title font-bold">
        {title}
      </h2>
      {children}
    </section>
  )
}

const privacyVideo = appMediaById.get('privacy')

export function AboutPage() {
  return (
    <PageLayout title="Sobre" backTo={paths.home}>
      <p className="text-xl">
        O SinalSaúde ajuda a pessoa surda a explicar o que sente ao profissional de saúde e a
        responder às perguntas dele, mesmo sem internet.
      </p>

      <Section id="limits" title="O que o app não faz">
        <Notice>{SAFETY_NOTICE}</Notice>
        <ul className="flex list-disc flex-col gap-2 pl-6">
          <li>Não diz se é grave. Só avisa quando um sintoma de alerta foi marcado.</li>
          <li>Ainda não foi testado com pessoas surdas nem com profissionais de saúde.</li>
          <li>Os textos de saúde aguardam revisão de um profissional.</li>
          <li>Os vídeos em Libras ainda estão em produção.</li>
        </ul>
      </Section>

      <Section id="privacy" title="Seus dados">
        {privacyVideo && <VideoPlayer item={privacyVideo} />}
        <ul className="flex list-disc flex-col gap-2 pl-6">
          <li>Tudo fica só neste celular. Nada vai para a internet.</li>
          <li>Não tem cadastro, senha, propaganda nem rastreamento.</li>
          <li>
            <strong>Quem usar este celular pode ver os seus dados.</strong>
          </li>
          <li>
            A queixa e as respostas são apagadas ao encerrar o atendimento, ou depois de 12 horas.
          </li>
          <li>
            O cartão só é apagado quando você pede, em{' '}
            <Link to={paths.card} className="font-bold text-primary underline underline-offset-4">
              Meu cartão
            </Link>
            .
          </li>
        </ul>
      </Section>

      <Section id="offline" title="Usar sem internet">
        <p>O app já funciona sem internet. Os vídeos em Libras precisam ser baixados antes.</p>
        <VideoDownload />
      </Section>

      <Section id="credits" title="Créditos">
        <ul className="flex flex-col gap-2">
          <li>{PICTOGRAM_CREDIT}</li>
          <li>
            Reconhecimento de sinais (experimental): modelo treinado com a base MINDS-Libras, de
            Almeida, Rezende, Almeida, Toffolo e Guimarães (2019), DOI 10.5281/zenodo.2667329,
            licença CC BY 4.0.
          </li>
          <li>
            Sinais de saúde e letras (só na versão de teste): Dicionário da Língua Brasileira de
            Sinais, do INES, de Guilherme de Azambuja Lira e Tanya Amara Felipe de Souza, licença CC
            BY-NC-SA 4.0; Libras SignBank, da Universidade Federal de Santa Catarina, licença CC
            BY-NC-SA 4.0; e, no alfabeto, as bases de gabiru420 (licença MIT) e Gabriel Braga
            (licença ODbL), no Kaggle. O modelo tem a licença CC BY-NC-SA 4.0.
          </li>
          <li>
            Fotos das mãos do alfabeto: Gabriel Braga, “Libras - Brazilian Sign Language” (Kaggle),
            licença ODbL. Recortadas, com fundo branco.
          </li>
          <li>Pontos do corpo e das mãos: MediaPipe (Google), licença Apache 2.0.</li>
          <li>
            Fonte: Atkinson Hyperlegible, do Braille Institute. Licença: SIL Open Font License.
          </li>
          <li>
            Código: licença MIT. Textos e pictogramas: licença CC BY-NC-SA (uso não comercial).
          </li>
          <li>Projeto de portfólio de estudante de Análise e Desenvolvimento de Sistemas.</li>
        </ul>
      </Section>

      <LinkButton to={paths.welcome} variant="neutral">
        Ver as boas-vindas de novo
      </LinkButton>
    </PageLayout>
  )
}
