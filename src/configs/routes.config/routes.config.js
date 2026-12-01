import authRoute from './authRoute'
import adminRoute from './adminRoute'
import userRoute from './userRoute'
import otherRoute from './otherRoute'
import franchiseeRoute from './franchiseeRoute'
import { lazy } from 'react'

export const publicRoutes = [
    ...authRoute,
    {
        key: 'pos',
        path: `/pos`,
        component: lazy(() => import('@/views/pos/Pos')),
        authority: [],
        meta: {
            layout: 'blank',
            footer: false,
            pageContainerType: 'gutterless',
            pageBackgroundType: 'plain',
        },
    },
]

export const protectedRoutes = [
    ...adminRoute,
    ...userRoute,
    ...franchiseeRoute,
    ...otherRoute,
    
]
