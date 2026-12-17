import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { env } from './config/env.js'
import { errorMiddleware } from './middleware/error.middleware.js'
import { authRouter } from './routes/auth.route.js'
import { healthRouter } from './routes/health.route.js'
import { linkCategoryRouter } from './routes/link-category.route.js'
import { indexCheckRouter } from './routes/index-check.route.js'
import { textRouter } from './routes/text.route.js'
import { linkDiscoverRouter } from './routes/link-discover.route.js'
import { linkRouter } from './routes/link.route.js'
import { projectRouter } from './routes/project.route.js'
import { auditLogRouter } from './routes/audit-log.route.js'
import { googleIntegrationRouter } from './routes/google-integration.route.js'
import { analyticsRouter } from './routes/analytics.route.js'
import { driveRouter } from './routes/drive.route.js'
import { sheetsRouter } from './routes/sheets.route.js'
import { gscRouter } from './routes/gsc.route.js'
import { languageRouter } from './routes/language.route.js'
import { keywordRouter } from './routes/keyword.route.js'
import { keywordSegmentRouter } from './routes/keyword-segment.route.js'
import { pageGroupRouter } from './routes/page-group.route.js'
import { sitePageRouter } from './routes/site-page.route.js'
import { userRoleRouter } from './routes/user-role.route.js'
import { userRouter } from './routes/user.route.js'
import { notificationRouter } from './routes/notification.route.js'
import { goalRouter } from './routes/goal.route.js'
import { reportRouter } from './routes/report.route.js'

export function createApp() {
  const app = express()

  app.use(helmet())
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          callback(null, true)
          return
        }
        const allowed = Array.isArray(env.CORS_ORIGIN) ? env.CORS_ORIGIN : [env.CORS_ORIGIN]
        if (
          allowed.includes(origin) ||
          origin.startsWith('chrome-extension://') ||
          origin.startsWith('edge-extension://')
        ) {
          callback(null, true)
          return
        }
        callback(null, false)
      },
      credentials: true,
    }),
  )
  app.use(express.json({ limit: '1mb' }))
  app.use(cookieParser())

  app.use('/health', healthRouter)
  app.use('/api/auth', authRouter)
  app.use('/api/projects', projectRouter)
  app.use('/api/link-categories', linkCategoryRouter)
  app.use('/api/links', linkRouter)
  app.use('/api/link-discovers', linkDiscoverRouter)
  app.use('/api/index-checks', indexCheckRouter)
  app.use('/api/user-roles', userRoleRouter)
  app.use('/api/users', userRouter)
  app.use('/api/languages', languageRouter)
  app.use('/api/audit-logs', auditLogRouter)
  app.use('/api/integrations/google', googleIntegrationRouter)
  app.use('/api/gsc', gscRouter)
  app.use('/api/analytics', analyticsRouter)
  app.use('/api/drive', driveRouter)
  app.use('/api/sheets', sheetsRouter)
  app.use('/api/site-pages', sitePageRouter)
  app.use('/api/page-groups', pageGroupRouter)
  app.use('/api/keywords', keywordRouter)
  app.use('/api/keyword-segments', keywordSegmentRouter)
  app.use('/api/notifications', notificationRouter)
  app.use('/api/text', textRouter)
  app.use('/api/goals', goalRouter)
  app.use('/api/reports', reportRouter)

  app.use(errorMiddleware)
  return app
}
