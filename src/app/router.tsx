import { createBrowserRouter, Navigate, type RouteObject } from 'react-router'
import { IntensityStep } from '../features/complaint/IntensityStep'
import { RegionStep } from '../features/complaint/RegionStep'
import { ReviewStep } from '../features/complaint/ReviewStep'
import { SinceStep } from '../features/complaint/SinceStep'
import { SymptomStep } from '../features/complaint/SymptomStep'
import { BoardPage } from '../features/board/BoardPage'
import { AboutPage } from '../features/about/AboutPage'
import { CardPage } from '../features/card/CardPage'
import { ListenPage } from '../features/listen/ListenPage'
import { UrgentPage } from '../features/emergency/UrgentPage'
import { WelcomePage } from '../features/onboarding/WelcomePage'
import { RightsPage } from '../features/rights/RightsPage'
import { ProfessionalPage } from '../features/professional/ProfessionalPage'
import { QuestionPage } from '../features/professional/QuestionPage'
import { QuestionsPage } from '../features/professional/QuestionsPage'
import { AppShell } from './AppShell'
import { NotFoundPage } from './NotFoundPage'
import { HomePage } from './HomePage'
import { paths } from './routes'

export const routes: RouteObject[] = [
  {
    element: <AppShell />,
    children: [
      { path: paths.home, element: <HomePage /> },
      { path: paths.welcome, element: <WelcomePage /> },
      { path: paths.urgent, element: <UrgentPage /> },
      { path: paths.complaint, element: <Navigate to={paths.complaintWhere} replace /> },
      { path: paths.complaintWhere, element: <RegionStep /> },
      { path: paths.complaintWhat, element: <SymptomStep /> },
      { path: paths.complaintIntensity, element: <IntensityStep /> },
      { path: paths.complaintSince, element: <SinceStep /> },
      { path: paths.complaintReview, element: <ReviewStep /> },
      { path: paths.professional, element: <ProfessionalPage /> },
      { path: paths.questions, element: <QuestionsPage /> },
      { path: `${paths.questions}/:id`, element: <QuestionPage /> },
      { path: paths.board, element: <BoardPage /> },
      { path: paths.listen, element: <ListenPage /> },
      { path: paths.card, element: <CardPage /> },
      { path: paths.rights, element: <RightsPage /> },
      { path: paths.about, element: <AboutPage /> },
      {
        // Carregado só quando a tela abre: o MediaPipe é grande e não pesa no resto do app.
        path: paths.signs,
        HydrateFallback: () => null,
        lazy: async () => ({
          Component: (await import('../features/signs/SignLabPage')).SignLabPage,
        }),
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]

export const router = createBrowserRouter(routes)
