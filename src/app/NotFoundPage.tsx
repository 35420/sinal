import { PageLayout } from '../components/PageLayout'
import { paths } from './routes'

export function NotFoundPage() {
  return (
    <PageLayout title="Página não encontrada" backTo={paths.home}>
      <p>Esta página não existe. Toque em Voltar para ir ao início.</p>
    </PageLayout>
  )
}
